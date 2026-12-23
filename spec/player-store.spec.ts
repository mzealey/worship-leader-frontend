import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Song, SongFile } from '../src/song';

type MockFn = ReturnType<typeof vi.fn<(...args: any[]) => any>>;

let shuffleSetting: boolean;
let updateSettingMock: MockFn;
let getSongMock: MockFn;
let getSetSongsMock: MockFn;
let searchState: any;
let songListState: any;
let searchMore: MockFn;
let songs: Record<number, Song>;
let items: any[];
let player_mod: typeof import('../src/player-store');
let usePlayerStore: typeof import('../src/player-store').usePlayerStore;
let localAllowed: boolean;
let localUrlThrows: boolean;
let downloaded: any;
let dbGetSongThrows: boolean;
let appMode: 'player' | 'worship';
let settingsGetThrows: boolean;
let settingsUpdateThrows: boolean;

function mp3(id: number, quality = 'good'): SongFile {
    return { id, type: 'mp3', path: `/song-${id}.mp3`, quality } as SongFile;
}

function makeSong(id: number, files: SongFile[] = [mp3(id * 10 + 1), mp3(id * 10 + 2, 'medium')]): Song {
    return {
        id,
        title: `Song ${id}`,
        lang: 'en',
        files,
        albums: [],
    } as unknown as Song;
}

async function loadStore(clear_saved_player = true) {
    vi.resetModules();
    vi.restoreAllMocks();
    vi.clearAllMocks();

    shuffleSetting = false;
    localStorage.removeItem('favourite-recordings');
    if (clear_saved_player) localStorage.removeItem('player-last-played');
    updateSettingMock = vi.fn((key: string, value: unknown) => {
        if (key === 'player-shuffle') shuffleSetting = value === true;
    });
    songs = {};
    items = [];
    localAllowed = false;
    localUrlThrows = false;
    downloaded = undefined;
    dbGetSongThrows = false;
    appMode = 'player';
    settingsGetThrows = false;
    settingsUpdateThrows = false;
    searchMore = vi.fn(async () => {
        throw new Error('cannot-scroll');
    });

    const currentSearch: any = {
        isEqual: vi.fn(() => false),
        infinite_scroll: (...args: any[]) => searchMore(...args),
    };
    searchState = { current_search: currentSearch };
    songListState = {
        get items() {
            return items;
        },
    };

    getSongMock = vi.fn(async (id: number) => {
        if (dbGetSongThrows) throw new Error('db fail');
        return songs[id] ?? null;
    });
    getSetSongsMock = vi.fn(() => []);

    vi.doMock('../src/settings-store', () => ({
        getSetting: (key: string) => {
            if (settingsGetThrows) throw new Error('no settings');
            return key === 'player-shuffle' ? shuffleSetting : undefined;
        },
        updateSetting: (key: string, value: unknown) => {
            if (settingsUpdateThrows) throw new Error('no settings');
            updateSettingMock(key, value);
        },
        useSetting: vi.fn(() => [undefined, vi.fn()]),
    }));
    vi.doMock('../src/app-mode', () => ({
        getAppMode: () => appMode,
        useIsPlayerMode: () => appMode === 'player',
        useAppMode: () => appMode,
    }));
    vi.doMock('../src/db', () => ({
        DB: Promise.resolve({
            get_song: (...args: any[]) => getSongMock(...args),
        }),
    }));
    vi.doMock('../src/db-search', () => ({
        useSearchStore: { getState: () => searchState },
        useSongListStore: { getState: () => songListState },
    }));
    vi.doMock('../src/set-db', () => ({
        SET_DB: { get_songs: (...args: any[]) => getSetSongsMock(...args) },
    }));
    vi.doMock('../src/file-download-utils', () => ({
        get_downloaded_file: () => downloaded,
        is_local_url_allowed: async () => {
            if (localUrlThrows) throw new Error('not allowed');
            return localAllowed;
        },
    }));

    player_mod = await import('../src/player-store');
    usePlayerStore = player_mod.usePlayerStore;
}

describe('player-store', () => {
    beforeEach(async () => {
        await loadStore();
    });

    it('plays the current search list from the chosen song and stops at the end', async () => {
        songs = { 10: makeSong(10), 20: makeSong(20) };
        items = [
            { id: 10, title: 'Song 10' },
            { _type: 'album', id: 999 },
            { id: 20, title: 'Song 20' },
        ];

        await usePlayerStore.getState().playFromSearch(10);

        let state = usePlayerStore.getState();
        expect(state.current?.song.id).toBe(10);
        expect(state.current?.file.id).toBe(101); // first good mp3, not the medium one
        expect(state.queue_ids).toEqual([10, 20]);
        expect(state.order).toEqual([0, 1]);
        expect(state.order_pos).toBe(0);
        expect(state.playing).toBe(true);

        await usePlayerStore.getState().playNext();
        state = usePlayerStore.getState();
        expect(state.current?.song.id).toBe(20);
        expect(state.order_pos).toBe(1);

        await usePlayerStore.getState().playNext();
        state = usePlayerStore.getState();
        expect(state.current?.song.id).toBe(20);
        expect(state.playing).toBe(false);
        expect(state.order_pos).toBe(1);
        expect(searchMore).toHaveBeenCalledTimes(1);

        await usePlayerStore.getState().playPrev();
        state = usePlayerStore.getState();
        expect(state.current?.song.id).toBe(10);
        expect(state.order_pos).toBe(0);

        await usePlayerStore.getState().playPrev();
        expect(usePlayerStore.getState().current?.song.id).toBe(10);
    });

    it('loads additional search pages as the queue reaches the end', async () => {
        songs = { 10: makeSong(10), 20: makeSong(20), 30: makeSong(30) };
        items = [{ id: 10 }, { id: 20 }];
        searchMore = vi.fn(async () => {
            items = [...items, { id: 30 }];
        });

        await usePlayerStore.getState().playFromSearch(10);
        await usePlayerStore.getState().playNext();
        expect(usePlayerStore.getState().current?.song.id).toBe(20);

        await usePlayerStore.getState().playNext();
        const state = usePlayerStore.getState();
        expect(searchMore).toHaveBeenCalledTimes(1);
        expect(state.current?.song.id).toBe(30);
        expect(state.queue_ids).toEqual([10, 20, 30]);
        expect(state.order).toEqual([0, 1, 2]);
        expect(state.order_pos).toBe(2);
    });

    it('uses set order for playlist playback and skips songs with no playable mp3', async () => {
        songs = {
            10: makeSong(10, [mp3(100, 'medium')]),
            20: makeSong(20, [mp3(200, 'good')]),
            30: makeSong(30, [{ id: 300, type: 'instmp3', path: '/inst.mp3', quality: 'professional' } as SongFile]),
        };
        getSetSongsMock.mockReturnValue([{ song_id: 10 }, { song_id: 20 }, { song_id: 30 }]);

        await usePlayerStore.getState().playFromSet(7, 10);

        let state = usePlayerStore.getState();
        expect(state.queue_context).toEqual({ kind: 'set', set_id: 7 });
        expect(state.queue_ids).toEqual([10, 20, 30]);
        expect(state.order).toEqual([0, 1, 2]);
        expect(state.current?.song.id).toBe(10);
        expect(state.order_pos).toBe(0);

        await usePlayerStore.getState().playNext();
        state = usePlayerStore.getState();
        expect(state.current?.song.id).toBe(20);
        expect(state.order_pos).toBe(1);

        await usePlayerStore.getState().playNext();
        state = usePlayerStore.getState();
        expect(state.current?.song.id).toBe(20);
        expect(state.playing).toBe(false);

        await usePlayerStore.getState().playPrev();
        expect(usePlayerStore.getState().current?.song.id).toBe(10);
    });

    it('skips an unplayable starting song in a playlist', async () => {
        songs = {
            10: makeSong(10, []),
            20: makeSong(20, [mp3(200, 'good')]),
        };
        getSetSongsMock.mockReturnValue([{ song_id: 10 }, { song_id: 20 }]);

        await usePlayerStore.getState().playFromSet(7, 10);

        const state = usePlayerStore.getState();
        expect(state.current?.song.id).toBe(20);
        expect(state.order_pos).toBe(1);
        expect(state.playing).toBe(true);
    });

    it('persists shuffle and reorders the queue around the current song', async () => {
        songs = { 10: makeSong(10), 20: makeSong(20), 30: makeSong(30) };
        items = [{ id: 10 }, { id: 20 }, { id: 30 }];

        await usePlayerStore.getState().playFromSearch(20);
        expect(usePlayerStore.getState().order).toEqual([0, 1, 2]);
        expect(usePlayerStore.getState().order_pos).toBe(1);

        usePlayerStore.getState().setShuffle(true);
        let state = usePlayerStore.getState();
        expect(state.shuffle).toBe(true);
        expect(updateSettingMock).toHaveBeenCalledWith('player-shuffle', true);
        expect(shuffleSetting).toBe(true);
        expect(state.order[0]).toBe(1);
        expect(new Set(state.order)).toEqual(new Set([0, 1, 2]));
        expect(state.order_pos).toBe(0);

        usePlayerStore.getState().setShuffle(false);
        state = usePlayerStore.getState();
        expect(updateSettingMock).toHaveBeenCalledWith('player-shuffle', false);
        expect(state.order).toEqual([0, 1, 2]);
        expect(state.order_pos).toBe(1);
    });

    it('starts shuffled with a random song and forces shuffle on', async () => {
        songs = { 10: makeSong(10), 20: makeSong(20), 30: makeSong(30) };
        getSetSongsMock.mockReturnValue([{ song_id: 10 }, { song_id: 20 }, { song_id: 30 }]);
        vi.spyOn(Math, 'random').mockReturnValue(0.5);

        await usePlayerStore.getState().playFromSet(7, undefined, { shuffle: true, random_start: true });

        const state = usePlayerStore.getState();
        expect(shuffleSetting).toBe(true);
        expect(state.shuffle).toBe(true);
        expect(state.current?.song.id).toBe(20);
        expect(state.order[0]).toBe(1);
        expect(state.order_pos).toBe(0);
    });

    it('defaults playback to the favourite recording for each song until overridden', async () => {
        songs = { 10: makeSong(10, [mp3(101, 'good'), mp3(102, 'medium')]), 20: makeSong(20, [mp3(201, 'good')]) };
        items = [{ id: 10 }, { id: 20 }];
        const rec = await import('../src/recording-favourite-db');
        rec.useRecordingFavouriteStore.getState().set_favourite(10, 102);

        await usePlayerStore.getState().playFromSearch(10);
        expect(usePlayerStore.getState().current?.file.id).toBe(102);

        // A different song without a favourite still uses its best quality recording
        await usePlayerStore.getState().playNext();
        expect(usePlayerStore.getState().current?.song.id).toBe(20);
        expect(usePlayerStore.getState().current?.file.id).toBe(201);

        // Explicitly selecting a recording overrides the saved favourite for that play
        await usePlayerStore.getState().playFromSearch(10, undefined, 101);
        expect(usePlayerStore.getState().current?.file.id).toBe(101);
    });

    it('switches recording on the same song and toggles playback', async () => {
        songs = { 10: makeSong(10, [mp3(1, 'good'), mp3(2, 'medium')]) };
        items = [{ id: 10 }];

        await usePlayerStore.getState().playFromSearch(10);
        expect(usePlayerStore.getState().current?.file.id).toBe(1);

        await usePlayerStore.getState().selectFile(2);
        expect(usePlayerStore.getState().current?.file.id).toBe(2);
        expect(usePlayerStore.getState().playing).toBe(true);

        usePlayerStore.getState().togglePlay();
        expect(usePlayerStore.getState().playing).toBe(false);
        usePlayerStore.getState().togglePlay();
        expect(usePlayerStore.getState().playing).toBe(true);
    });

    it('starts a standalone queue when playing a song not in the current search list', async () => {
        songs = { 55: makeSong(55) };
        items = [];

        await usePlayerStore.getState().playSong(55);

        const state = usePlayerStore.getState();
        expect(state.queue_ids).toEqual([55]);
        expect(state.current?.song.id).toBe(55);
        expect(state.queue_context).toBeUndefined();
    });

    it('registers an audio element and seeks the current element', async () => {
        songs = { 10: makeSong(10) };
        items = [{ id: 10 }];
        const audio = {
            src: '',
            currentTime: 0,
            paused: true,
            play: vi.fn().mockResolvedValue(undefined),
            pause: vi.fn(),
            load: vi.fn(),
        } as unknown as HTMLAudioElement;

        player_mod.register_player_audio(audio);
        await usePlayerStore.getState().playFromSearch(10);

        expect(audio.src).toContain('/song-101.mp3');
        expect(audio.play).toHaveBeenCalled();

        usePlayerStore.getState().seekTo(12.5);
        expect(audio.currentTime).toBe(12.5);
        expect(usePlayerStore.getState().progress).toBe(12.5);

        usePlayerStore.getState().togglePlay();
        expect(audio.pause).toHaveBeenCalled();
        expect(usePlayerStore.getState().playing).toBe(false);

        player_mod.register_player_audio(null);
        expect(usePlayerStore.getState().playing).toBe(false);
    });

    it('handles explicit and missing search contexts and de-duplicates the queue', async () => {
        songs = { 10: makeSong(10), 20: makeSong(20), 30: makeSong(30) };
        items = [{ id: 10 }, { id: 10 }, { id: 20 }, { _type: 'album', id: 3 }];
        const customSearch: any = { infinite_scroll: vi.fn() };

        await usePlayerStore.getState().playFromSearch(30, customSearch);
        let state = usePlayerStore.getState();
        expect(state.queue_ids).toEqual([30, 10, 20]);
        expect(state.queue_context).toEqual({ kind: 'search', search: customSearch });
        expect(state.current?.song.id).toBe(30);
        expect(state.order_pos).toBe(0);

        // null explicitly starts a standalone queue without a search context
        items = [];
        await usePlayerStore.getState().playFromSearch(20, null);
        state = usePlayerStore.getState();
        expect(state.queue_ids).toEqual([20]);
        expect(state.queue_context).toBeUndefined();

        // no search context and no list uses just the song
        searchState.current_search = undefined;
        await usePlayerStore.getState().playFromSearch(10, undefined, 102);
        state = usePlayerStore.getState();
        expect(state.queue_ids).toEqual([10]);
        expect(state.queue_context).toBeUndefined();
        expect(state.current?.file.id).toBe(102);
    });

    it('starts at the requested track when shuffle is already persisted on', async () => {
        shuffleSetting = true;
        songs = { 10: makeSong(10), 20: makeSong(20), 30: makeSong(30) };
        items = [{ id: 10 }, { id: 20 }, { id: 30 }];
        vi.spyOn(Math, 'random').mockReturnValue(0.2);

        await usePlayerStore.getState().playFromSearch(20);
        const state = usePlayerStore.getState();
        expect(state.shuffle).toBe(true);
        expect(state.order[0]).toBe(1);
        expect(state.order_pos).toBe(0);
        expect(state.current?.song.id).toBe(20);
    });

    it('handles search queue extension edge cases', async () => {
        songs = { 10: makeSong(10), 20: makeSong(20), 30: makeSong(30) };
        items = [{ id: 10 }, { id: 20 }];
        await usePlayerStore.getState().playFromSearch(20);

        // current search changed before extension
        searchState.current_search = { other: true };
        await usePlayerStore.getState().playNext();
        expect(usePlayerStore.getState().loading).toBe(false);
        expect(searchMore).not.toHaveBeenCalled();

        // back to the original search, scroll adds no new songs
        searchState.current_search = (usePlayerStore.getState().queue_context as any).search;
        searchMore = vi.fn(async () => {});
        await usePlayerStore.getState().playFromSearch(20);
        await usePlayerStore.getState().playNext();
        expect(usePlayerStore.getState().playing).toBe(false);
        expect(usePlayerStore.getState().loading).toBe(false);

        // meta/duplicate items are ignored and new items are added in shuffled order
        items = [{ id: 10 }, { id: 20 }];
        searchMore = vi.fn(async () => {
            items = [...items, { id: 20 }, { _type: 'song_source', id: 1 }, { id: 30 }];
        });
        shuffleSetting = true;
        await usePlayerStore.getState().playFromSearch(10);
        await usePlayerStore.getState().playNext();
        expect(usePlayerStore.getState().current?.song.id).toBe(20);
        await usePlayerStore.getState().playNext();
        const state = usePlayerStore.getState();
        expect(state.queue_ids).toEqual([10, 20, 30]);
        expect(state.current?.song.id).toBe(30);
        expect(new Set(state.order)).toEqual(new Set([0, 1, 2]));
    });

    it('does not start playback when the playlist is empty and plays a standalone next track as a no-op', async () => {
        getSetSongsMock.mockReturnValue([]);
        await usePlayerStore.getState().playFromSet(7, 1);
        expect(usePlayerStore.getState().current).toBeUndefined();

        songs = { 55: makeSong(55) };
        items = [];
        await usePlayerStore.getState().playSong(55);
        await usePlayerStore.getState().playNext();
        expect(usePlayerStore.getState().current?.song.id).toBe(55);
        expect(usePlayerStore.getState().loading).toBe(false);
    });

    it('supports playlist options and playSong with set/context/preferred file', async () => {
        songs = { 10: makeSong(10), 20: makeSong(20, [mp3(201, 'good'), mp3(202, 'medium')]) };
        getSetSongsMock.mockReturnValue([{ song_id: 10 }, { song_id: 20 }]);

        await usePlayerStore.getState().playFromSet(7, undefined, { file_id: 202 });
        let state = usePlayerStore.getState();
        expect(state.current?.song.id).toBe(10);

        await usePlayerStore.getState().playSong(20, { set_id: 7, file_id: 202 });
        state = usePlayerStore.getState();
        expect(state.current?.song.id).toBe(20);
        expect(state.current?.file.id).toBe(202);
        expect(state.queue_context).toEqual({ kind: 'set', set_id: 7 });

        // song not in the set gets prepended
        await usePlayerStore.getState().playFromSet(7, 99);
        expect(usePlayerStore.getState().queue_ids[0]).toBe(99);

        // playSong uses the current search when the song is in the list
        items = [{ id: 10 }];
        await usePlayerStore.getState().playSong(10);
        state = usePlayerStore.getState();
        expect(state.queue_context).toEqual({ kind: 'search', search: searchState.current_search });
        expect(state.current?.song.id).toBe(10);
    });

    it('handles database failures and unplayable tracks', async () => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        songs = { 10: makeSong(10) };
        dbGetSongThrows = true;
        items = [{ id: 10 }];
        await usePlayerStore.getState().playFromSearch(10);
        expect(usePlayerStore.getState().playing).toBe(false);
        expect(usePlayerStore.getState().loading).toBe(false);
        expect(log).toHaveBeenCalled();

        dbGetSongThrows = false;
        songs = { 10: makeSong(10, []) };
        await usePlayerStore.getState().playFromSearch(10);
        expect(usePlayerStore.getState().current).toBeUndefined();
        expect(usePlayerStore.getState().playing).toBe(false);
    });

    it('ignores stale playback loads and duplicate order positions', async () => {
        let resolveSong!: (value: any) => void;
        songs = { 10: makeSong(10), 20: makeSong(20), 30: makeSong(30) };
        getSongMock.mockImplementation((id: number) => {
            if (id === 10) return new Promise((resolve) => (resolveSong = resolve));
            return Promise.resolve(songs[id] ?? null);
        });
        items = [{ id: 10 }, { id: 20 }];
        const first = usePlayerStore.getState().playFromSearch(10);
        await Promise.resolve();
        const second = usePlayerStore.getState().playFromSearch(20);
        await second;
        resolveSong(songs[10]);
        await first;
        expect(usePlayerStore.getState().current?.song.id).toBe(20);

        // duplicate order entry with no playable track returns false cleanly
        usePlayerStore.setState({
            queue_ids: [10, 20],
            order: [1, 1],
            order_pos: -1,
            current: { song: makeSong(10), file: mp3(1), queue_index: 0 },
            queue_context: undefined,
        });
        songs = { 20: makeSong(20, []) };
        getSongMock.mockImplementation(async (id: number) => songs[id] ?? null);
        await usePlayerStore.getState().playNext();
        expect(usePlayerStore.getState().playing).toBe(false);
    });

    it('no-ops when playNext/playPrev/selectFile/togglePlay have no valid state', async () => {
        await usePlayerStore.getState().playNext();
        await usePlayerStore.getState().playPrev();
        await usePlayerStore.getState().selectFile(1);
        usePlayerStore.getState().togglePlay();
        expect(usePlayerStore.getState().current).toBeUndefined();

        songs = { 10: makeSong(10) };
        items = [{ id: 10 }];
        await usePlayerStore.getState().playFromSearch(10);
        await usePlayerStore.getState().selectFile(999); // not an mp3 recording
        expect(usePlayerStore.getState().current?.file.id).toBe(101);

        usePlayerStore.getState().togglePlay();
        expect(usePlayerStore.getState().playing).toBe(false);
        await usePlayerStore.getState().selectFile(101);
        expect(usePlayerStore.getState().playing).toBe(true);
        usePlayerStore.getState().togglePlay();
        usePlayerStore.getState().togglePlay();
        expect(usePlayerStore.getState().playing).toBe(true);

        await usePlayerStore.getState().selectFile(102);
        expect(usePlayerStore.getState().duration).toBe(0);
        expect(usePlayerStore.getState().playing).toBe(true);
    });

    it('handles previous playback failure', async () => {
        songs = { 10: makeSong(10), 20: makeSong(20) };
        getSetSongsMock.mockReturnValue([{ song_id: 10 }, { song_id: 20 }]);
        await usePlayerStore.getState().playFromSet(7, 20);
        songs[10] = makeSong(10, []);
        await usePlayerStore.getState().playPrev();
        expect(usePlayerStore.getState().playing).toBe(false);
        expect(usePlayerStore.getState().loading).toBe(false);
    });

    it('uses downloaded local audio and handles audio source failures', async () => {
        songs = { 10: makeSong(10) };
        items = [{ id: 10 }];
        localAllowed = true;
        downloaded = { local_url: 'file://local-song.mp3' };
        const audio = {
            src: '',
            currentTime: 0,
            play: vi.fn().mockResolvedValue(undefined),
            pause: vi.fn(),
            load: vi.fn(),
        } as unknown as HTMLAudioElement;
        player_mod.register_player_audio(audio);
        await usePlayerStore.getState().playFromSearch(10);
        expect(audio.src).toBe('file://local-song.mp3');
        await usePlayerStore.getState().selectFile(102);
        expect(audio.src).toBe('file://local-song.mp3');

        // local url resolution errors fall back to the normal path
        localUrlThrows = true;
        await usePlayerStore.getState().selectFile(101);
        expect(audio.src).toBe('/song-101.mp3');
        expect(player_mod.get_player_audio()).toBe(audio);

        // stop registration pauses the element and ignores pause errors
        (audio.pause as MockFn).mockImplementation(() => {
            throw new Error('cannot pause');
        });
        player_mod.register_player_audio(null);
        expect(player_mod.get_player_audio()).toBeNull();
    });

    it('handles audio load/play failures and stale audio loads', async () => {
        songs = { 10: makeSong(10) };
        items = [{ id: 10 }];

        const audio = {
            src: '',
            currentTime: 0,
            play: vi.fn().mockRejectedValue(new Error('autoplay blocked')),
            pause: vi.fn(),
            load: vi.fn().mockImplementation(() => {
                throw new Error('load not supported');
            }),
        } as unknown as HTMLAudioElement;
        player_mod.register_player_audio(audio);
        await usePlayerStore.getState().playFromSearch(10);
        expect(usePlayerStore.getState().playing).toBe(false);

        (audio.play as MockFn).mockImplementation(() => {
            throw new Error('sync play failure');
        });
        await usePlayerStore.getState().playFromSearch(10);
        expect(usePlayerStore.getState().playing).toBe(false);

        // src setter failure stops playback
        const throwingAudio = {
            set src(_value: string) {
                throw new Error('bad src');
            },
            currentTime: 0,
            play: vi.fn().mockResolvedValue(undefined),
            pause: vi.fn(),
        } as unknown as HTMLAudioElement;
        player_mod.register_player_audio(throwingAudio);
        await usePlayerStore.getState().playFromSearch(10);
        expect(usePlayerStore.getState().playing).toBe(false);
        expect(usePlayerStore.getState().loading).toBe(false);

        // register audio when nothing is playing still registers it
        player_mod.register_player_audio(audio);
        expect(player_mod.get_player_audio()).toBe(audio);
    });

    it('handles toggling playback failures and seeking well when no audio exists or seeking throws', async () => {
        songs = { 10: makeSong(10) };
        items = [{ id: 10 }];
        await usePlayerStore.getState().playFromSearch(10);
        // no audio registered yet
        usePlayerStore.getState().togglePlay();
        expect(usePlayerStore.getState().playing).toBe(false);
        usePlayerStore.getState().seekTo(5);
        expect(usePlayerStore.getState().progress).toBe(5);

        const audio = {
            src: '',
            currentTime: 0,
            play: vi.fn().mockRejectedValue(new Error('blocked')),
            pause: vi.fn(),
        } as unknown as HTMLAudioElement;
        Object.defineProperty(audio, 'currentTime', {
            configurable: true,
            get: () => 0,
            set: () => {
                throw new Error('cannot seek');
            },
        });
        player_mod.register_player_audio(audio);
        await usePlayerStore.getState().playFromSearch(10);
        usePlayerStore.getState().seekTo(7);
        expect(usePlayerStore.getState().progress).toBe(7);

        // togglePlay failure paths
        usePlayerStore.getState().togglePlay();
        expect(usePlayerStore.getState().playing).toBe(true);
        usePlayerStore.getState().togglePlay();
        expect(usePlayerStore.getState().playing).toBe(false);
        await Promise.resolve();
        (audio.play as MockFn).mockImplementation(() => {
            throw new Error('sync error');
        });
        usePlayerStore.getState().togglePlay();
        expect(usePlayerStore.getState().playing).toBe(false);

        (audio.pause as MockFn).mockImplementation(() => {
            throw new Error('pause error');
        });
        usePlayerStore.setState({ playing: true });
        usePlayerStore.getState().togglePlay();
        expect(usePlayerStore.getState().playing).toBe(false);
    });

    it('shuffles an empty/currentless queue and syncs persisted shuffle', () => {
        usePlayerStore.getState().setShuffle(true);
        const state = usePlayerStore.getState();
        expect(state.shuffle).toBe(true);
        expect(state.order).toEqual([]);
        expect(state.order_pos).toBe(0);

        shuffleSetting = false;
        usePlayerStore.getState().syncShuffle();
        expect(usePlayerStore.getState().shuffle).toBe(false);
        // no change means no update
        usePlayerStore.getState().syncShuffle();
        expect(usePlayerStore.getState().shuffle).toBe(false);

        // settings failures do not break playback
        settingsGetThrows = true;
        usePlayerStore.getState().syncShuffle();
        expect(usePlayerStore.getState().shuffle).toBe(false);
        settingsUpdateThrows = true;
        usePlayerStore.getState().setShuffle(true);
        expect(usePlayerStore.getState().shuffle).toBe(true);
        expect(usePlayerStore.getState().order).toEqual([]);
    });

    it('restores the last played playlist queue, song, recording and position on startup', async () => {
        songs = { 10: makeSong(10), 20: makeSong(20), 30: makeSong(30) };
        getSetSongsMock.mockReturnValue([{ song_id: 10 }, { song_id: 20 }, { song_id: 30 }]);

        await usePlayerStore.getState().playFromSet(7, 20);
        usePlayerStore.getState().seekTo(12.5);
        expect(usePlayerStore.getState().current?.song.id).toBe(20);

        const saved = JSON.parse(localStorage.getItem('player-last-played') || 'null');
        expect(saved).toMatchObject({
            queue_ids: [10, 20, 30],
            queue_context: { kind: 'set', set_id: 7 },
            order: [0, 1, 2],
            order_pos: 1,
            queue_index: 1,
            current_song_id: 20,
            current_file_id: 201,
            progress: 12.5,
            playing: true,
        });

        // Simulate a fresh app start / module reload while keeping persistent storage
        await loadStore(false);
        songs = { 10: makeSong(10), 20: makeSong(20), 30: makeSong(30) };
        const audio = {
            src: '',
            currentTime: 0,
            play: vi.fn().mockResolvedValue(undefined),
            pause: vi.fn(),
            load: vi.fn(),
        } as unknown as HTMLAudioElement;
        player_mod.register_player_audio(audio);

        await usePlayerStore.getState().restoreLastPlayed();

        const state = usePlayerStore.getState();
        expect(state.queue_ids).toEqual([10, 20, 30]);
        expect(state.queue_context).toEqual({ kind: 'set', set_id: 7 });
        expect(state.order_pos).toBe(1);
        expect(state.current?.song.id).toBe(20);
        expect(state.current?.file.id).toBe(201);
        expect(state.progress).toBe(12.5);
        expect(state.playing).toBe(true);
        expect(audio.src).toContain('/song-201.mp3');
        expect(audio.currentTime).toBe(12.5);
        expect(audio.play).toHaveBeenCalled();
    });

    it('ignores invalid saved playback state and only restores once', async () => {
        localStorage.setItem('player-last-played', 'not json');
        await loadStore(false);
        expect(localStorage.getItem('player-last-played')).toBe('not json');
        await usePlayerStore.getState().restoreLastPlayed();
        expect(usePlayerStore.getState().current).toBeUndefined();

        // A subsequent restore attempt is a no-op
        localStorage.setItem(
            'player-last-played',
            JSON.stringify({
                queue_ids: [10],
                order: [0],
                order_pos: 0,
                queue_index: 0,
                current_song_id: 10,
                progress: 0,
                duration: 0,
                shuffle: false,
                playing: false,
            }),
        );
        await usePlayerStore.getState().restoreLastPlayed();
        expect(usePlayerStore.getState().current).toBeUndefined();
    });

    it('only plays from helper when app mode is player', async () => {
        songs = { 10: makeSong(10) };
        items = [];
        appMode = 'worship';
        await player_mod.play_in_player_mode(10);
        expect(usePlayerStore.getState().current).toBeUndefined();

        appMode = 'player';
        await player_mod.play_in_player_mode(10);
        expect(usePlayerStore.getState().current?.song.id).toBe(10);
    });
});
