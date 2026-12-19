import { spinner } from './component/spinner';
import { DB_INDEX_PATH } from './globals';
import { get_app_languages } from './langdetect.es5';
import { persistentStorage } from './persistent-storage.es5';
import { get_ui_lang } from './ui-lang';
import { fetch_json } from './util';

// Start by trying to load the song language language pack from persistent storage, otherwise the remote server

// Holds song_language => { name: { ui_language => name, ... }, count: <db_total> }
let _song_language_translations: Record<string, SongLanguage> | undefined;
let _loaded_locale: string | undefined;
export function song_language_translations(): Record<string, SongLanguage> | undefined {
    return _loaded_locale === get_ui_lang() ? _song_language_translations : undefined;
}

// Timestamp and promise of the last request to load the list of song languages
let _song_languages_last_load: number | undefined;
let _song_languages_last_promise: Promise<Record<string, SongLanguage>> | undefined;

interface SongLanguage {
    // TODO: Add the other fields
    count: number;
    size?: number;
    name?: Record<string, string>;
}
interface SongLanguageBase {
    count: number;
    size?: number;
}
type LocalizedSongLanguages = Record<string, { name?: Record<string, string> }>;

const storage_key = (locale: string) => `song-languages-v2-${locale}`;

function merge_song_languages(base: Record<string, SongLanguageBase>, localized: LocalizedSongLanguages): Record<string, SongLanguage> {
    const merged: Record<string, SongLanguage> = {};
    for (const [lang, info] of Object.entries(base || {})) {
        const names = localized?.[lang]?.name;
        merged[lang] = names ? { ...info, name: names } : { ...info };
    }
    return merged;
}

// Return a list of song languages available on the server, with their
// translations.
export function refresh_song_languages(with_spinner = false): Promise<Record<string, SongLanguage>> {
    const locale = get_ui_lang();

    // Don't continually hit the server, but refetch when the app has been
    // restarted if requested via this method
    if (_loaded_locale === locale && _song_languages_last_load && Date.now() - _song_languages_last_load < 3600 * 1000 && _song_languages_last_promise)
        return _song_languages_last_promise;

    let loading_promise: Promise<Record<string, SongLanguage>> = Promise.all([
        fetch_json<Record<string, SongLanguageBase>>(`${DB_INDEX_PATH}/base.json`, { cache: 'no-store' }),
        fetch_json<LocalizedSongLanguages>(`${DB_INDEX_PATH}/${locale}.json`, { cache: 'no-store' }),
    ]).then(([base, localized]) => merge_song_languages(base, localized));
    if (with_spinner) loading_promise = spinner(loading_promise);

    const promise = loading_promise.then((song_languages: Record<string, SongLanguage>) => {
        if (get_ui_lang() === locale) {
            _song_language_translations = song_languages;
            _loaded_locale = locale;
            _song_languages_last_load = Date.now();
        }
        persistentStorage.setObj(storage_key(locale), song_languages);
        return song_languages;
    });
    promise.catch(() => {
        if (_song_languages_last_promise === promise) _song_languages_last_promise = undefined;
    });
    _song_languages_last_promise = promise;
    return promise;
}

// Just try to load the song language translations from the current cache on
// startup. If we want to refresh the song database etc then we call
// refresh_song_languages() above
export function load_song_languages(no_wait: true): Record<string, SongLanguage> | undefined;
export function load_song_languages(no_wait?: false): Promise<Record<string, SongLanguage>> | undefined;
export function load_song_languages(no_wait?: boolean): Record<string, SongLanguage> | Promise<Record<string, SongLanguage>> | undefined {
    const locale = get_ui_lang();
    if (_loaded_locale !== locale) {
        _song_language_translations = undefined;
        _loaded_locale = undefined;
    }
    if (!_song_language_translations) {
        const trans = persistentStorage.getObj<Record<string, SongLanguage>>(storage_key(locale));
        if (trans) {
            _song_language_translations = trans;
            _loaded_locale = locale;
        }
    }

    if (_song_language_translations) return no_wait ? _song_language_translations : Promise.resolve(_song_language_translations);

    if (!no_wait) return refresh_song_languages();
}

// Return a default list of potential DB languages for this user based on their
// language settings. Instant return, no promises allowed.
export function get_default_db_languages(): string[] {
    const db_languages = load_song_languages(true) || { en: { count: 1 } };
    return get_app_languages().filter((lang) => !!db_languages[lang]);
}
