import { bundled_langpack } from './bundled-langpack';
import { BUILD_TYPE, DB_SMETA_PATH } from './globals';
import { DEFAULT_LOCALE } from './i18n/locales';
import { i18n } from './i18n/runtime';
import { persistentStorage } from './persistent-storage.es5';
import { fetch_json } from './util';

// TODO: Merge common code with song-languages

export interface MetaDbTagMapping {
    id: number;
    tag_group: string;
    tag_code: string;
    count?: number;
    quality_mp3_count?: number;
}
export type MetaDb = {
    tag_mappings: Record<string, MetaDbTagMapping>;
    tag_groups: Record<string, Record<string, string | undefined>>;
    tags: Record<string, Record<string, string | undefined> | undefined>;
};
type LocalizedMetaDb = Pick<MetaDb, 'tag_groups' | 'tags'>;

const LEGACY_UPDATE_KEY = 'meta-db-update';
const storage_key = (locale: string) => `meta-db-v2-${locale}`;
const update_key = (locale: string) => `meta-db-update-v2-${locale}`;

// Timestamp and promise of the last request to load the meta db, per UI locale
const _meta_last_loads = new Map<string, number>();
const _meta_promises = new Map<string, Promise<MetaDb>>();

function current_locale() {
    return i18n.locale || DEFAULT_LOCALE;
}

function localized_from_bundled(section: Record<string, string>, locale: string): Record<string, Record<string, string | undefined>> {
    return Object.fromEntries(Object.entries(section || {}).map(([key, value]) => [key, { [locale]: value }]));
}

function merge_meta(locale: string, tag_mappings: Record<string, MetaDbTagMapping>, localized: LocalizedMetaDb): MetaDb {
    const bundled = bundled_langpack(locale);
    return {
        tag_mappings: tag_mappings || {},
        tag_groups: {
            ...localized_from_bundled(bundled.tag_groups, locale),
            ...(localized?.tag_groups || {}),
        },
        tags: {
            ...localized_from_bundled(bundled.tags, locale),
            ...(localized?.tags || {}),
        },
    };
}

function embedded_meta(locale: string): MetaDb | null {
    if (BUILD_TYPE != 'www' || typeof document === 'undefined') return null;
    const elem = document.getElementById('json-metadb');
    if (!elem) return null;
    const embedded_locale = elem.getAttribute('data-locale');
    if (embedded_locale && embedded_locale !== locale) return null;
    try {
        return JSON.parse(elem.innerHTML) as MetaDb;
    } catch {
        return null;
    }
}

/* Return contents of the meta db from the server (tags, albums etc).
 *
 * As we may not have an internet connection, try updating in the
 * background until we get a successful hit. This means that the first
 * request(s) via get_meta_db() will get an old version but after that
 * hopefully new versions
 */
export async function refresh_meta_db(_with_spinner = false): Promise<MetaDb> {
    const locale = current_locale();

    // Don't continually hit the server, only at most every hour even when forced refresh happens
    const last_load = _meta_last_loads.get(locale);
    if (last_load && Date.now() - last_load < 3600 * 1000 && _meta_promises.has(locale)) return _meta_promises.get(locale)!;

    let loading_meta_promise: Promise<MetaDb>;
    const embedded = embedded_meta(locale);
    if (embedded) {
        loading_meta_promise = Promise.resolve(embedded);
    } else {
        loading_meta_promise = Promise.all([
            fetch_json<Record<string, MetaDbTagMapping>>(`${DB_SMETA_PATH}/tag_mappings.json`, { cache: 'no-store' }),
            fetch_json<LocalizedMetaDb>(`${DB_SMETA_PATH}/${locale}.json`, { cache: 'no-store' }),
        ]).then(([tag_mappings, localized]) => merge_meta(locale, tag_mappings || {}, localized || {}));
    }

    const promise = loading_meta_promise.then((meta: MetaDb) => {
        const now = Date.now();
        _meta_last_loads.set(locale, now);
        persistentStorage.setObj(update_key(locale), now);
        persistentStorage.setObj(LEGACY_UPDATE_KEY, now);
        persistentStorage.setObj(storage_key(locale), meta);
        _meta_promises.set(locale, Promise.resolve(meta));
        return meta;
    });
    if (!_meta_promises.has(locale)) _meta_promises.set(locale, promise);
    promise.catch(() => {
        if (_meta_promises.get(locale) === promise) _meta_promises.delete(locale);
    });
    return promise;
}

/* Just try to load the meta db from the current cache when requested. If we
 * want to refresh the meta database etc then we call refresh_meta_db() above.
 *
 * However if we're on OnlineDB we need to refresh the meta db periodically
 * otherwise it will never get updated.
 *
 */
export const get_meta_db_update_ts = () => persistentStorage.getObj(LEGACY_UPDATE_KEY, 0);
export function get_meta_db(): Promise<MetaDb> {
    const locale = current_locale();
    if (_meta_promises.has(locale))
        // Any time after startup
        return _meta_promises.get(locale)!;

    // Load whatever used to be in the database anyway as we may not have an internet connection
    const meta_obj = persistentStorage.getObj<MetaDb>(storage_key(locale));
    if (meta_obj) {
        const resolved = Promise.resolve(meta_obj);
        _meta_promises.set(locale, resolved);
    }

    const update_ts = persistentStorage.getObj<number>(update_key(locale), 0);
    if (!_meta_promises.has(locale) || Date.now() - update_ts > 7 * 24 * 60 * 60 * 1000) {
        const refresh_promise = refresh_meta_db();
        // If we had a previous version return this for speed while perhaps
        // doing the background update above. If not then return the waiting
        // one.
        if (!_meta_promises.has(locale)) {
            _meta_promises.set(locale, refresh_promise);
            return refresh_promise;
        }
        refresh_promise.catch(() => {});
    }

    return _meta_promises.get(locale)!;
}
