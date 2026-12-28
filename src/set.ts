import { SET_DB } from './set-db';

function split_comma(str?: string): string[] {
    if (!str)
        // older version of client did not have eg keys/capos
        return [];

    // In some cases we get stuff double- or tripple-encoded (ie %252C) for
    // some reason so decode that if it looks like that was the case
    while (/%2C/i.test(str) && !/,/.test(str)) str = decodeURIComponent(str);

    return str.split(/,/);
}

export interface CreateSetOptions {
    set_uuid?: string;
    new_set?: string;
    keys?: string;
    capos?: string;
    song_ids?: string;
}

function parse_snapshot_songs(opts: CreateSetOptions): Array<{ song_id: number; song_key?: string; capo?: number }> {
    const song_ids = split_comma(opts.song_ids);
    if (!song_ids.length) return [];

    const keys = split_comma(opts.keys);
    const capos = split_comma(opts.capos);
    const seen_ids = new Set<number>();

    return song_ids.map((raw_song_id, i) => {
        const song_id = Number(raw_song_id);
        if (!Number.isInteger(song_id) || song_id <= 0) throw new Error('Invalid song id');
        if (seen_ids.has(song_id)) throw new Error('Duplicate song in set');
        seen_ids.add(song_id);

        const song: { song_id: number; song_key?: string; capo?: number } = { song_id };
        const key = keys[i];
        if (key !== undefined && key !== '') song.song_key = key;

        const capo_text = capos[i]?.trim();
        if (capo_text) {
            const capo = Number(capo_text);
            if (Number.isFinite(capo)) song.capo = capo;
        }
        return song;
    });
}

// Given a dictionary parsed from a url's search parameters, create a new set
// and go to it.
let last_set_add = 0;
export async function create_set_from_url(opts: CreateSetOptions): Promise<number> {
    // Debounce any open/paste type events so we only add one set
    if (Date.now() - last_set_add < 100) throw new Error('Debounced');

    last_set_add = Date.now();

    const has_snapshot = opts.new_set !== undefined || opts.song_ids !== undefined;
    if (opts.set_uuid) {
        try {
            return await SET_DB.create_live_set(opts.set_uuid);
        } catch (err) {
            if (!has_snapshot) throw err;
            // If the live set is unavailable (offline or unknown uuid), fall
            // back to the snapshot parameters included in the share link.
        }
    }

    const song_details = parse_snapshot_songs(opts);
    const set_id = await SET_DB.create_set(opts.new_set ?? '');
    await SET_DB.add_songs_to_set(set_id, song_details);
    return set_id;
}
