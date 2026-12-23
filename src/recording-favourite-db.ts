import { create } from 'zustand';
import { persistentStorage } from './persistent-storage.es5';

const storage_key = 'favourite-recordings';

type RecordingFavourites = Record<string, number>;

function load_favourites(): RecordingFavourites {
    const ret: RecordingFavourites = {};
    let raw: Record<string, unknown> | undefined;
    try {
        raw = persistentStorage.getObj<Record<string, unknown>>(storage_key, {});
    } catch {
        return ret;
    }
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
        for (const [song_id, raw_file_id] of Object.entries(raw)) {
            const song = Number(song_id);
            const file_id = typeof raw_file_id === 'number' ? raw_file_id : typeof raw_file_id === 'string' ? Number(raw_file_id) : NaN;
            if (Number.isInteger(song) && song > 0 && Number.isInteger(file_id) && file_id > 0) {
                ret[String(song)] = file_id;
            }
        }
    }
    return ret;
}

interface RecordingFavouriteState {
    favourites: RecordingFavourites;
    set_favourite: (song_id: number, file_id: number) => void;
    remove_favourite: (song_id: number) => void;
    toggle_favourite: (song_id: number, file_id: number) => void;
}

export const useRecordingFavouriteStore = create<RecordingFavouriteState>((set, get) => ({
    favourites: load_favourites(),

    set_favourite(song_id, file_id) {
        const favourites = { ...get().favourites, [String(song_id)]: file_id };
        persistentStorage.setObj(storage_key, favourites);
        set({ favourites });
    },

    remove_favourite(song_id) {
        const favourites = { ...get().favourites };
        delete favourites[String(song_id)];
        persistentStorage.setObj(storage_key, favourites);
        set({ favourites });
    },

    toggle_favourite(song_id, file_id) {
        if (get().favourites[String(song_id)] === file_id) get().remove_favourite(song_id);
        else get().set_favourite(song_id, file_id);
    },
}));

export function get_favourite_recording_id(song_id: number): number | undefined {
    return useRecordingFavouriteStore.getState().favourites[String(song_id)];
}

export function useFavouriteRecordingId(song_id?: number): number | undefined {
    return useRecordingFavouriteStore((state) => (song_id ? state.favourites[String(song_id)] : undefined));
}
