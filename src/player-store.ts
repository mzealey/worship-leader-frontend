import { create } from 'zustand';
import { getAppMode } from './app-mode';
import type { DBSearch } from './db-search';
import { get_default_mp3_file_by_id, get_mp3_files } from './quality-mp3';
import { get_favourite_recording_id } from './recording-favourite-db';
import { getSetting, updateSetting } from './settings-store';
import type { Song, SongFile } from './song';

export type PlayerQueueContext = { kind: 'search'; search: DBSearch } | { kind: 'set'; set_id: number };

export interface PlayerTrack {
    song: Song;
    file: SongFile;
    queue_index: number;
}

export interface PlayerStore {
    queue_ids: number[];
    queue_context?: PlayerQueueContext;
    order: number[];
    order_pos: number;
    current?: PlayerTrack;
    playing: boolean;
    loading: boolean;
    progress: number;
    duration: number;
    buffered: number;
    buffering: boolean;
    shuffle: boolean;

    playFromSearch: (song_id: number, search?: DBSearch | null, preferred_file_id?: number) => Promise<void>;
    playFromSet: (set_id: number, song_id?: number, opts?: { shuffle?: boolean; random_start?: boolean; file_id?: number }) => Promise<void>;
    playSong: (song_id: number, opts?: { set_id?: number; file_id?: number }) => Promise<void>;
    selectFile: (file_id: number) => Promise<void>;
    togglePlay: () => void;
    playNext: () => Promise<void>;
    playPrev: () => Promise<void>;
    setShuffle: (value: boolean) => void;
    syncShuffle: () => void;
    seekTo: (value: number) => void;
}

let audio_el: HTMLAudioElement | null = null;
let audio_load_token = 0;
let play_load_token = 0;

function safe_get_shuffle(): boolean {
    try {
        return typeof getSetting === 'function' && getSetting('player-shuffle') === true;
    } catch {
        return false;
    }
}

function persist_shuffle(value: boolean): void {
    try {
        if (typeof updateSetting === 'function') updateSetting('player-shuffle', value);
    } catch {
        // settings store may be partially mocked in unit tests
    }
}

function shuffle_array<T>(items: T[], random = Math.random): T[] {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
}

function build_order(count: number, start_index: number, shuffle: boolean): { order: number[]; order_pos: number } {
    const indices = Array.from({ length: count }, (_, i) => i);
    if (!shuffle) return { order: indices, order_pos: start_index };
    const rest = indices.filter((index) => index !== start_index);
    return { order: [start_index, ...shuffle_array(rest)], order_pos: 0 };
}

async function resolve_audio_src(song_id: number, file: SongFile): Promise<string> {
    const { get_downloaded_file, is_local_url_allowed } = await import('./file-download-utils');
    const local_allowed = await is_local_url_allowed();
    const downloaded = get_downloaded_file(`${song_id}-${file.id}`);
    return local_allowed && downloaded?.local_url ? downloaded.local_url : file.path || '';
}

async function start_audio(track: { song: Song; file: SongFile }, autoplay: boolean): Promise<void> {
    const token = ++audio_load_token;
    let src: string;
    try {
        src = await resolve_audio_src(track.song.id, track.file);
    } catch {
        src = track.file.path || '';
    }
    if (token !== audio_load_token) return;

    const el = audio_el;
    if (!el) {
        usePlayerStore.setState({ playing: autoplay, loading: false });
        return;
    }

    try {
        el.src = src;
    } catch {
        usePlayerStore.setState({ playing: false, loading: false });
        return;
    }
    try {
        el.load?.();
    } catch {
        // ignore unsupported load()
    }

    usePlayerStore.setState({ playing: autoplay, loading: false, progress: 0, buffered: 0, buffering: false });
    if (autoplay) {
        try {
            const result = el.play?.();
            if (result && typeof result.catch === 'function') {
                await result.catch(() => {
                    if (token === audio_load_token) usePlayerStore.setState({ playing: false });
                });
            }
        } catch {
            if (token === audio_load_token) usePlayerStore.setState({ playing: false });
        }
    }
}

export function register_player_audio(el: HTMLAudioElement | null): void {
    if (!el) {
        if (audio_el) {
            try {
                audio_el.pause?.();
            } catch {
                // ignore
            }
        }
        audio_el = null;
        usePlayerStore.setState({ playing: false });
        return;
    }
    audio_el = el;
    const current = usePlayerStore.getState().current;
    if (current) {
        const should_play = usePlayerStore.getState().playing;
        usePlayerStore.setState({ playing: should_play });
        void start_audio(current, should_play);
    }
}

export function get_player_audio(): HTMLAudioElement | null {
    return audio_el;
}

async function load_song_track(song_id: number, preferred_file_id?: number): Promise<{ song: Song; file: SongFile } | null> {
    try {
        const { DB } = await import('./db');
        const db = await DB;
        const song = await db.get_song(song_id, true);
        if (!song) return null;
        const file = get_default_mp3_file_by_id(song, preferred_file_id ?? get_favourite_recording_id(song_id));
        if (!file) return null;
        return { song, file };
    } catch (e) {
        console.error('Failed to load song for playback', song_id, e);
        return null;
    }
}

async function play_at_order_pos(pos: number, direction: 1 | -1, token: number, preferred_file_id?: number): Promise<boolean> {
    let cur_pos = pos;
    let preferred = preferred_file_id;
    const attempted = new Set<number>();

    while (true) {
        if (token !== play_load_token) return false;
        const state = usePlayerStore.getState();
        if (cur_pos < 0 || cur_pos >= state.order.length) return false;
        const queue_index = state.order[cur_pos];
        if (attempted.has(queue_index)) return false;
        attempted.add(queue_index);

        const song_id = state.queue_ids[queue_index];
        if (!song_id) return false;

        const track = await load_song_track(song_id, preferred);
        preferred = undefined;
        if (token !== play_load_token) return false;
        if (!track) {
            cur_pos += direction;
            continue;
        }

        usePlayerStore.setState({
            order_pos: cur_pos,
            current: { ...track, queue_index },
            duration: typeof (track.file as { duration?: number }).duration === 'number' ? (track.file as { duration?: number }).duration || 0 : 0,
            progress: 0,
            buffered: 0,
            buffering: false,
            loading: false,
            playing: true,
        });
        await start_audio(track, true);
        return true;
    }
}

async function extend_search_queue(): Promise<boolean> {
    const state = usePlayerStore.getState();
    const context = state.queue_context;
    if (!context || context.kind !== 'search') return false;
    const { useSearchStore } = await import('./db-search');
    if (useSearchStore.getState().current_search !== context.search) return false;

    try {
        await context.search.infinite_scroll();
    } catch {
        return false;
    }

    const { useSongListStore } = await import('./db-search');
    const items = useSongListStore.getState().items;
    const existing = new Set(usePlayerStore.getState().queue_ids);
    const new_ids: number[] = [];
    for (const item of items) {
        if ('_type' in item) continue;
        if (!existing.has(item.id)) {
            existing.add(item.id);
            new_ids.push(item.id);
        }
    }
    if (!new_ids.length) return false;

    const current_state = usePlayerStore.getState();
    const old_len = current_state.queue_ids.length;
    const new_indices = new_ids.map((_, idx) => old_len + idx);
    const added_order = current_state.shuffle ? shuffle_array(new_indices) : new_indices;
    usePlayerStore.setState({
        queue_ids: [...current_state.queue_ids, ...new_ids],
        order: [...current_state.order, ...added_order],
    });
    return true;
}

export const usePlayerStore = create<PlayerStore>((set, get) => ({
    queue_ids: [],
    queue_context: undefined,
    order: [],
    order_pos: 0,
    current: undefined,
    playing: false,
    loading: false,
    progress: 0,
    duration: 0,
    buffered: 0,
    buffering: false,
    shuffle: false,

    async playFromSearch(song_id, search_arg, preferred_file_id) {
        const { useSearchStore, useSongListStore } = await import('./db-search');
        const search = search_arg === null ? undefined : (search_arg ?? useSearchStore.getState().current_search);
        const items = useSongListStore.getState().items;
        const queue_ids: number[] = [];
        for (const item of items) {
            if ('_type' in item) continue;
            if (!queue_ids.includes(item.id)) queue_ids.push(item.id);
        }
        if (!queue_ids.includes(song_id)) {
            if (search && queue_ids.length) queue_ids.unshift(song_id);
            else queue_ids.splice(0, queue_ids.length, song_id);
        }
        const target_index = queue_ids.indexOf(song_id);
        const shuffle = safe_get_shuffle();
        const { order, order_pos } = build_order(queue_ids.length, target_index, shuffle);
        const token = ++play_load_token;
        set({
            queue_ids,
            queue_context: search ? { kind: 'search', search } : undefined,
            order,
            order_pos,
            shuffle,
            loading: true,
        });
        const ok = await play_at_order_pos(order_pos, 1, token, preferred_file_id);
        if (!ok && token === play_load_token) set({ loading: false, playing: false });
    },

    async playFromSet(set_id, song_id, opts) {
        const { SET_DB } = await import('./set-db');
        const queue_ids = SET_DB.get_songs(set_id)
            .map((entry) => entry.song_id)
            .filter((id) => Number.isFinite(id) && id > 0);
        if (!queue_ids.length) return;

        if (opts?.shuffle !== undefined) {
            persist_shuffle(opts.shuffle);
        }
        const shuffle = opts?.shuffle ?? safe_get_shuffle();

        let target_id = song_id;
        if (opts?.random_start) {
            target_id = queue_ids[Math.floor(Math.random() * queue_ids.length)];
        }
        if (target_id === undefined) target_id = queue_ids[0];
        if (!queue_ids.includes(target_id)) queue_ids.unshift(target_id);

        const target_index = queue_ids.indexOf(target_id);
        const { order, order_pos } = build_order(queue_ids.length, target_index, shuffle);
        const token = ++play_load_token;
        set({
            queue_ids,
            queue_context: { kind: 'set', set_id },
            order,
            order_pos,
            shuffle,
            loading: true,
        });
        const ok = await play_at_order_pos(order_pos, 1, token, opts?.file_id);
        if (!ok && token === play_load_token) set({ loading: false, playing: false });
    },

    async playSong(song_id, opts) {
        if (opts?.set_id) {
            await get().playFromSet(opts.set_id, song_id, { file_id: opts.file_id });
            return;
        }
        const { useSearchStore, useSongListStore } = await import('./db-search');
        const search = useSearchStore.getState().current_search;
        const items = useSongListStore.getState().items;
        const in_list = items.some((item) => !('_type' in item) && item.id === song_id);
        if (search && in_list) {
            await get().playFromSearch(song_id, search, opts?.file_id);
            return;
        }

        const shuffle = safe_get_shuffle();
        const token = ++play_load_token;
        set({
            queue_ids: [song_id],
            queue_context: undefined,
            order: [0],
            order_pos: 0,
            shuffle,
            loading: true,
        });
        const ok = await play_at_order_pos(0, 1, token, opts?.file_id);
        if (!ok && token === play_load_token) set({ loading: false, playing: false });
    },

    async selectFile(file_id) {
        const state = get();
        const current = state.current;
        if (!current) return;
        const file = get_mp3_files(current.song).find((entry) => entry.id === file_id);
        if (!file) return;
        if (current.file.id === file.id) {
            if (!state.playing) get().togglePlay();
            return;
        }
        set({
            current: { ...current, file },
            duration: typeof (file as { duration?: number }).duration === 'number' ? (file as { duration?: number }).duration || 0 : 0,
            progress: 0,
            buffered: 0,
            loading: false,
            playing: true,
            buffering: false,
        });
        await start_audio({ song: current.song, file }, true);
    },

    togglePlay() {
        const state = get();
        if (!state.current) return;
        if (state.playing) {
            try {
                audio_el?.pause?.();
            } catch {
                // ignore
            }
            set({ playing: false });
        } else {
            set({ playing: true });
            if (audio_el) {
                try {
                    const result = audio_el.play?.();
                    if (result && typeof result.catch === 'function') {
                        void result.catch(() => set({ playing: false }));
                    }
                } catch {
                    set({ playing: false });
                }
            }
        }
    },

    async playNext() {
        const initial = get();
        if (!initial.current || !initial.order.length) return;
        const token = ++play_load_token;
        set({ loading: true });
        let state = get();
        if (state.order_pos + 1 >= state.order.length) {
            await extend_search_queue();
            if (token !== play_load_token) return;
            state = get();
        }
        if (state.order_pos + 1 >= state.order.length) {
            set({ loading: false, playing: false });
            return;
        }
        const ok = await play_at_order_pos(state.order_pos + 1, 1, token);
        if (!ok && token === play_load_token) set({ loading: false, playing: false });
    },

    async playPrev() {
        const state = get();
        if (!state.current || state.order_pos <= 0) return;
        const token = ++play_load_token;
        set({ loading: true });
        const ok = await play_at_order_pos(state.order_pos - 1, -1, token);
        if (!ok && token === play_load_token) set({ loading: false, playing: false });
    },

    setShuffle(value) {
        persist_shuffle(value);
        const state = get();
        const current_queue_index = state.current ? state.current.queue_index : undefined;
        let order: number[];
        let order_pos = 0;
        if (current_queue_index !== undefined && state.queue_ids.length) {
            if (value) {
                const rest = state.queue_ids.map((_, idx) => idx).filter((idx) => idx !== current_queue_index);
                order = [current_queue_index, ...shuffle_array(rest)];
                order_pos = 0;
            } else {
                order = state.queue_ids.map((_, idx) => idx);
                order_pos = current_queue_index;
            }
        } else {
            const indices = state.queue_ids.map((_, idx) => idx);
            order = value ? shuffle_array(indices) : indices;
        }
        set({ shuffle: value, order, order_pos });
    },

    syncShuffle() {
        const persisted = safe_get_shuffle();
        if (persisted !== get().shuffle) set({ shuffle: persisted });
    },

    seekTo(value) {
        set({ progress: value });
        if (audio_el) {
            try {
                audio_el.currentTime = value;
            } catch {
                // ignore seek errors before metadata loads
            }
        }
    },
}));

export function play_in_player_mode(song_id: number, opts?: { set_id?: number; file_id?: number }): Promise<void> {
    if (getAppMode() !== 'player') return Promise.resolve();
    return usePlayerStore.getState().playSong(song_id, opts);
}
