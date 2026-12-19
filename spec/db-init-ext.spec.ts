import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let buildType: string;
let debug: boolean;
let supportsBrowserSqlite: boolean;
let cordova: boolean;
let isBotValue: boolean;
let detectBotValue: boolean;
let settingDb: string | undefined;
let chosenLangs: string[];
let loadedLangs: string[];
let initializeError: Error | undefined;
let wasmError: Error | undefined;
let timeoutRejects: boolean;
let timeoutMock: ReturnType<typeof vi.fn>;
let tryLoadMock: ReturnType<typeof vi.fn>;
let saveLangsMock: ReturnType<typeof vi.fn>;
let storageMock: Record<string, ReturnType<typeof vi.fn>>;
let createdInstances: any[];
let openDatabaseMock: ReturnType<typeof vi.fn>;

class MockOfflineBase {
    kind = 'offline-base';
    db_load_errs = '';
    populatedCalls: Array<{ in_background: boolean; progress_tracker?: (progress: number) => void }> = [];
    db_populated: Promise<void> = Promise.resolve();
    killCalls = 0;
    initCalls = 0;

    constructor(public favourite: unknown) {
        createdInstances.push(this);
    }
    type() {
        return 'offline';
    }
    full_type() {
        return `offline-${this.kind}`;
    }
    async initialize_db() {
        this.initCalls++;
        if (initializeError) throw initializeError;
    }
    async populate_db(in_background: boolean, progress_tracker?: (progress: number) => void) {
        this.populatedCalls.push({ in_background, progress_tracker });
    }
    async kill_db() {
        this.killCalls++;
    }
    async list_loaded_langs() {
        return loadedLangs;
    }
}

class MockOnlineDB {
    kind = 'online';
    db_load_errs = '';
    populatedCalls: Array<{ in_background: boolean; progress_tracker?: (progress: number) => void }> = [];
    db_populated: Promise<void> = Promise.resolve();
    killCalls = 0;

    constructor(public favourite: unknown) {
        createdInstances.push(this);
    }
    type() {
        return 'online';
    }
    async initialize_db() {
        if (initializeError) throw initializeError;
    }
    async populate_db(in_background: boolean, progress_tracker?: (progress: number) => void) {
        this.populatedCalls.push({ in_background, progress_tracker });
    }
    async kill_db() {
        this.killCalls++;
    }
}

async function loadModules() {
    vi.resetModules();
    vi.clearAllMocks();
    createdInstances = [];
    timeoutMock = vi.fn((promise: Promise<unknown>) => (timeoutRejects ? Promise.reject(new Error('timeout')) : promise));
    tryLoadMock = vi.fn(async () => {
        if (wasmError) throw wasmError;
        return { wasmHandle: true };
    });
    saveLangsMock = vi.fn();
    storageMock = {
        get: vi.fn((key: string) => (key === 'saved-setting-db' ? settingDb : undefined)),
        set: vi.fn(),
        clear: vi.fn(),
        getObj: vi.fn((_key: string, def: unknown) => def),
        setObj: vi.fn(),
    };
    openDatabaseMock = vi.fn(() => ({ openDbHandle: true }));

    class MockOfflineWebSQLDB extends MockOfflineBase {
        kind = 'websql';
        constructor(
            favourite: unknown,
            public db: unknown,
        ) {
            super(favourite);
        }
    }
    class MockOfflineWASMDB extends MockOfflineBase {
        kind = 'wa-sqlite';
        constructor(
            favourite: unknown,
            public db: unknown,
        ) {
            super(favourite);
        }
    }

    vi.doMock('../src/db/online', () => ({ OnlineDB: MockOnlineDB }));
    vi.doMock('../src/db/offline-common', () => ({ OfflineDBCommon: MockOfflineBase }));
    vi.doMock('../src/db/offline-sqlite-websql', () => ({ OfflineWebSQLDB: MockOfflineWebSQLDB }));
    vi.doMock('../src/db/offline-support', () => ({
        get supports_browser_sqlite() {
            return supportsBrowserSqlite;
        },
        disable_browser_sqlite: vi.fn(),
    }));
    vi.doMock('../src/db/offline-sqlite-wasm', () => ({
        supports_browser_sqlite: supportsBrowserSqlite,
        try_load_sqlite_wasm: tryLoadMock,
        OfflineWASMDB: MockOfflineWASMDB,
    }));
    vi.doMock('../src/db/common', () => ({
        get_db_chosen_langs: vi.fn(() => chosenLangs),
        save_db_chosen_langs: saveLangsMock,
    }));
    vi.doMock('../src/favourite-db', () => ({ FAVOURITE_DB: { marker: 'fav' } }));
    vi.doMock('../src/globals', () => ({ BUILD_TYPE: buildType, DEBUG: debug }));
    vi.doMock('../src/splash-util.es5', () => ({
        is_bot: vi.fn(() => isBotValue),
        detect_bot: vi.fn(async () => detectBotValue),
    }));
    vi.doMock('../src/util', async (importOriginal) => {
        const actual = await importOriginal<typeof import('../src/util')>();
        return {
            ...actual,
            is_cordova: vi.fn(() => cordova),
            timeout: timeoutMock,
        };
    });
    vi.doMock('../src/persistent-storage.es5', () => ({ persistentStorage: storageMock }));

    if (cordova) {
        Object.defineProperty(window, 'sqlitePlugin', {
            configurable: true,
            value: { openDatabase: openDatabaseMock },
        });
    } else {
        delete (window as any).sqlitePlugin;
    }

    const dbMod = await import('../src/db');
    const initMod = await import('../src/db-init');
    return { dbMod, initMod };
}

async function flush() {
    for (let i = 0; i < 8; i++) await Promise.resolve();
}

describe('db-init extended', () => {
    beforeEach(() => {
        vi.resetModules();
        vi.clearAllMocks();
        buildType = 'www';
        debug = false;
        supportsBrowserSqlite = false;
        cordova = false;
        isBotValue = false;
        detectBotValue = false;
        settingDb = undefined;
        chosenLangs = [];
        loadedLangs = [];
        initializeError = undefined;
        wasmError = undefined;
        timeoutRejects = false;
    });

    afterEach(() => {
        vi.restoreAllMocks();
        delete (window as any).sqlitePlugin;
        delete (window as any).DB_API;
        delete (window as any).kill_db;
        delete (window as any).switch_db_api;
    });

    describe('database selection', () => {
        it('uses the online database by default and saves nothing when not switching', async () => {
            const { dbMod, initMod } = await loadModules();
            expect(initMod.may_support_offline()).toBe(false);

            const db = await initMod.switch_db_api();
            expect(db).toBeInstanceOf(MockOnlineDB);
            expect(await dbMod.DB).toBe(db);
            expect(createdInstances).toHaveLength(1);
            expect(storageMock.set).not.toHaveBeenCalled();
            expect(storageMock.get).toHaveBeenCalledWith('saved-setting-db');
        });

        it('forces the online database for bots', async () => {
            isBotValue = true;
            supportsBrowserSqlite = true;
            const { initMod } = await loadModules();
            const db = await initMod.switch_db_api();
            expect(db).toBeInstanceOf(MockOnlineDB);
            expect(tryLoadMock).not.toHaveBeenCalled();
        });

        it('forces the online database when async bot detection reports a bot', async () => {
            detectBotValue = true;
            supportsBrowserSqlite = true;
            const { initMod } = await loadModules();
            const db = await initMod.switch_db_api();
            expect(db).toBeInstanceOf(MockOnlineDB);
            expect(tryLoadMock).not.toHaveBeenCalled();
        });

        it('honours the saved online setting even when offline is supported', async () => {
            settingDb = 'online';
            supportsBrowserSqlite = true;
            isBotValue = true;
            const { initMod } = await loadModules();
            const db = await initMod.switch_db_api();
            expect(db).toBeInstanceOf(MockOnlineDB);
            expect(tryLoadMock).not.toHaveBeenCalled();
        });

        it('uses the WASM database when browser sqlite is supported', async () => {
            supportsBrowserSqlite = true;
            const { initMod } = await loadModules();
            expect(initMod.may_support_offline()).toBe(true);

            const db = await initMod.switch_db_api();
            expect(db).toBeInstanceOf(MockOfflineBase);
            expect(db.full_type()).toBe('offline-wa-sqlite');
            expect(tryLoadMock).toHaveBeenCalledTimes(1);
            expect(timeoutMock).toHaveBeenCalledWith(expect.any(Promise), 5000);
            expect((db as any).favourite).toEqual({ marker: 'fav' });
            expect((db as any).db).toEqual({ wasmHandle: true });
            expect(initMod.may_support_offline()).toBe(true);
        });

        it('falls back to online when WASM loading fails and records the error', async () => {
            supportsBrowserSqlite = true;
            wasmError = new Error('wasm broken');
            const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
            const { initMod } = await loadModules();

            const db = await initMod.switch_db_api();
            expect(db).toBeInstanceOf(MockOnlineDB);
            expect((db as any).db_load_errs).toContain('sqliteWasm open err Error: wasm broken;');
            expect(errorSpy).toHaveBeenCalledWith('sqliteWasm open err', wasmError);
        });

        it('falls back to online when WASM loading times out', async () => {
            supportsBrowserSqlite = true;
            timeoutRejects = true;
            vi.spyOn(console, 'error').mockImplementation(() => {});
            const { initMod } = await loadModules();

            const db = await initMod.switch_db_api();
            expect(db).toBeInstanceOf(MockOnlineDB);
            expect((db as any).db_load_errs).toContain('sqliteWasm open err Error: timeout;');
        });
    });

    describe('cordova sqlite', () => {
        it('opens the cordova database during init and flags offline support', async () => {
            cordova = true;
            supportsBrowserSqlite = true;
            const { dbMod, initMod } = await loadModules();

            initMod.init_db();
            const db = await dbMod.DB_AVAILABLE;

            expect(db).toBeInstanceOf(MockOfflineBase);
            expect(db.full_type()).toBe('offline-websql');
            expect(openDatabaseMock).toHaveBeenCalledWith({ name: 'songs', location: 'default' });
            expect((db as any).db).toEqual({ openDbHandle: true });
            expect(tryLoadMock).not.toHaveBeenCalled();
            expect(initMod.may_support_offline()).toBe(true);
        });

        it('falls back to wasm when openDatabase returns nothing', async () => {
            cordova = true;
            supportsBrowserSqlite = true;
            const { dbMod, initMod } = await loadModules();
            openDatabaseMock.mockReturnValueOnce(null as any);

            initMod.init_db();
            const db = await dbMod.DB_AVAILABLE;

            expect(db).toBeInstanceOf(MockOfflineBase);
            expect(db.full_type()).toBe('offline-wa-sqlite');
            expect(tryLoadMock).toHaveBeenCalledTimes(1);
        });

        it('records openDatabase errors and falls back to online', async () => {
            cordova = true;
            const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
            const { initMod } = await loadModules();
            const openErr = new Error('cannot open');
            openDatabaseMock.mockImplementationOnce(() => {
                throw openErr;
            });

            // init_db evaluates the sqlitePlugin availability in _init_db
            initMod.init_db();
            await vi.waitFor(() => {
                expect(errorSpy).toHaveBeenCalledWith('sqlitePlugin open err', openErr);
                const online = createdInstances.find((db) => db.kind === 'online');
                expect(online).toBeDefined();
                expect(online.db_load_errs).toContain('sqlitePlugin open err Error: cannot open;');
            });
        });
    });

    describe('switching and migration', () => {
        it('resets database promises, saves the setting and populates when explicitly switching', async () => {
            supportsBrowserSqlite = true;
            const { dbMod, initMod } = await loadModules();
            const progress = vi.fn();

            const db = await initMod.switch_db_api(true, true, progress);

            expect(db).toBeInstanceOf(MockOfflineBase);
            expect(storageMock.set).toHaveBeenCalledWith('saved-setting-db', 'offline');
            expect((db as any).populatedCalls).toEqual([{ in_background: true, progress_tracker: progress }]);
            expect(await dbMod.DB).toBe(db);
        });

        it('saves the online type when switching to online', async () => {
            const { initMod } = await loadModules();
            await initMod.switch_db_api(false, true);
            expect(storageMock.set).toHaveBeenCalledWith('saved-setting-db', 'online');
        });

        it('migrates loaded languages from an offline db when none are selected', async () => {
            supportsBrowserSqlite = true;
            loadedLangs = ['en', 'tr'];
            const { initMod } = await loadModules();

            await initMod.switch_db_api();

            expect(saveLangsMock).toHaveBeenCalledWith(['en', 'tr']);
        });

        it('does not save empty loaded languages', async () => {
            supportsBrowserSqlite = true;
            loadedLangs = [];
            const { initMod } = await loadModules();

            await initMod.switch_db_api();

            expect(saveLangsMock).not.toHaveBeenCalled();
        });

        it('does not query loaded languages when selections already exist', async () => {
            supportsBrowserSqlite = true;
            chosenLangs = ['fr'];
            const { initMod } = await loadModules();

            const db = await initMod.switch_db_api();

            expect(saveLangsMock).not.toHaveBeenCalled();
            expect(db).toBeInstanceOf(MockOfflineBase);
        });

        it('exposes DEBUG helpers when DEBUG is enabled', async () => {
            debug = true;
            supportsBrowserSqlite = true;
            const { initMod } = await loadModules();

            const db = await initMod.switch_db_api();
            expect((window as any).DB_API).toBe(db);
            expect(typeof (window as any).kill_db).toBe('function');

            (window as any).kill_db();
            expect((db as any).killCalls).toBe(1);
            expect(storageMock.clear).toHaveBeenCalled();
        });

        it('does not expose DEBUG helper when DEBUG is disabled', async () => {
            debug = false;
            const { initMod } = await loadModules();
            await initMod.switch_db_api();
            expect((window as any).DB_API).toBeUndefined();
            expect(typeof (window as any).kill_db).toBe('function');
        });
    });

    describe('init_db', () => {
        it('runs immediately on non-phonegap builds and logs init failures', async () => {
            initializeError = new Error('init exploded');
            const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
            const { initMod } = await loadModules();

            initMod.init_db();
            await flush();

            expect(errorSpy).toHaveBeenCalledWith('Database initialization failed:', initializeError);
            expect(errorSpy).toHaveBeenCalledWith('Database init failed:', initializeError);
        });

        it('waits for deviceready on phonegap builds', async () => {
            buildType = 'phonegap';
            cordova = true;
            const { dbMod, initMod } = await loadModules();

            initMod.init_db();
            expect(createdInstances).toHaveLength(0);

            document.dispatchEvent(new Event('deviceready'));
            await flush();
            const db = await dbMod.DB_AVAILABLE;
            expect(db).toBeInstanceOf(MockOfflineBase);
        });

        it('logs errors if phonegap initialization fails after deviceready', async () => {
            buildType = 'phonegap';
            cordova = true;
            initializeError = new Error('phonegap init failed');
            const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
            const { initMod } = await loadModules();

            initMod.init_db();
            document.dispatchEvent(new Event('deviceready'));
            await vi.waitFor(() => {
                expect(errorSpy).toHaveBeenCalledWith('Database initialization failed:', initializeError);
                expect(errorSpy).toHaveBeenCalledWith('Database init failed:', initializeError);
            });
        });
    });
});
