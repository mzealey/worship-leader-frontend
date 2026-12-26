import { useSongListStore } from './db-search';
import { SET_DB } from './set-db';
import type { SongShortData } from './song';

export type SongNavigationDirection = -1 | 1;

export interface SetSwitcherLike {
    can_prev(): boolean;
    can_next(): boolean;
    move(amount: number): number;
}

function adjacent_song_in_search(song_id: number, direction: SongNavigationDirection): number | undefined {
    const ids: number[] = [];
    const seen = new Set<number>();
    for (const item of useSongListStore.getState().items) {
        if ('_type' in item) continue;
        const id = (item as SongShortData).id;
        if (typeof id === 'number' && id > 0 && !seen.has(id)) {
            seen.add(id);
            ids.push(id);
        }
    }

    const index = ids.indexOf(song_id);
    if (index === -1) return undefined;
    const target_index = index + direction;
    return target_index >= 0 && target_index < ids.length ? ids[target_index] : undefined;
}

function adjacent_song_in_set(set_id: number, song_id: number, direction: SongNavigationDirection): number | undefined {
    const ids = (SET_DB.get_songs(set_id) || []).map((song) => song.song_id);
    const index = ids.indexOf(song_id);
    if (index === -1) return undefined;
    const target_index = index + direction;
    return target_index >= 0 && target_index < ids.length ? ids[target_index] : undefined;
}

export function get_adjacent_song_id(
    song_id: number,
    set_id: number | undefined,
    direction: SongNavigationDirection,
    set_switcher?: SetSwitcherLike,
): number | undefined {
    if (set_id !== undefined) {
        if (set_switcher) {
            if (direction < 0 ? !set_switcher.can_prev() : !set_switcher.can_next()) return undefined;
            const target_id = set_switcher.move(direction);
            return target_id === song_id ? undefined : target_id;
        }
        return adjacent_song_in_set(set_id, song_id, direction);
    }
    return adjacent_song_in_search(song_id, direction);
}
