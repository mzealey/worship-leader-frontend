import { DB_AVAILABLE } from './db';
import { get_db_chosen_langs } from './db/common';
import { send_error_report } from './error-catcher';
import { API_HOST, get_client_type, get_uuid, is_firsttime } from './globals';
import type { DBLangCode } from './lang-types';
import { get_default_db_languages, refresh_song_languages } from './song-languages';
import { unidecode } from './unidecode';
import { fetch_json, generate_search_params } from './util';

export interface DbLangEntry {
    code: DBLangCode;
    position: 'top' | 'bottom';
    selected: boolean;
    count: number;
    quality_mp3_count: number;
    unidecoded: string;
}

export async function getDbLangs({
    alreadySetup,
    lang_name,
    ui_lang,
}: {
    alreadySetup: boolean;
    lang_name: (code: string) => string;
    ui_lang?: string;
}): Promise<DbLangEntry[] | undefined> {
    // Get and set up available language selections
    async function get_all_langs(): Promise<DbLangEntry[]> {
        const available_langs = await refresh_song_languages();
        if (!Object.keys(available_langs).length) return Promise.reject();

        if ('onLine' in navigator && !navigator.onLine) return Promise.reject();

        return Promise.all(
            Object.entries(available_langs).map(async ([code, info]): Promise<DbLangEntry> => ({
                code: code as DBLangCode,
                position: 'bottom',
                selected: false,
                count: info.count,
                quality_mp3_count: info.quality_mp3_count ?? 0,
                unidecoded: await unidecode(lang_name(code).toLowerCase()),
            })),
        );
    }

    const defaults: Set<DBLangCode> = new Set(get_default_db_languages());

    // Additional languages that should be near the top as they are typical in
    // this country (gotten from the server based on our IP address)
    const data = {
        uuid: get_uuid(),
        client_type: get_client_type(),

        // Was the db already setup (ie this is through settings page) or not yet
        cur_db: alreadySetup ? 1 : 0,
        firsttime: is_firsttime ? 1 : 0,

        // For debug testing...
        //from_ip: '46.173.1.235',          // RU
        //from_ip: '73.140.138.150',          // US
    };

    // 4s timeout to not freeze the page if there is an API issue
    const preferred_langs_promise: Promise<Set<string>> = Promise.race([
        new Promise<Set<string>>((res) => setTimeout(() => res(defaults), 4000)),
        (async () => {
            try {
                const ret = await fetch_json<{ languages?: string[] }>(`${API_HOST}/api/app/default_language_prefs?${generate_search_params(data)}`);
                return new Set(ret.languages ?? []);
            } catch (e) {
                return defaults; // in case of connection error/timeout
            }
        })(),
    ]);

    // Combine all the promises together to generate the page with the data
    // they have fetched.
    try {
        const [all_langs, preferred_langs] = await Promise.all([get_all_langs(), preferred_langs_promise]);

        // Make sure the current UI language's song database is available near
        // the top and selected by default (unless the user already chose a set
        // of database languages). Prefer an exact variant (e.g. ar-EN) and fall
        // back to the base language code if the variant is unavailable.
        const ui_base_lang = ui_lang?.split(/[-_]/)[0].toLowerCase();
        const ui_db_lang =
            (ui_lang && all_langs.find((lang) => lang.code === ui_lang)?.code) ??
            (ui_base_lang && all_langs.find((lang) => lang.code.toLowerCase() === ui_base_lang)?.code);
        if (ui_db_lang) defaults.add(ui_db_lang as DBLangCode);

        // The current (or default) database languages to load as an array
        const loaded_langs = get_db_chosen_langs(Array.from(defaults));

        for (const lang of all_langs) {
            if (loaded_langs.includes(lang.code)) lang.selected = true;

            if (preferred_langs.has(lang.code) || lang.selected || lang.code === ui_db_lang) lang.position = 'top';
        }
        return all_langs;
    } catch (e) {
        try {
            await DB_AVAILABLE;
            return;
        } catch (e) {
            // If first time (ie db not initialized), then retry a
            // reload as it's essential that we get a database
            // loaded.
            send_error_report('db-init-failed', undefined); // note to us as we probably shouldn't ever get here...
            const db = await DB_AVAILABLE;
            await db.populate_db();
            return;
        }
    }
}
