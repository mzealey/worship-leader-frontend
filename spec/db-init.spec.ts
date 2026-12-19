import { beforeEach, describe, expect, it, vi } from 'vitest';
import { deferred_promise } from '../src/util';

let initDeferred: ReturnType<typeof deferred_promise<void>>;
let populatedDeferred: ReturnType<typeof deferred_promise<void>>;
let dbInstances: MockOnlineDB[];
let offlineDbInstances: MockOfflineDB[];
let initCalls = 0;
let supportsBrowserSqlite = false;
let chosenLangs: string[] = [];
let detectedBot = false;
let buildType = 'www';
let wasmLoadCalls = 0;
const saveChosenLangs = vi.fn();

class MockOnlineDB {
    db_load_errs = '';
    type() {
        return 'online';
    }
    populateCalls: Array<{ in_background: boolean; progress_tracker?: (progress: number) => void }> = [];
    initialize_db() {
        initCalls++;
        return initDeferred[1];
    }
    async populate_db(in_background: boolean, progress_tracker?: (progress: number) => void) {
        this.populateCalls.push({ in_background, progress_tracker });
        populatedDeferred[0].resolve();
    }
    get db_populated() {
        return populatedDeferred[1];
    }
    kill_db() {
        return Promise.resolve();
    }
}

class MockOfflineDB extends MockOnlineDB {
    type() {
        return 'offline';
    }
    list_loaded_langs() {
        return Promise.resolve(['en']);
    }
}

describe('db-init', () => {
    beforeEach(() => {
        vi.resetModules();
        vi.clearAllMocks();
        initDeferred = deferred_promise<void>();
        populatedDeferred = deferred_promise<void>();
        dbInstances = [];
        offlineDbInstances = [];
        initCalls = 0;
        supportsBrowserSqlite = false;
        chosenLangs = [];
        detectedBot = false;
        buildType = 'www';
        wasmLoadCalls = 0;
        saveChosenLangs.mockReset();

        vi.doMock('../src/db/online', () => ({
            OnlineDB: class extends MockOnlineDB {
                constructor() {
                    super();
                    dbInstances.push(this);
                }
            },
        }));
        vi.doMock('../src/db/common', () => ({
            get_db_chosen_langs: vi.fn(() => chosenLangs),
            save_db_chosen_langs: saveChosenLangs,
        }));
        vi.doMock('../src/db/offline-support', () => ({
            get supports_browser_sqlite() {
                return supportsBrowserSqlite;
            },
        }));
        vi.doMock('../src/db/offline-sqlite-websql', () => ({ OfflineWebSQLDB: class {} }));
        vi.doMock('../src/db/offline-sqlite-wasm', () => ({
            try_load_sqlite_wasm: vi.fn(async () => {
                wasmLoadCalls++;
                return {};
            }),
            OfflineWASMDB: class extends MockOfflineDB {
                constructor(favourite_db: unknown, db: unknown) {
                    super();
                    offlineDbInstances.push(this);
                    void favourite_db;
                    void db;
                }
            },
        }));
        vi.doMock('../src/favourite-db', () => ({ FAVOURITE_DB: {} }));
        vi.doMock('../src/globals', () => ({ BUILD_TYPE: buildType, DEBUG: false }));
        vi.doMock('../src/splash-util.es5', () => ({
            is_bot: vi.fn(() => false),
            detect_bot: vi.fn(async () => detectedBot),
        }));
        vi.doMock('../src/util', async (importActual) => {
            const actual = await importActual<typeof import('../src/util')>();
            return { ...actual, is_cordova: vi.fn(() => false), timeout: vi.fn((p: Promise<unknown>) => p) };
        });
        vi.doMock('../src/persistent-storage.es5', () => ({
            persistentStorage: { get: vi.fn(), set: vi.fn(), clear: vi.fn() },
        }));
    });

    it('resolves DB_AVAILABLE before initialize_db finishes and emits events after populate', async () => {
        const dbMod = await import('../src/db');
        const { switch_db_api } = await import('../src/db-init');
        const changeSpy = vi.fn();
        const langSpy = vi.fn();
        const failedSpy = vi.fn();
        dbMod.on_db_change.subscribe(changeSpy);
        dbMod.on_db_languages_update.subscribe(langSpy);
        dbMod.on_dbload_failed.subscribe(failedSpy);

        let resolved = false;
        const switchPromise = switch_db_api(false);
        switchPromise.then(() => {
            resolved = true;
        });

        await expect(dbMod.DB_AVAILABLE).resolves.toBeInstanceOf(MockOnlineDB);
        expect(initCalls).toBe(1);
        expect(resolved).toBe(false);

        initDeferred[0].resolve();
        await Promise.resolve();
        await Promise.resolve();
        expect(resolved).toBe(false);

        populatedDeferred[0].resolve();
        await expect(switchPromise).resolves.toBeInstanceOf(MockOnlineDB);
        expect(resolved).toBe(true);
        await expect(dbMod.DB).resolves.toBeInstanceOf(MockOnlineDB);
        expect(changeSpy).toHaveBeenCalledTimes(1);
        expect(langSpy).toHaveBeenCalledTimes(1);
        expect(failedSpy).not.toHaveBeenCalled();
        expect(dbInstances).toHaveLength(1);
    });

    it('populates the new database when explicitly switching', async () => {
        const dbMod = await import('../src/db');
        const { switch_db_api } = await import('../src/db-init');
        const progress = vi.fn();

        const switchPromise = switch_db_api(false, true, progress);
        await expect(dbMod.DB_AVAILABLE).resolves.toBeInstanceOf(MockOnlineDB);
        initDeferred[0].resolve();

        await expect(switchPromise).resolves.toBeInstanceOf(MockOnlineDB);
        await expect(dbMod.DB).resolves.toBeInstanceOf(MockOnlineDB);
        expect(dbInstances[0].populateCalls).toEqual([{ in_background: true, progress_tracker: progress }]);
    });

    it('reports initialize_db failures through on_dbload_failed', async () => {
        const dbMod = await import('../src/db');
        const { switch_db_api } = await import('../src/db-init');
        const changeSpy = vi.fn();
        const failedSpy = vi.fn();
        dbMod.on_db_change.subscribe(changeSpy);
        dbMod.on_dbload_failed.subscribe(failedSpy);
        initDeferred[0].reject(new Error('schema failed'));

        await expect(switch_db_api(false)).rejects.toThrow('schema failed');

        expect(failedSpy).toHaveBeenCalledTimes(1);
        expect(changeSpy).not.toHaveBeenCalled();
        await expect(dbMod.DB_AVAILABLE).resolves.toBeInstanceOf(MockOnlineDB);
    });

    it('dynamically loads the wasm db and migrates loaded database languages', async () => {
        supportsBrowserSqlite = true;
        chosenLangs = [];
        const dbMod = await import('../src/db');
        const { may_support_offline, switch_db_api } = await import('../src/db-init');

        expect(may_support_offline()).toBe(true);
        expect(wasmLoadCalls).toBe(0);

        const switchPromise = switch_db_api();
        const db = await dbMod.DB_AVAILABLE;
        expect(db.type()).toBe('offline');
        expect(wasmLoadCalls).toBe(1);
        expect(offlineDbInstances).toHaveLength(1);

        initDeferred[0].resolve();
        populatedDeferred[0].resolve();
        await expect(switchPromise).resolves.toBe(db);
        await expect(dbMod.DB).resolves.toBe(db);
        expect(saveChosenLangs).toHaveBeenCalledWith(['en']);
    });

    it('starts database switching from init_db on non-phonegap builds', async () => {
        const dbMod = await import('../src/db');
        const { init_db } = await import('../src/db-init');

        init_db();
        await expect(dbMod.DB_AVAILABLE).resolves.toBeInstanceOf(MockOnlineDB);
        initDeferred[0].resolve();
        populatedDeferred[0].resolve();
        await expect(dbMod.DB).resolves.toBeInstanceOf(MockOnlineDB);
    });

    it('waits for deviceready before initialising on phonegap builds', async () => {
        buildType = 'phonegap';
        const dbMod = await import('../src/db');
        const { init_db } = await import('../src/db-init');

        init_db();
        expect(initCalls).toBe(0);
        document.dispatchEvent(new Event('deviceready'));
        await expect(dbMod.DB_AVAILABLE).resolves.toBeInstanceOf(MockOnlineDB);
        initDeferred[0].resolve();
        populatedDeferred[0].resolve();
        await expect(dbMod.DB).resolves.toBeInstanceOf(MockOnlineDB);
    });
});
