import { eventSocket } from './event-socket';
import { random_int } from './globals';
import { Subject } from './observable';
import { persistentStorage } from './persistent-storage.es5';

export type SetSong = { song_id: number; song_key?: string | number; capo?: number };

const send_set_event = eventSocket.add_queue('sets');
export const on_set_db_update = new Subject<void>();

function generateUUID(): string {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = random_int(16);
        return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
    });
}

const _storage_key = 'set_data';

type IntBool = 0 | 1;

export interface SetEntry {
    live?: IntBool;
    create: number;
    update?: number;
    name: string;
    uuid: string;
    v: number;
    songs: SetSong[];
    deleted?: IntBool;
    shared_live?: IntBool;
    local?: Record<number, Partial<SetSong>>;
    ro?: IntBool;
    id: number;
    total?: number;
}

interface ExportedSet {
    uuid: string;
    name: string;
    create: number;
    update?: number;
    songs: SetSong[];
    live?: IntBool;
    shared_live?: IntBool;
    ro?: IntBool;
}

export interface SetExportFile {
    version: 1;
    sets: ExportedSet[];
}

export interface ImportSetsResult {
    added: number;
    updated: number;
    skipped: number;
}

function is_object(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parse_export_timestamp(value: unknown): number | undefined {
    if (value === undefined || value === null) return undefined;
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) throw new Error('Invalid set timestamp');
    return value;
}

function parse_export_flag(value: unknown): IntBool | undefined {
    return value === 1 || value === true ? 1 : undefined;
}

function parse_exported_song(raw: unknown): SetSong {
    if (!is_object(raw)) throw new Error('Invalid song in sets file');

    const raw_song_id = raw.song_id;
    const song_id = typeof raw_song_id === 'number' ? raw_song_id : typeof raw_song_id === 'string' && raw_song_id.trim() !== '' ? Number(raw_song_id) : NaN;
    if (!Number.isInteger(song_id) || song_id <= 0) throw new Error('Invalid song id in sets file');

    const song: SetSong = { song_id };

    if (raw.song_key !== undefined && raw.song_key !== null) {
        if (typeof raw.song_key !== 'string' && typeof raw.song_key !== 'number') throw new Error('Invalid song key in sets file');
        song.song_key = raw.song_key;
    }

    if (raw.capo !== undefined && raw.capo !== null && raw.capo !== '') {
        const capo = typeof raw.capo === 'number' ? raw.capo : typeof raw.capo === 'string' && raw.capo.trim() !== '' ? Number(raw.capo) : NaN;
        if (!Number.isFinite(capo)) throw new Error('Invalid song capo in sets file');
        song.capo = capo;
    }

    return song;
}

function parse_export_file(data: unknown): ExportedSet[] {
    if (!is_object(data)) throw new Error('Invalid sets file');
    if (data.version !== 1) throw new Error('Unsupported sets file version');
    if (!Array.isArray(data.sets)) throw new Error('Invalid sets file');

    const seen_uuids = new Set<string>();

    return data.sets.map((raw) => {
        if (!is_object(raw)) throw new Error('Invalid set in sets file');

        const uuid = raw.uuid;
        if (typeof uuid !== 'string' || !uuid) throw new Error('Invalid set uuid');
        if (seen_uuids.has(uuid)) throw new Error('Duplicate set uuid');
        seen_uuids.add(uuid);

        const name = raw.name;
        if (typeof name !== 'string') throw new Error('Invalid set name');

        const raw_songs = raw.songs ?? [];
        if (!Array.isArray(raw_songs)) throw new Error('Invalid songs in sets file');

        const seen_song_ids = new Set<number>();
        const songs = raw_songs.map((raw_song) => {
            const song = parse_exported_song(raw_song);
            if (seen_song_ids.has(song.song_id)) throw new Error('Duplicate song in set');
            seen_song_ids.add(song.song_id);
            return song;
        });

        const entry: ExportedSet = {
            uuid,
            name,
            create: parse_export_timestamp(raw.create) ?? 0,
            songs,
        };

        const update = parse_export_timestamp(raw.update);
        if (update !== undefined) entry.update = update;
        const live = parse_export_flag(raw.live);
        if (live !== undefined) entry.live = live;
        const shared_live = parse_export_flag(raw.shared_live);
        if (shared_live !== undefined) entry.shared_live = shared_live;
        const ro = parse_export_flag(raw.ro);
        if (ro !== undefined) entry.ro = ro;

        return entry;
    });
}

interface SetDBData {
    max_id: number;
    sets: Record<number, SetEntry>;
}

export class SetDB {
    _data: SetDBData;
    _watchers: Record<string, number>;

    constructor() {
        this._data = persistentStorage.getObj(_storage_key, {
            max_id: 1,
            sets: {},
        }) as SetDBData;

        this._watchers = {}; // guid -> set id

        Promise.race([eventSocket.is_setup(), new Promise((r) => setTimeout(r, 2000))]).then(() => {
            const now = Date.now();
            Object.values(this._data.sets)
                .filter((set) => set.live && now - set.create < 7 * 24 * 60 * 60 * 1000) // only automatically track recently created sets
                .forEach((set) => this._add_watcher(set.uuid, set.id));
        });

        // Update set lists to contain new data. Remove in Jan 2020
        const to_update = Object.values(this._data.sets).filter((set) => !set.uuid);
        if (to_update.length) {
            to_update.forEach((set) => {
                set.uuid = generateUUID();

                // create still monatonically increasing but low number means we can probably figure out if it was old or new version
                set.create = set.id;
                set.v = 0;
            });
            this._save_changed_sets(to_update);
        }
    }

    _save_sets(): void {
        persistentStorage.setObj(_storage_key, this._data);
        on_set_db_update.next();
    }

    async _watch_live_set(set_uuid: string, v = 0, timeout_ms?: number): Promise<SetEntry | void | null> {
        // As set uuids are unique and copied from the original shared set
        // there should only ever be one of these in the local set database.
        // Signal a duplicate add attempt by an empty resolved promise.
        if (this._watchers[set_uuid]) return;

        return new Promise((resolve) => {
            let settled = false;
            let timeout_id: ReturnType<typeof setTimeout> | undefined;
            const channel = `sets/${set_uuid}`;
            const clear_timeout = () => {
                if (timeout_id !== undefined) {
                    clearTimeout(timeout_id);
                    timeout_id = undefined;
                }
            };
            const callback = (res: SetEntry | null) => {
                const first_response = !settled;
                if (first_response) {
                    settled = true;
                    clear_timeout();
                    resolve(res ?? null);
                }

                const set_id = this._watchers[set_uuid];
                if (!res || !set_id) return;

                // was definately something to update in the set - first connect
                // will always return at least the v key to show it has received
                // the subscription, but wont return data unless it has changed.
                const set = this._get_set(set_id);
                if (set && res.songs) {
                    set.name = res.name;
                    set.v = res.v;
                    set.songs = res.songs;
                }

                this._save_sets();
            };
            if (timeout_ms !== undefined && timeout_ms > 0) {
                timeout_id = setTimeout(() => {
                    if (settled) return;
                    settled = true;
                    timeout_id = undefined;
                    eventSocket.unregister_listener(channel);
                    resolve(null);
                }, timeout_ms);
            }
            eventSocket.register_listener(channel, callback, { v });
        });
    }

    _create_set(name: string, uuid = generateUUID(), v = 0, songs: SetSong[] = []): SetEntry {
        const set_id = this._data.max_id++;
        this._data.sets[set_id] = {
            id: set_id,
            name,
            uuid,
            create: Date.now(),
            v,
            songs,
        };
        return this._data.sets[set_id];
    }

    _add_watcher(set_uuid: string, set_id: number): void {
        if (!this._watchers[set_uuid]) {
            const set = this._get_set(set_id);
            if (set) this._watch_live_set(set_uuid, set.v);
        }
        this._watchers[set_uuid] = set_id;
    }

    _remove_watcher(set: SetEntry): void {
        if (!set.live || !this._watchers[set.uuid]) return;

        eventSocket.unregister_listener(`sets/${set.uuid}`);
        delete this._watchers[set.uuid];
    }

    async create_live_set(set_uuid: string): Promise<number> {
        const existing = this._get_set_by_uuid(set_uuid);
        if (existing) return existing.id;

        const res = await this._watch_live_set(set_uuid, 0, 5000);

        // If res is undefined then there was already a watcher for this uuid,
        // find and return its set id.
        if (res === undefined) {
            const watched_id = this._watchers[set_uuid];
            if (watched_id) return watched_id;
            throw new Error('Live set not found');
        }

        if (!res || res.deleted || typeof res.name !== 'string' || !Array.isArray(res.songs)) {
            eventSocket.unregister_listener(`sets/${set_uuid}`);
            throw new Error('Live set not found');
        }

        const v = typeof res.v === 'number' && Number.isFinite(res.v) ? res.v : 0;
        const set = this._create_set(res.name, set_uuid, v, res.songs);
        this._add_watcher(set_uuid, set.id);

        // In the future we may wish to make live sets read/write in
        // some cases, but distributed multi-writer is much more
        // complex.
        set.live = 1;
        set.ro = 1;
        this._save_sets();
        return set.id;
    }

    _get_set_by_uuid(set_uuid: string): SetEntry | undefined {
        // Not very efficient algo but shouldn't matter.
        return Object.values(this._data.sets).find((set) => set.uuid == set_uuid);
    }

    _get_set(set_id: number): SetEntry | null {
        const set = this._data.sets[set_id];
        return set && !set.deleted ? set : null;
    }

    async create_set(name: string): Promise<number> {
        const set = this._create_set(name);
        this._save_sets();
        return set.id;
    }

    async get_song_set_details(set_id: number, song_id: number) {
        const details = this._find_song_in_set(set_id, song_id);
        if (!details) return;

        const song = { ...details.song };
        if (details.set.local && details.set.local[song_id]) Object.assign(song, details.set.local[song_id]);
        return song;
    }

    _find_song_in_set(set_id: number, song_id: number) {
        const set = this._get_set(set_id);
        if (!set) return;

        for (let i = 0; i < set.songs.length; i++) {
            if (set.songs[i].song_id == song_id)
                return {
                    set,
                    song: set.songs[i],
                };
        }

        return;
    }

    find_song_position_in_set(set_id: number, song_id: number) {
        const set = this._get_set(set_id);
        if (!set) return;

        for (let i = 0; i < set.songs.length; i++)
            if (set.songs[i].song_id == song_id)
                return {
                    set,
                    position: i,
                };

        return;
    }

    async add_song_to_set(set_id: number, song_id: number, song_key?: string | number, capo?: number) {
        return this.add_songs_to_set(set_id, [{ song_id, song_key, capo }]);
    }

    async add_songs_to_set(set_id: number, songs: SetSong[]) {
        const set = this._get_set(set_id);
        if (!set || set.ro) throw 'Set not writable';

        const existing_ids = new Set(set.songs.map((song) => song.song_id));
        const seen_ids = new Set<number>();
        for (const song of songs) {
            if (existing_ids.has(song.song_id) || seen_ids.has(song.song_id)) throw undefined;
            seen_ids.add(song.song_id);
        }

        if (!songs.length) return;

        for (const song of songs) {
            // TODO: Validate the song before adding
            const normalized: SetSong = {
                song_id: song.song_id,
                song_key: song.song_key,
                capo: song.capo,
            };
            set.songs.push(normalized);
        }

        this._set_changed(set);
    }

    update_song_in_set(set_id: number, song_id: number, song_key?: string | number, capo?: number) {
        const details = this._find_song_in_set(set_id, song_id);
        if (details) {
            const { set, song } = details;
            const updater = (item: Partial<SetSong>) => {
                if (song_key !== undefined) item.song_key = song_key;
                if (capo !== undefined) item.capo = capo;
            };

            if (set.live) {
                // store local info with a song if set is live
                if (!set.local) set.local = {};
                if (!set.local[song_id]) set.local[song_id] = {};
                const local = set.local[song_id] as Partial<SetSong>;
                updater(local);

                // If the capo/key has been set to the same as in the set then just revert it to follow the set
                (Object.keys(local) as (keyof SetSong)[]).forEach((item) => {
                    if (song[item] === local[item]) delete local[item];
                });

                this._save_set_local_info(set);
            } else if (!set.ro) {
                updater(song);
                this._set_changed(set);
            }
        }
    }

    async get_set_list(): Promise<SetEntry[]> {
        const ret = Object.values(this._data.sets)
            .filter((set) => !set.deleted)
            .sort((a, b) => (b.update || b.create) - (a.update || a.create)) // Reverse the order (ie most recently updated first)
            .map((set) => ({ ...set, total: set.songs.length }));

        return ret;
    }

    export_sets(): SetExportFile {
        const sets = Object.values(this._data.sets)
            .filter((set) => !set.deleted)
            .sort((a, b) => (b.update ?? b.create) - (a.update ?? a.create))
            .map((set) => {
                const entry: ExportedSet = {
                    uuid: set.uuid,
                    name: set.name,
                    create: set.create,
                    songs: set.songs.map((song) => {
                        const exported_song: SetSong = { song_id: song.song_id };
                        if (song.song_key !== undefined) exported_song.song_key = song.song_key;
                        if (song.capo !== undefined) exported_song.capo = song.capo;
                        return exported_song;
                    }),
                };

                if (set.update !== undefined) entry.update = set.update;
                if (set.live) entry.live = 1;
                if (set.shared_live) entry.shared_live = 1;
                if (set.ro) entry.ro = 1;

                return entry;
            });

        return { version: 1, sets };
    }

    async import_sets(data: unknown): Promise<ImportSetsResult> {
        const entries = parse_export_file(data).sort((a, b) => (a.update ?? a.create) - (b.update ?? b.create));
        const result: ImportSetsResult = { added: 0, updated: 0, skipped: 0 };

        entries.forEach((entry) => {
            const existing = this._get_set_by_uuid(entry.uuid);

            if (existing && !existing.deleted) {
                if (existing.ro) {
                    result.skipped++;
                    return;
                }

                const existing_ts = existing.update ?? existing.create;
                const imported_ts = entry.update ?? entry.create;
                if (imported_ts <= existing_ts) {
                    result.skipped++;
                    return;
                }

                existing.name = entry.name;
                existing.songs = entry.songs.map((song) => ({ ...song }));
                if (entry.shared_live) existing.shared_live = 1;
                this._set_changed(existing);
                result.updated++;
                return;
            }

            const set = this._create_set(
                entry.name,
                entry.uuid,
                0,
                entry.songs.map((song) => ({ ...song })),
            );
            if (entry.create) set.create = entry.create;
            if (entry.update !== undefined) set.update = entry.update;
            if (entry.live) set.live = 1;
            if (entry.ro) set.ro = 1;
            if (entry.shared_live) set.shared_live = 1;

            if (set.ro) {
                this._save_sets();
                if (set.live) this._add_watcher(set.uuid, set.id);
            } else {
                this._set_changed(set);
            }

            result.added++;
        });

        return result;
    }

    // Throws if not found
    async get_set(set_id: number): Promise<SetEntry> {
        const set = this._get_set(set_id);
        if (set && set.live)
            // Ensure we are up to date if not watched already
            this._add_watcher(set.uuid, set.id);
        if (set) return set;

        throw undefined;
    }

    mark_shared_live(set_id: number, shared_live: IntBool = 1): void {
        const set = this._get_set(set_id);
        if (!set || set.ro || set.shared_live === shared_live) return;
        set.shared_live = shared_live;
        this._set_changed(set);
    }

    get_set_title(set_id: number) {
        return this.get_set(set_id).then((set) => set.name);
    }

    get_songs(set_id: number): SetSong[] {
        const set = this._get_set(set_id);
        return set ? set.songs : [];
    }

    delete_set(set_id: number): void {
        const set = this._get_set(set_id);
        if (!set) return;

        if (set.live) this._remove_watcher(set);

        if (set.ro) {
            delete this._data.sets[set_id];
            this._save_sets();
        } else {
            set.deleted = 1;
            this._set_changed(set);
        }
    }

    async rename_set(set_id: number, name: string) {
        const set = this._get_set(set_id);
        if (set?.ro) throw 'Cannot rename a read-only set';

        if (set) {
            set.name = name;
            this._set_changed(set);
        }
    }

    delete_song_from_set(song_id: number, set_id: number): void {
        const details = this.find_song_position_in_set(set_id, song_id);
        if (details) {
            if (details.set.ro) return;

            details.set.songs.splice(details.position, 1);
            this._set_changed(details.set);
        }
    }

    update_set_db_order(set_id: number, id_order: number[]): void {
        const set = this._get_set(set_id);
        if (!set || set.ro) return;

        const songsMap: Record<number, SetSong> = {};
        for (const item of set.songs) songsMap[item.song_id] = item;

        set.songs = id_order.map((id) => songsMap[id]).filter((song): song is SetSong => !!song);

        this._set_changed(set);
    }

    _set_changed(set: SetEntry): void {
        if (set.ro) throw 'Calling set_changed on a ro set';

        set.v++; // Increment version counter
        set.update = Date.now();
        this._save_changed_sets([set]);
    }

    _save_changed_sets(sets: SetEntry[]): void {
        sets.filter((set) => !set.ro).forEach((set) => {
            const save_set = { ...set };
            delete save_set.local; // dont save local data to the server
            send_set_event(save_set, set.uuid); // Only ever queue the latest of a given uuid to submit to the server

            if (set.deleted)
                // Remove locally now synced to server
                delete this._data.sets[set.id];
        });

        this._save_sets();
    }

    _save_set_local_info(set: SetEntry): void {
        if (!set.live) throw 'Calling _save_set_local_info on a normal set';
        this._save_sets();
    }
}
export const SET_DB = new SetDB();
