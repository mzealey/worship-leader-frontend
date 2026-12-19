import { beforeEach, describe, expect, it, vi } from 'vitest';
import { deferred_promise } from '../src/util';

let initDeferred: ReturnType<typeof deferred_promise<void>>;
let populatedDeferred: ReturnType<typeof deferred_promise<void>>;
let dbInstances: MockOnlineDB[];
let initCalls = 0;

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

describe('db-init', () => {
    beforeEach(() => {
        vi.resetModules();
        vi.clearAllMocks();
        initDeferred = deferred_promise<void>();
        populatedDeferred = deferred_promise<void>();
        dbInstances = [];
        initCalls = 0;

        vi.doMock('../src/db/online', () => ({
            OnlineDB: class extends MockOnlineDB {
                constructor() {
                    super();
                    dbInstances.push(this);
                }
            },
        }));
        vi.doMock('../src/db/offline-common', () => ({
            OfflineDBCommon: class {},
        }));
        vi.doMock('../src/db/common', () => ({
            get_db_chosen_langs: vi.fn(() => []),
            save_db_chosen_langs: vi.fn(),
        }));
        vi.doMock('../src/db/offline-sqlite-websql', () => ({ OfflineWebSQLDB: class {} }));
        vi.doMock('../src/db/offline-sqlite-wasm', () => ({
            supports_browser_sqlite: false,
            try_load_sqlite_wasm: vi.fn(),
            OfflineWASMDB: class {},
        }));
        vi.doMock('../src/favourite-db', () => ({ FAVOURITE_DB: {} }));
        vi.doMock('../src/globals', () => ({ BUILD_TYPE: 'www', DEBUG: false }));
        vi.doMock('../src/splash-util.es5', () => ({ is_bot: vi.fn(() => false), detect_bot: vi.fn(async () => false) }));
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
});
