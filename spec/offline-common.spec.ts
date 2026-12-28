import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DBLangCode } from '../src/lang-types';
import { persistentStorage } from '../src/persistent-storage.es5';
import type { Song } from '../src/song';

let sendErrorReport: ReturnType<typeof vi.fn>;
let refreshSongLanguages: ReturnType<typeof vi.fn>;
let loadSongLanguages: ReturnType<typeof vi.fn>;
let getChosenLangs: ReturnType<typeof vi.fn>;
let onlineGetSong: ReturnType<typeof vi.fn>;
let onlineInstances: any[];
let dbEvents: typeof import('../src/db');

async function loadModules() {
    vi.resetModules();
    vi.clearAllMocks();

    getChosenLangs = vi.fn(() => ['en'] as DBLangCode[]);
    refreshSongLanguages = vi.fn(async () => ({}));
    loadSongLanguages = vi.fn(() => ({
        en: { size: 100, count: 10 },
        tr: { size: 50, count: 5 },
    }));
    sendErrorReport = vi.fn();
    onlineGetSong = vi.fn();

    class MockOnlineDB {
        constructor(public favourite: unknown) {
            onlineInstances.push(this);
        }
        get_song = onlineGetSong;
    }
    onlineInstances = [];

    vi.doMock('../src/db/online', () => ({ OnlineDB: MockOnlineDB }));
    vi.doMock('../src/error-catcher', () => ({ send_error_report: sendErrorReport }));
    vi.doMock('../src/song-languages', () => ({
        refresh_song_languages: refreshSongLanguages,
        load_song_languages: loadSongLanguages,
    }));
    vi.doMock('../src/db/common', () => ({
        CommonDB: class {
            _query_validity = 0;
            _type = 'offline';
            FAVOURITE_DB: unknown;
            constructor(favourite: unknown) {
                this.FAVOURITE_DB = favourite;
            }
            type() {
                return this._type;
            }
            full_type() {
                return this._type;
            }
            _invalidate_queries() {
                this._query_validity++;
            }
        },
        get_db_chosen_langs: getChosenLangs,
    }));
    vi.doMock('../src/globals', () => ({ DB_PATH: 'db' }));

    dbEvents = await import('../src/db');
    const mod = await import('../src/db/offline-common');
    return mod;
}

function createDB(mod: typeof import('../src/db/offline-common'), favourite: any = { marker: 'fav' }) {
    class ConcreteDB extends (mod.OfflineDBCommon as any) {
        loadedLangs: DBLangCode[] = [];

        constructor() {
            super(favourite);
            this._last_update_key = 'fake-update';
            this.DB_VERSION = 50;
            this._type = 'offline';
            this._offline_type = 'fake';
        }
        list_loaded_langs = vi.fn(async () => this.loadedLangs);
        _populate_dbmeta = vi.fn(async (data: any) => this._populate_dbmetaImpl?.(data));
        _populate_lang = vi.fn(async (data: any, lang: string, compressed: boolean, cb?: any) => this._populate_langImpl?.(data, lang, compressed, cb));
        add_song = vi.fn(async (song: Song) => this._add_songImpl?.(song));
        _search_meta = vi.fn(async () => ({ albums: [], sources: [] }));
        _get_songs = vi.fn(async () => []);
        get_song_sources = vi.fn(async () => []);
        get_song = vi.fn(async (id: number) => ({ id, title: `Song ${id}` }) as Song);
        _run_search = vi.fn(async () => ({ data: [] }));
        _get_total = vi.fn(async () => 0);
        _prepare_query = vi.fn(() => ({}));
        _initialize_db = vi.fn(async () => {});
    }
    return new ConcreteDB() as any;
}

class FakeReadableStream {
    source: any;
    controller: any;
    static last: FakeReadableStream | undefined;
    constructor(source: any) {
        this.source = source;
        this.controller = { enqueue: vi.fn(), close: vi.fn(), error: vi.fn() };
        FakeReadableStream.last = this;
        source.start(this.controller);
    }
}

class FakeResponse {
    static jsonData: any;
    body: any;
    headers: any;
    status: number;
    constructor(body: any, opts: any = {}) {
        this.body = body;
        this.headers = opts.headers;
        this.status = opts.status;
    }
    json() {
        return Promise.resolve(FakeResponse.jsonData);
    }
}

function makeStreamResponse(data: any, chunks: Uint8Array[], contentLength = '100') {
    let idx = 0;
    return {
        status: 200,
        headers: { get: (name: string) => (name === 'content-length' ? contentLength : null) },
        body: {
            getReader: () => ({
                read: () => {
                    FakeResponse.jsonData = data;
                    if (idx < chunks.length) return Promise.resolve({ done: false, value: chunks[idx++] });
                    return Promise.resolve({ done: true, value: undefined });
                },
            }),
        },
        json: () => Promise.resolve(data),
    };
}

describe('OfflineDBCommon', () => {
    beforeEach(() => {
        persistentStorage.clear();
        vi.clearAllMocks();
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
        persistentStorage.clear();
    });

    describe('basic helpers', () => {
        it('sets up the online fallback and reports type/version', async () => {
            const mod = await loadModules();
            const db = createDB(mod);
            expect(db.online_db).toBeInstanceOf(Object);
            expect(onlineInstances).toHaveLength(1);
            expect(db.type()).toBe('offline');
            expect(db.full_type()).toBe('offline-fake');

            persistentStorage.set('fake-update', '2026-01-01');
            expect(db.get_version_string()).toContain('offline (fake) db version: 50');
            expect(db.get_version_string()).toContain('DB Last updated: 2026-01-01');
        });

        it('emits db load failure event', async () => {
            const mod = await loadModules();
            const db = createDB(mod);
            const spy = vi.fn();
            dbEvents.on_dbload_failed.subscribe(spy);

            await db.on_dbload_fail();
            expect(spy).toHaveBeenCalledTimes(1);
        });
    });

    describe('get_next_db_update_ts', () => {
        it('returns the earliest weekly update time across chosen languages and dbmeta', async () => {
            const mod = await loadModules();
            getChosenLangs.mockReturnValue(['en', 'tr']);
            const db = createDB(mod);
            const now = 1_000_000;
            persistentStorage.setObj('fake-update', {
                en: now + 5000,
                tr: now + 1000,
                dbmeta: now + 3000,
            });

            expect(db.get_next_db_update_ts()).toBe(now + 1000 + db.MAX_DB_AGE);
        });

        it('returns a due time in the past when a language has never been updated', async () => {
            const mod = await loadModules();
            getChosenLangs.mockReturnValue(['en', 'tr']);
            const db = createDB(mod);
            const now = 1_000_000;
            persistentStorage.setObj('fake-update', {
                en: now,
                dbmeta: now,
            });

            expect(db.get_next_db_update_ts()).toBe(db.MAX_DB_AGE);
        });
    });

    describe('_populate_db', () => {
        it('rejects if no languages are selected', async () => {
            const mod = await loadModules();
            getChosenLangs.mockReturnValue([]);
            const db = createDB(mod);

            await expect(db._populate_db(false)).rejects.toBe('No languages to load selected');
        });

        it('adds new languages, removes old languages and invalidates queries', async () => {
            const mod = await loadModules();
            const db = createDB(mod);
            db.loadedLangs = ['fr', 'tr'];
            getChosenLangs.mockReturnValue(['en', 'tr']);
            const updateSpy = vi.fn();
            dbEvents.on_db_languages_update.subscribe(updateSpy);
            const progress = vi.fn();
            // Override the concrete helper methods
            db.add_languages = vi.fn(async () => {});
            db.remove_languages = vi.fn(async () => {});

            await db._populate_db(true, progress);

            expect(db.add_languages).toHaveBeenCalledWith(['en'], true, progress);
            expect(db.remove_languages).toHaveBeenCalledWith(['fr']);
            expect(db._query_validity).toBe(1);
            expect(updateSpy).toHaveBeenCalledTimes(1);
        });

        it('does not call add/remove or invalidate when the language set is unchanged', async () => {
            const mod = await loadModules();
            const db = createDB(mod);
            db.loadedLangs = ['en'];
            getChosenLangs.mockReturnValue(['en']);
            db.add_languages = vi.fn(async () => {});
            db.remove_languages = vi.fn(async () => {});
            const updateSpy = vi.fn();
            dbEvents.on_db_languages_update.subscribe(updateSpy);

            await db._populate_db(false);

            expect(db.add_languages).not.toHaveBeenCalled();
            expect(db.remove_languages).not.toHaveBeenCalled();
            expect(db._query_validity).toBe(1);
            expect(updateSpy).toHaveBeenCalledTimes(1);
        });
    });

    describe('remove_languages', () => {
        it('clears each language and updates the last update timestamps', async () => {
            const mod = await loadModules();
            const db = createDB(mod);
            persistentStorage.setObj('fake-update', { en: 123, tr: 456 });
            const populateSpy = vi.spyOn(db, '_populate').mockResolvedValue(undefined);

            await db.remove_languages(['en', 'tr']);

            expect(populateSpy).toHaveBeenCalledTimes(2);
            expect(populateSpy).toHaveBeenNthCalledWith(1, { data: [] }, 'en', false, undefined);
            expect(populateSpy).toHaveBeenNthCalledWith(2, { data: [] }, 'tr', false, undefined);
            expect(persistentStorage.getObj('fake-update')).toEqual({});
        });
    });

    describe('add_languages', () => {
        it('downloads and imports each language and records update timestamps', async () => {
            const mod = await loadModules();
            const db = createDB(mod);
            const dataEn = { data: [{ id: 1 }] };
            const dataTr = { data: [{ id: 2 }] };
            FakeResponse.jsonData = dataEn;
            const fetchMock = vi.fn(async (url: string) => {
                const data = url.endsWith('db.tr.json') ? dataTr : dataEn;
                return makeStreamResponse(data, [new Uint8Array([1, 2, 3]), new Uint8Array([4, 5])], '100');
            });
            vi.stubGlobal('fetch', fetchMock);
            vi.stubGlobal('Response', FakeResponse);
            vi.stubGlobal('ReadableStream', FakeReadableStream);
            const impl = vi.fn(async (data: any, lang: string, _compressed: boolean, cb?: any) => {
                if (lang === 'en') cb?.(100, 200);
                if (lang === 'en') cb?.(200, 200);
            });
            db._populate_langImpl = impl;
            const progress = vi.fn();

            await db.add_languages(['tr', 'en'], true, progress);

            expect(refreshSongLanguages).toHaveBeenCalledTimes(1);
            expect(fetchMock).toHaveBeenCalledTimes(2);
            expect(fetchMock.mock.calls.map(([u]) => u)).toEqual(['db.tr.json', 'db.en.json']);
            expect(fetchMock).toHaveBeenCalledWith('db.en.json', { cache: 'no-store' });
            expect(impl).toHaveBeenCalledTimes(2);
            expect(progress).toHaveBeenCalled();
            const lastUpdate = persistentStorage.getObj('fake-update') as any;
            expect(lastUpdate.en).toBeDefined();
            expect(lastUpdate.tr).toBeDefined();
            expect(db._populate_langImpl).toBe(impl);
        });

        it('handles responses without a body and zero expected progress', async () => {
            const mod = await loadModules();
            const db = createDB(mod);
            loadSongLanguages.mockReturnValue({ en: {} });
            const response = { status: 200, headers: { get: () => null }, body: null, json: () => Promise.resolve({ data: [] }) };
            vi.stubGlobal(
                'fetch',
                vi.fn(async () => response),
            );
            let receivedData: any;
            db._populate_langImpl = vi.fn(async (data: any) => {
                receivedData = data;
            });
            const progress = vi.fn();

            await db.add_languages(['en'], true, progress);

            expect(receivedData).toEqual({ data: [] });
            expect(progress).not.toHaveBeenCalled();
        });

        it('skips optional language pack failures but fails if too many fail', async () => {
            const mod = await loadModules();
            const db = createDB(mod);
            const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
            vi.spyOn(console, 'log').mockImplementation(() => {});
            loadSongLanguages.mockReturnValue({
                en: { size: 10, count: 4 },
                tr: { size: 10, count: 3 },
                fr: { size: 10, count: 2 },
                de: { size: 10, count: 1 },
            });
            vi.stubGlobal(
                'fetch',
                vi.fn(async () => ({
                    status: 200,
                    headers: { get: () => null },
                    body: null,
                    json: () => Promise.resolve({ data: [] }),
                })),
            );
            db._populate_langImpl = vi.fn(async (_data: any, lang: string) => {
                if (lang === 'en') throw new Error('import failed');
            });

            await db.add_languages(['en', 'tr', 'fr', 'de'], true);
            expect(errorSpy).toHaveBeenCalled();
            const lastUpdate = persistentStorage.getObj('fake-update', {}) as any;
            expect(lastUpdate.en).toBeUndefined();
            expect(lastUpdate.tr).toBeDefined();

            db._populate_langImpl = vi.fn(async () => {
                throw new Error('import failed');
            });
            await expect(db.add_languages(['en', 'tr'], true)).rejects.toBe('Too many langpacks failed to download');
        });

        it('skips individual fetch failures under the failure tolerance', async () => {
            const mod = await loadModules();
            const db = createDB(mod);
            vi.spyOn(console, 'error').mockImplementation(() => {});
            vi.spyOn(console, 'log').mockImplementation(() => {});
            loadSongLanguages.mockReturnValue({
                en: { size: 10, count: 3 },
                tr: { size: 10, count: 2 },
                fr: { size: 10, count: 1 },
                de: { size: 10, count: 1 },
            });
            vi.stubGlobal(
                'fetch',
                vi.fn(async (url: string) => {
                    if (url.endsWith('en.json')) throw new Error('network down');
                    return { ok: true, status: 200, headers: { get: () => null }, body: null, json: () => Promise.resolve({ data: [] }) };
                }),
            );

            await db.add_languages(['en', 'tr', 'fr', 'de'], true);
            const lastUpdate = persistentStorage.getObj('fake-update', {}) as any;
            expect(lastUpdate.en).toBeUndefined();
            expect(lastUpdate.tr).toBeDefined();
            expect(lastUpdate.fr).toBeDefined();
            expect(lastUpdate.de).toBeDefined();
        });

        it('skips malformed language pack JSON without deleting existing data', async () => {
            const mod = await loadModules();
            const db = createDB(mod);
            vi.spyOn(console, 'log').mockImplementation(() => {});
            loadSongLanguages.mockReturnValue({
                en: { size: 10, count: 4 },
                tr: { size: 10, count: 3 },
                fr: { size: 10, count: 2 },
                de: { size: 10, count: 1 },
            });
            const impl = vi.fn(async (_data: unknown, _lang?: string) => {});
            db._populate_langImpl = impl;
            vi.stubGlobal(
                'fetch',
                vi.fn(async (url: string) => {
                    if (url.endsWith('en.json')) {
                        return {
                            ok: true,
                            status: 200,
                            headers: { get: () => null },
                            body: null,
                            json: () => Promise.resolve({ error: 'bad proxy response' }),
                        };
                    }
                    return { ok: true, status: 200, headers: { get: () => null }, body: null, json: () => Promise.resolve({ data: [] }) };
                }),
            );

            await db.add_languages(['en', 'tr', 'fr', 'de'], true);

            expect(impl.mock.calls.map((call) => call[1]).sort()).toEqual(['de', 'fr', 'tr']);
            const lastUpdate = persistentStorage.getObj('fake-update', {}) as any;
            expect(lastUpdate.en).toBeUndefined();
            expect(lastUpdate.tr).toBeDefined();
            expect(lastUpdate.fr).toBeDefined();
            expect(lastUpdate.de).toBeDefined();
        });

        it('skips malformed dbmeta responses without recording them as updated', async () => {
            const mod = await loadModules();
            const db = createDB(mod);
            vi.spyOn(console, 'log').mockImplementation(() => {});
            loadSongLanguages.mockReturnValue({
                en: { size: 10, count: 4 },
                tr: { size: 10, count: 3 },
                fr: { size: 10, count: 2 },
                dbmeta: { size: 10, count: 1 },
            });
            const dbmetaImpl = vi.fn(async () => {});
            db._populate_dbmetaImpl = dbmetaImpl;
            db._populate_langImpl = vi.fn(async () => {});
            vi.stubGlobal(
                'fetch',
                vi.fn(async (url: string) => {
                    if (url.endsWith('db.dbmeta.json')) {
                        return {
                            ok: true,
                            status: 200,
                            headers: { get: () => null },
                            body: null,
                            json: () => Promise.resolve({ error: 'bad proxy response' }),
                        };
                    }
                    return { ok: true, status: 200, headers: { get: () => null }, body: null, json: () => Promise.resolve({ data: [] }) };
                }),
            );

            await db.add_languages(['dbmeta', 'en', 'tr', 'fr'], true);

            expect(dbmetaImpl).not.toHaveBeenCalled();
            const lastUpdate = persistentStorage.getObj('fake-update') as any;
            expect(lastUpdate.dbmeta).toBeUndefined();
            expect(lastUpdate.en).toBeDefined();
        });

        it('skips HTTP-error language pack responses without populating them', async () => {
            const mod = await loadModules();
            const db = createDB(mod);
            vi.spyOn(console, 'log').mockImplementation(() => {});
            loadSongLanguages.mockReturnValue({
                en: { size: 10, count: 4 },
                tr: { size: 10, count: 3 },
                fr: { size: 10, count: 2 },
                de: { size: 10, count: 1 },
            });
            const impl = vi.fn(async (_data: unknown, _lang?: string) => {});
            db._populate_langImpl = impl;
            vi.stubGlobal(
                'fetch',
                vi.fn(async (url: string) => {
                    if (url.endsWith('tr.json')) {
                        return { ok: false, status: 500, headers: { get: () => null }, body: null, json: () => Promise.resolve({ data: [] }) };
                    }
                    return { ok: true, status: 200, headers: { get: () => null }, body: null, json: () => Promise.resolve({ data: [] }) };
                }),
            );

            await db.add_languages(['en', 'tr', 'fr', 'de'], true);

            expect(impl.mock.calls.map((call) => call[1]).sort()).toEqual(['de', 'en', 'fr']);
            const lastUpdate = persistentStorage.getObj('fake-update', {}) as any;
            expect(lastUpdate.tr).toBeUndefined();
            expect(lastUpdate.en).toBeDefined();
            expect(lastUpdate.fr).toBeDefined();
            expect(lastUpdate.de).toBeDefined();
        });

        it('fails when too many language pack fetches fail', async () => {
            const mod = await loadModules();
            const db = createDB(mod);
            vi.spyOn(console, 'log').mockImplementation(() => {});
            vi.stubGlobal(
                'fetch',
                vi.fn(async () => Promise.reject(new Error('network down'))),
            );

            await expect(db.add_languages(['en'], true)).rejects.toBe('Too many langpacks failed to download');
        });

        it('downloads multiple languages in parallel for foreground imports', async () => {
            const mod = await loadModules();
            const db = createDB(mod);
            let inFlight = 0;
            let maxInFlight = 0;
            let resolvers: Array<() => void> = [];
            vi.stubGlobal(
                'fetch',
                vi.fn(async (_url: string) => {
                    inFlight++;
                    maxInFlight = Math.max(maxInFlight, inFlight);
                    await new Promise<void>((resolve) => {
                        resolvers.push(() => {
                            inFlight--;
                            resolve();
                        });
                    });
                    return { status: 200, headers: { get: () => null }, body: null, json: () => Promise.resolve({ data: [] }) };
                }),
            );
            const promise = db.add_languages(['en', 'tr'], false);
            await Promise.resolve();
            await Promise.resolve();
            // Resolve whichever requests are pending
            while (resolvers.length) {
                const pending = resolvers;
                resolvers = [];
                pending.forEach((r) => r());
                await Promise.resolve();
                await Promise.resolve();
            }
            await promise;
            expect(maxInFlight).toBe(2);
        });
    });

    describe('_populate', () => {
        it('reports and rethrows dbmeta errors', async () => {
            const mod = await loadModules();
            const db = createDB(mod);
            const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
            db._populate_dbmetaImpl = vi.fn(async () => {
                throw new Error('dbmeta broke');
            });

            await expect(db._populate({ data: [] }, 'dbmeta', false)).rejects.toThrow('dbmeta broke');
            expect(sendErrorReport).toHaveBeenCalledWith('populate-db', expect.any(Error), { msg: 'dbmeta broke', lang: 'dbmeta' });
            expect(errorSpy).toHaveBeenCalled();
        });

        it('passes through language population and converts string errors', async () => {
            const mod = await loadModules();
            const db = createDB(mod);
            const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
            db._populate_langImpl = vi.fn(async () => {
                throw 'string failure';
            });

            await expect(db._populate({ data: [] }, 'en', true)).rejects.toBe('string failure');
            expect(sendErrorReport).toHaveBeenCalledWith('populate-db', 'string failure', { msg: 'string failure', lang: 'en' });
            expect(errorSpy).toHaveBeenCalled();
        });

        it('delegates successfully without reporting errors', async () => {
            const mod = await loadModules();
            const db = createDB(mod);
            const cb = vi.fn();
            await db._populate({ data: [] }, 'dbmeta', false);
            await db._populate({ data: [] }, 'en', true, cb);
            expect(db._populate_dbmeta).toHaveBeenCalledWith({ data: [] });
            expect(db._populate_lang).toHaveBeenCalledWith({ data: [] }, 'en', true, cb);
            expect(sendErrorReport).not.toHaveBeenCalled();
        });
    });

    describe('refresh_languages', () => {
        it('only refreshes stale languages and dbmeta unless forced', async () => {
            const mod = await loadModules();
            getChosenLangs.mockReturnValue(['en', 'tr']);
            const db = createDB(mod);
            const now = Date.now();
            persistentStorage.setObj('fake-update', {
                en: now,
                tr: now - db.MAX_DB_AGE - 1000,
                dbmeta: now - db.MAX_DB_AGE - 1000,
            });
            const addSpy = vi.fn(async () => {});
            db.add_languages = addSpy;
            const updateSpy = vi.fn();
            dbEvents.on_db_languages_update.subscribe(updateSpy);

            await db.refresh_languages(false, false, vi.fn());

            expect(addSpy).toHaveBeenCalledWith(['tr', 'dbmeta'], false, expect.any(Function));
            expect(db._query_validity).toBe(1);
            expect(updateSpy).toHaveBeenCalledTimes(1);
        });

        it('does nothing when nothing is stale', async () => {
            const mod = await loadModules();
            getChosenLangs.mockReturnValue(['en']);
            const db = createDB(mod);
            const now = Date.now();
            persistentStorage.setObj('fake-update', { en: now, dbmeta: now });
            const addSpy = vi.fn(async () => {});
            db.add_languages = addSpy;

            await db.refresh_languages(false, false);

            expect(addSpy).not.toHaveBeenCalled();
            expect(db._query_validity).toBe(0);
        });

        it('refreshes all languages when forced', async () => {
            const mod = await loadModules();
            getChosenLangs.mockReturnValue(['en', 'tr']);
            const db = createDB(mod);
            const now = Date.now();
            persistentStorage.setObj('fake-update', { en: now, tr: now, dbmeta: now });
            const addSpy = vi.fn(async () => {});
            db.add_languages = addSpy;
            const progress = vi.fn();

            await db.refresh_languages(true, true, progress);

            expect(addSpy).toHaveBeenCalledWith(['en', 'tr', 'dbmeta'], true, progress);
        });
    });

    describe('refresh_song_from_db', () => {
        it('requires an id', async () => {
            const mod = await loadModules();
            const db = createDB(mod);
            await expect(db.refresh_song_from_db(0)).rejects.toBe('No id specified');
        });

        it('throws when the online database cannot find the song', async () => {
            const mod = await loadModules();
            onlineGetSong.mockResolvedValue(null);
            const db = createDB(mod);
            await expect(db.refresh_song_from_db(5)).rejects.toBe('Failed to get song');
        });

        it('fetches, caches and returns the refreshed song', async () => {
            const mod = await loadModules();
            const fetched = { id: 5, title: 'Fetched' };
            onlineGetSong.mockResolvedValue(fetched);
            const db = createDB(mod);
            db._add_songImpl = vi.fn(async () => {});
            db.get_song = vi.fn(async (id: number) => ({ id, title: 'Cached' }) as Song);

            const result = await db.refresh_song_from_db(5);

            expect(onlineGetSong).toHaveBeenCalledWith(5, false, true);
            expect(db.add_song).toHaveBeenCalledWith(fetched);
            expect(db.get_song).toHaveBeenCalledWith(5);
            expect(result).toEqual({ id: 5, title: 'Cached' });
        });

        it('converts failures to null when refreshing many songs', async () => {
            const mod = await loadModules();
            const db = createDB(mod);
            const getSongSpy = vi.spyOn(db, 'refresh_song_from_db').mockImplementation((async (id: number) => {
                if (id === 2) throw new Error('fail');
                return { id, title: `Song ${id}` } as Song;
            }) as any);

            const results = await db.refresh_songs_from_db([1, 2, 3]);

            expect(getSongSpy).toHaveBeenCalledTimes(3);
            expect(results).toEqual([{ id: 1, title: 'Song 1' }, null, { id: 3, title: 'Song 3' }]);
        });
    });

    describe('progress tracking', () => {
        it('forwards body reader errors to the wrapped stream', async () => {
            const mod = await loadModules();
            const db = createDB(mod);
            db._populate_langImpl = vi.fn(async () => {});
            vi.stubGlobal('Response', FakeResponse);
            vi.stubGlobal('ReadableStream', FakeReadableStream);
            vi.stubGlobal(
                'fetch',
                vi.fn(async () => ({
                    status: 200,
                    headers: { get: () => null },
                    body: { getReader: () => ({ read: () => Promise.reject(new Error('connection reset')) }) },
                    json: () => Promise.resolve({ data: [] }),
                })),
            );

            await db.add_languages(['en'], true);
            await Promise.resolve();
            await Promise.resolve();
            expect(FakeReadableStream.last!.controller.error).toHaveBeenCalledWith(expect.objectContaining({ message: 'connection reset' }));
        });

        it('streams responses with content-length and reports bytes read', async () => {
            const mod = await loadModules();
            const db = createDB(mod);
            const data = { data: [] };
            const chunks = [new Uint8Array([1, 2, 3]), new Uint8Array([4, 5])];
            const fetchMock = vi.fn(async () => makeStreamResponse(data, chunks, '10'));
            vi.stubGlobal('fetch', fetchMock);
            vi.stubGlobal('Response', FakeResponse);
            vi.stubGlobal('ReadableStream', FakeReadableStream);
            db._populate_langImpl = vi.fn(async () => {});
            const progress = vi.fn();

            await db.add_languages(['en'], true, progress);
            for (let i = 0; i < 10; i++) await Promise.resolve();

            expect(progress).toHaveBeenCalled();
            expect(progress.mock.calls.some(([p]) => p > 0 && p <= 1)).toBe(true);
        });
    });
});
