import { create } from 'zustand';
import { DB } from './db';
import { Subject, type Subscription } from './observable';
import { persistentStorage } from './persistent-storage.es5';

const on_favourite = new Subject<number>();

// Starring/ratings code
const _storage_key = 'favourites';

export type FavouriteEntry = {
    favourite?: 0 | 1;
    rating?: number;
};

export interface ImportFavouritesResult {
    added: number;
    skipped: number;
}

export function parse_favourites_export(raw: unknown): number[] {
    if (raw === undefined || raw === null) return [];
    if (!Array.isArray(raw)) throw new Error('Invalid favourites in data file');

    const ret: number[] = [];
    const seen = new Set<number>();
    raw.forEach((raw_id) => {
        const song_id = typeof raw_id === 'number' ? raw_id : typeof raw_id === 'string' && raw_id.trim() !== '' ? Number(raw_id) : NaN;
        if (!Number.isInteger(song_id) || song_id <= 0) throw new Error('Invalid favourite song id');
        if (seen.has(song_id)) return;
        seen.add(song_id);
        ret.push(song_id);
    });

    return ret;
}

export class FavouriteDB {
    _data: Record<string, FavouriteEntry>;

    constructor() {
        this._data = persistentStorage.getObj<Record<string, FavouriteEntry>>(_storage_key, {});
    }

    _save(): void {
        // Kill empty values
        for (const song_id in this._data) if (!Object.keys(this._data[song_id] ?? {}).length) delete this._data[song_id];

        persistentStorage.setObj(_storage_key, this._data);
    }

    _get_song(song_id: number): FavouriteEntry {
        const key = String(song_id);
        if (!this._data[key]) this._data[key] = {};

        return this._data[key];
    }

    get_favourite(song_id: number): boolean {
        return !!this._get_song(song_id).favourite;
    }

    // Return an object of song ids that are favourited
    get_favourites(): Record<string, 1> {
        const ret: Record<string, 1> = {};
        for (const song_id in this._data) if (this._data[song_id]?.favourite) ret[song_id] = 1;
        return ret;
    }

    async set_favourite(song_id: number, value: boolean): Promise<void> {
        const song = this._get_song(song_id);
        song.favourite = value ? 1 : 0;
        this._save();
        on_favourite.next(song_id);

        // Update offlinedb too once we have it available to us
        const db = await DB;
        await db.set_favourite(song_id, value ? 1 : 0);
    }
    subscribe(fn: (song_id: number) => void): Subscription {
        return on_favourite.subscribe(fn);
    }

    get_rating(song_id: number): number {
        return this._get_song(song_id).rating ?? 0;
    }

    set_rating(song_id: number, score: number): void {
        const song = this._get_song(song_id);
        song.rating = score;
        this._save();
    }

    export_favourites(): number[] {
        const ret: number[] = [];
        for (const song_id in this._data) {
            if (this._data[song_id]?.favourite) {
                const id = Number(song_id);
                if (Number.isFinite(id)) ret.push(id);
            }
        }
        return ret.sort((a, b) => a - b);
    }

    async import_favourites(data: unknown): Promise<ImportFavouritesResult> {
        const favourite_ids = parse_favourites_export(data);
        const result: ImportFavouritesResult = { added: 0, skipped: 0 };
        const changed_favourites: number[] = [];

        favourite_ids.forEach((song_id) => {
            const song = this._get_song(song_id);
            if (song.favourite) {
                result.skipped++;
                return;
            }

            song.favourite = 1;
            result.added++;
            changed_favourites.push(song_id);
        });

        if (changed_favourites.length) {
            this._save();
            changed_favourites.forEach((song_id) => on_favourite.next(song_id));
            const db = await DB;
            await Promise.all(changed_favourites.map((song_id) => db.set_favourite(song_id, 1)));
        }

        return result;
    }
}
export const FAVOURITE_DB = new FavouriteDB();

const useFavouriteVersion = create<{ version: number }>(() => ({ version: 0 }));

FAVOURITE_DB.subscribe(() => {
    useFavouriteVersion.setState((s) => ({ version: s.version + 1 }));
});

export { useFavouriteVersion };
