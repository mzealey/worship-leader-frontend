import { bundled_langpack } from './bundled-langpack';
import { BUILD_TYPE, DB_INDEX_PATH } from './globals';
import { DEFAULT_LOCALE } from './i18n/locales';
import { i18n } from './i18n/runtime';
import type { DBLangCode } from './lang-types';
import { get_app_languages } from './langdetect.es5';
import { persistentStorage } from './persistent-storage.es5';
import { fetch_json } from './util';

// Start by trying to load the song language language pack from persistent storage, otherwise the remote server

// Holds song_language => { name: { ui_language => name, ... }, count: <db_total> }
let _song_language_translations: Record<DBLangCode, SongLanguage> | undefined;
let _loaded_locale: string | undefined;
export function song_language_translations(): Record<DBLangCode, SongLanguage> | undefined {
    return _loaded_locale === current_locale() ? _song_language_translations : undefined;
}

// Timestamp and promise of the last request to load the list of song languages
const _song_languages_last_load = new Map<string, number>();
const _song_languages_last_promise = new Map<string, Promise<Record<DBLangCode, SongLanguage>>>();

export interface SongLanguage {
    count: number;
    quality_mp3_count?: number;
    size?: number;
    name?: Record<string, string>;
}
interface SongLanguageBase {
    count: number;
    quality_mp3_count?: number;
    size?: number;
}
type LocalizedSongLanguages = Record<string, { name?: Record<string, string> }>;

const storage_key = (locale: string) => `song-languages-v2-${locale}`;

function current_locale() {
    return i18n.locale || DEFAULT_LOCALE;
}

function merge_song_languages(locale: string, base: Record<string, SongLanguageBase>, localized: LocalizedSongLanguages): Record<DBLangCode, SongLanguage> {
    const bundled_names = bundled_langpack(locale).language_names;
    const merged: Record<string, SongLanguage> = {};
    for (const [lang, info] of Object.entries(base || {})) {
        const names = localized?.[lang]?.name;
        let name: Record<string, string> | undefined;
        if (names && Object.keys(names).length) name = names;
        else if (bundled_names[lang]) name = { [locale]: bundled_names[lang] };
        merged[lang] = name ? { ...info, name } : { ...info };
    }
    return merged as Record<DBLangCode, SongLanguage>;
}

function embedded_song_languages(locale: string): Record<DBLangCode, SongLanguage> | null {
    if (BUILD_TYPE != 'www' || typeof document === 'undefined') return null;
    const elem = document.getElementById('json-song_lang_db');
    if (!elem) return null;
    const embedded_locale = elem.getAttribute('data-locale');
    if (embedded_locale && embedded_locale !== locale) return null;
    try {
        return JSON.parse(elem.innerHTML) as Record<DBLangCode, SongLanguage>;
    } catch {
        return null;
    }
}

// Return a list of song languages available on the server, with their
// translations.
export function refresh_song_languages(_with_spinner = false): Promise<Record<DBLangCode, SongLanguage>> {
    const locale = current_locale();

    // Don't continually hit the server, but refetch when the app has been
    // restarted if requested via this method
    const last_load = _song_languages_last_load.get(locale);
    const existing_promise = _song_languages_last_promise.get(locale);
    if (last_load && Date.now() - last_load < 3600 * 1000 && existing_promise) return existing_promise;

    let loading_promise: Promise<Record<DBLangCode, SongLanguage>>;
    const embedded = embedded_song_languages(locale);
    if (embedded) {
        loading_promise = Promise.resolve(embedded);
    } else {
        loading_promise = Promise.all([
            fetch_json<Record<string, SongLanguageBase>>(`${DB_INDEX_PATH}/base.json`, { cache: 'no-store' }),
            fetch_json<LocalizedSongLanguages>(`${DB_INDEX_PATH}/${locale}.json`, { cache: 'no-store' }),
        ]).then(([base, localized]) => merge_song_languages(locale, base || {}, localized || {}));
    }
    const promise = loading_promise.then((song_languages: Record<DBLangCode, SongLanguage>) => {
        if (current_locale() === locale) {
            _song_language_translations = song_languages;
            _loaded_locale = locale;
        }
        _song_languages_last_load.set(locale, Date.now());
        persistentStorage.setObj(storage_key(locale), song_languages);
        return song_languages;
    });
    _song_languages_last_promise.set(locale, promise);
    promise.catch(() => {
        if (_song_languages_last_promise.get(locale) === promise) _song_languages_last_promise.delete(locale);
    });
    return promise;
}

// Just try to load the song language translations from the current cache on
// startup. If we want to refresh the song database etc then we call
// refresh_song_languages() above
export function load_song_languages(no_wait: true): Record<DBLangCode, SongLanguage> | undefined;
export function load_song_languages(no_wait?: false): Promise<Record<DBLangCode, SongLanguage>> | undefined;
export function load_song_languages(no_wait?: boolean): Record<DBLangCode, SongLanguage> | Promise<Record<DBLangCode, SongLanguage>> | undefined {
    const locale = current_locale();
    if (_loaded_locale !== locale || !_song_language_translations) {
        const trans = persistentStorage.getObj(storage_key(locale)) as Record<DBLangCode, SongLanguage> | undefined;
        if (trans) {
            _song_language_translations = trans;
            _loaded_locale = locale;
        }
    }

    if (_loaded_locale === locale && _song_language_translations) return no_wait ? _song_language_translations : Promise.resolve(_song_language_translations);

    if (!no_wait) return refresh_song_languages();
}

// Return a default list of potential DB languages for this user based on their
// language settings. Instant return, no promises allowed.

/**
 * Return a default list of **database language codes** for the current
 * user based on their browser/UI language preferences, filtered to only
 * include languages that actually have song data available on the server.
 *
 * This function returns only base 2-character codes (e.g., `"en"`,
 * `"tr"`) — it never returns locale codes like `"en-GB"`. It is safe
 * to pass the result directly to {@link save_db_chosen_langs}.
 *
 * The function is synchronous and returns immediately (no promises),
 * falling back to `{ en: ... }` if the song language index has not been
 * loaded yet.
 *
 * @see {@link get_browser_languages} for raw browser language detection
 *      (may include locale codes — not suitable for DB selection).
 * @see {@link save_db_chosen_langs} where these codes are persisted.
 */
export function get_default_db_languages(): DBLangCode[] {
    const db_languages = load_song_languages(true) || ({ en: { count: 1 } } as Record<DBLangCode, SongLanguage>);
    return get_app_languages().filter((lang) => !!db_languages[lang as unknown as DBLangCode]) as unknown as DBLangCode[];
}
