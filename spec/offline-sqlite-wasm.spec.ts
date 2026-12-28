import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SQLiteWorker } from '../src/db/offline-sqlite-wasm.worker';
import type { FavouriteDB } from '../src/favourite-db';
import type { DBLangCode } from '../src/lang-types';

interface Deferred<T> {
    promise: Promise<T>;
    resolve: (value: T) => void;
    reject: (reason?: unknown) => void;
}

function deferred<T = void>(): Deferred<T> {
    let resolve!: (value: T) => void;
    let reject!: (reason?: unknown) => void;
    const promise = new Promise<T>((res, rej) => {
        resolve = res;
        reject = rej;
    });
    return { promise, resolve, reject };
}

let workerInstances: Array<{ url: URL; options: WorkerOptions }>;
let wrappedRemote: any;
let startupBehavior: 'resolve' | 'reject' | 'hang';
let startupDeferred: Deferred<void>;
let wrapMock: ReturnType<typeof vi.fn>;

function createFavouriteDB(overrides: Partial<FavouriteDB> = {}): FavouriteDB {
    return {
        get_favourites: vi.fn(() => ({})),
        get_favourite: vi.fn(() => false),
        ...overrides,
    } as unknown as FavouriteDB;
}

async function loadWasmModule() {
    vi.resetModules();
    vi.clearAllMocks();
    workerInstances = [];
    startupBehavior = 'resolve';
    startupDeferred = deferred<void>();

    class MockWorker {
        constructor(url: URL, options: WorkerOptions) {
            workerInstances.push({ url, options });
        }
    }
    vi.stubGlobal('Worker', MockWorker);

    wrapMock = vi.fn((_worker: Worker) => {
        const remote = {
            startup: vi.fn(() => {
                if (startupBehavior === 'reject') return Promise.reject(new Error('startup failed'));
                if (startupBehavior === 'hang') return startupDeferred.promise;
                return Promise.resolve();
            }),
        };
        wrappedRemote = remote;
        return remote;
    });
    vi.doMock('comlink', () => ({ wrap: wrapMock }));

    return import('../src/db/offline-sqlite-wasm');
}

describe('offline-sqlite-wasm', () => {
    beforeEach(() => {
        Object.defineProperty(window, 'BigInt64Array', { configurable: true, value: BigInt64Array });
        Object.defineProperty(window, 'FinalizationRegistry', { configurable: true, value: FinalizationRegistry });
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    describe('module feature detection', () => {
        it('reports browser sqlite support when all capabilities are present', async () => {
            const mod = await loadWasmModule();
            expect(mod.supports_browser_sqlite).toBe(true);
        });

        it('disables support when BigInt64Array is missing', async () => {
            Object.defineProperty(window, 'BigInt64Array', { configurable: true, value: undefined });
            const mod = await loadWasmModule();
            expect(mod.supports_browser_sqlite).toBe(false);
        });

        it('disables support when FinalizationRegistry is missing', async () => {
            Object.defineProperty(window, 'FinalizationRegistry', { configurable: true, value: undefined });
            const mod = await loadWasmModule();
            expect(mod.supports_browser_sqlite).toBe(false);
        });
    });

    describe('try_load_sqlite_wasm', () => {
        it('spawns a module worker, wraps it with Comlink and calls startup once', async () => {
            const mod = await loadWasmModule();

            const first = await mod.try_load_sqlite_wasm();
            const second = await mod.try_load_sqlite_wasm();

            expect(first).toBe(second);
            expect(first).toBe(wrappedRemote);
            expect(workerInstances).toHaveLength(1);
            expect(workerInstances[0].options).toEqual({ type: 'module' });
            expect(workerInstances[0].url.pathname).toContain('offline-sqlite-wasm.worker');
            expect(wrapMock).toHaveBeenCalledTimes(1);
            expect(wrappedRemote.startup).toHaveBeenCalledTimes(1);
        });

        it('caches the in-flight load while startup is pending', async () => {
            startupBehavior = 'hang';
            const mod = await loadWasmModule();

            const p1 = mod.try_load_sqlite_wasm();
            const p2 = mod.try_load_sqlite_wasm();
            await Promise.resolve();

            expect(workerInstances).toHaveLength(1);
            expect(wrappedRemote.startup).toHaveBeenCalledTimes(1);

            startupDeferred.resolve();
            await expect(Promise.all([p1, p2])).resolves.toEqual([wrappedRemote, wrappedRemote]);
        });

        it('rejects and disables browser sqlite support if the worker fails to start', async () => {
            const mod = await loadWasmModule();
            vi.stubGlobal(
                'Worker',
                class {
                    constructor() {
                        throw new Error('no workers');
                    }
                },
            );

            await expect(mod.try_load_sqlite_wasm()).rejects.toThrow('no workers');
            expect(mod.supports_browser_sqlite).toBe(false);
        });

        it('rejects and clears the cached promise when worker startup rejects', async () => {
            const mod = await loadWasmModule();
            startupBehavior = 'reject';

            await expect(mod.try_load_sqlite_wasm()).rejects.toThrow('startup failed');
            expect(mod.supports_browser_sqlite).toBe(false);

            await expect(mod.try_load_sqlite_wasm()).rejects.toThrow('startup failed');
            expect(workerInstances).toHaveLength(2);
        });
    });

    describe('OfflineWASMDB', () => {
        async function createDB(remoteOverrides: Partial<SQLiteWorker> = {}, favourites: FavouriteDB = createFavouriteDB()) {
            const mod = await loadWasmModule();
            const remote = {
                exec: vi.fn(async () => []),
                bulk_exec: vi.fn(async () => {}),
                add_songs: vi.fn(async () => {}),
                ...remoteOverrides,
            } as unknown as SQLiteWorker;
            const db = new mod.OfflineWASMDB(favourites, remote as any);
            return { db, remote: remote as any, mod };
        }

        it('describes itself as a wasm database with the package version', async () => {
            const { db } = await createDB();

            expect(db.type()).toBe('offline');
            expect(db.full_type()).toBe('offline-wa-sqlite');
            expect(db._should_try_fts()).toBe(false);
            expect(db._import_batch_size).toBe(500);
            expect(await db._supports_without_rowid()).toBe(true);
            expect(db.get_version_string()).toContain('(WASM version 1.2.0)');
            expect(db.get_version_string()).toContain('db version: 50');
        });

        it('runs read-write transactions with BEGIN/COMMIT and queues exec calls', async () => {
            const events: string[] = [];
            const { db, remote } = await createDB();
            remote.exec.mockImplementation(async (sql: string) => {
                events.push(sql);
                return [];
            });

            let callbackResult: unknown;
            await db.rw_trans(async (exec) => {
                exec('INSERT INTO songs VALUES (?)', [1]);
                exec('UPDATE songs SET title = ? WHERE id = ?', ['x', 1]);
                callbackResult = 'finished';
            });

            expect(callbackResult).toBe('finished');
            expect(events).toEqual(['BEGIN', 'INSERT INTO songs VALUES (?)', 'UPDATE songs SET title = ? WHERE id = ?', 'COMMIT']);
            expect(remote.exec).toHaveBeenCalledWith('INSERT INTO songs VALUES (?)', [1]);
            expect(remote.exec).toHaveBeenCalledWith('UPDATE songs SET title = ? WHERE id = ?', ['x', 1]);
        });

        it('rolls back a read-write transaction when the callback throws', async () => {
            const { db, remote } = await createDB();
            const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

            await expect(
                db.rw_trans(async () => {
                    throw new Error('callback broke');
                }),
            ).rejects.toThrow('callback broke');

            expect(remote.exec).toHaveBeenNthCalledWith(1, 'BEGIN');
            expect(remote.exec).toHaveBeenNthCalledWith(2, 'ROLLBACK');
            expect(errorSpy).toHaveBeenCalled();
        });

        it('fails immediately when BEGIN fails', async () => {
            const { db, remote } = await createDB();
            vi.spyOn(console, 'error').mockImplementation(() => {});
            remote.exec.mockImplementation(async (sql: string) => {
                if (sql === 'BEGIN') throw new Error('begin failed');
                return [];
            });
            const callback = vi.fn();

            await expect(db.rw_trans(callback)).rejects.toThrow('begin failed');
            expect(callback).not.toHaveBeenCalled();
            expect(remote.exec).toHaveBeenCalledTimes(1);
        });

        it('serializes concurrent read-write transactions', async () => {
            const events: string[] = [];
            const gate = deferred<void>();
            const { db, remote } = await createDB();
            remote.exec.mockImplementation(async (sql: string) => {
                events.push(sql);
                return [];
            });

            const first = db.rw_trans(async () => {
                events.push('cb1');
                await gate.promise;
            });
            const second = db.rw_trans(async () => {
                events.push('cb2');
            });

            await new Promise((resolve) => setTimeout(resolve, 0));
            expect(events).toEqual(['BEGIN', 'cb1']);

            gate.resolve();
            await Promise.all([first, second]);
            expect(events).toEqual(['BEGIN', 'cb1', 'COMMIT', 'BEGIN', 'cb2', 'COMMIT']);
        });

        it('recovers the transaction queue after a failed transaction', async () => {
            const { db, remote } = await createDB();
            vi.spyOn(console, 'error').mockImplementation(() => {});

            await expect(db.rw_trans(async () => Promise.reject(new Error('boom')))).rejects.toThrow('boom');
            await expect(db.rw_trans(async () => {})).resolves.toBeUndefined();

            expect(remote.exec.mock.calls.map((call: any[]) => call[0])).toEqual(['BEGIN', 'ROLLBACK', 'BEGIN', 'COMMIT']);
        });

        it('runs read-only transactions without BEGIN/COMMIT', async () => {
            const { db, remote } = await createDB();
            const callback = vi.fn((exec: any) => {
                expect(exec).toBe(remote.exec);
            });

            await db.trans(callback as any, false);

            expect(callback).toHaveBeenCalledTimes(1);
            expect(remote.exec).not.toHaveBeenCalled();
        });

        it('delegates single_query and single_rw_query to the worker', async () => {
            const rows = [{ id: 1 }];
            const { db, remote } = await createDB({ exec: vi.fn(async () => rows as any) });

            await expect(db.single_query('SELECT * FROM songs WHERE id = ?', [1])).resolves.toBe(rows);
            expect(remote.exec).toHaveBeenCalledWith('SELECT * FROM songs WHERE id = ?', [1]);

            await expect(db.single_rw_query('UPDATE songs SET x = 1')).resolves.toBe(rows);
            expect(remote.exec).toHaveBeenCalledWith('UPDATE songs SET x = 1', undefined);
        });

        it('logs unexpected single_query errors but stays quiet for missing tables', async () => {
            const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
            const { db, remote } = await createDB({ exec: vi.fn(async () => Promise.reject(new Error('no such table: songs'))) });

            await expect(db.single_query('SELECT * FROM songs')).rejects.toThrow('no such table: songs');
            expect(errorSpy).not.toHaveBeenCalled();

            remote.exec.mockRejectedValueOnce(new Error('disk full'));
            await expect(db.single_query('SELECT * FROM songs')).rejects.toThrow('disk full');
            expect(errorSpy).toHaveBeenCalledWith('sql failed:', expect.any(Error));
        });

        it('add_songs delegates bulk import to the worker with favourites', async () => {
            const favourites = createFavouriteDB({ get_favourites: vi.fn(() => ({ 12: 1 as const })) });
            const { db, remote } = await createDB({}, favourites);
            db.fts_table = 'fts5';
            const songs = [{ id: 12 }] as any[];

            await db._add_songs(vi.fn(), songs);
            expect(remote.add_songs).toHaveBeenCalledWith(songs, false, 'fts5', { 12: 1 });

            await db._add_songs(vi.fn(), songs, true);
            expect(remote.add_songs).toHaveBeenLastCalledWith(songs, true, 'fts5', { 12: 1 });
        });

        it('waits for async song imports before committing and rolls back on failure', async () => {
            const events: string[] = [];
            const gate = deferred<void>();
            const { db, remote } = await createDB();
            remote.exec.mockImplementation(async (sql: string) => {
                events.push(sql);
                return [];
            });
            remote.add_songs.mockImplementation(async () => {
                events.push('add-start');
                await gate.promise;
                events.push('add-end');
            });

            const importing = db._populate_lang({ data: [{ id: 1 } as any] }, 'en' as DBLangCode, false);
            await vi.waitFor(() => expect(events).toContain('add-start'));
            expect(events).not.toContain('COMMIT');
            gate.resolve();
            await importing;
            expect(events).toEqual(['SELECT id FROM songs WHERE lang = ?', 'BEGIN', 'add-start', 'add-end', 'COMMIT']);

            events.length = 0;
            remote.add_songs.mockRejectedValueOnce(new Error('insert failed'));
            vi.spyOn(console, 'error').mockImplementation(() => {});
            await expect(db._populate_lang({ data: [{ id: 2 } as any] }, 'en' as DBLangCode, false)).rejects.toThrow('insert failed');
            expect(events).toContain('ROLLBACK');
            expect(events).not.toContain('COMMIT');
        });

        it('serializes single_query calls behind an active read-write transaction', async () => {
            const events: string[] = [];
            const gate = deferred<void>();
            const started = deferred<void>();
            const { db, remote } = await createDB();
            remote.exec.mockImplementation(async (sql: string) => {
                events.push(sql);
                return [];
            });

            const txn = db.rw_trans(async () => {
                events.push('cb-start');
                started.resolve();
                await gate.promise;
                events.push('cb-end');
            });
            await started.promise;

            const query = db.single_query('SELECT 1');
            await Promise.resolve();
            await Promise.resolve();
            expect(events).not.toContain('SELECT 1');

            gate.resolve();
            await Promise.all([txn, query]);
            expect(events.indexOf('SELECT 1')).toBeGreaterThan(events.indexOf('COMMIT'));
        });

        it('imports dbmeta through a transaction using bulk_exec', async () => {
            const { db, remote } = await createDB();

            await db._populate_dbmeta({
                song_source_info: [{ id: 1, lang: 'en', name: 'Source', abbreviation: 'SRC', searchdata: 'src', sort_title: 'Source' }, { id: 2 }],
                albums: [{ id: 3, lang: 'en', searchdata: 'alb', title: 'Album' }, { id: 4 }],
            });

            expect(remote.exec.mock.calls.map((call: any[]) => call[0])).toEqual(['BEGIN', 'COMMIT']);
            expect(remote.bulk_exec).toHaveBeenCalledTimes(2);
            expect(remote.bulk_exec.mock.calls[0][0]).toContain('song_source_info');
            expect(remote.bulk_exec.mock.calls[0][1]).toEqual([
                [1, 'en', 'Source', 'SRC', 'src', 'Source'],
                [2, '', '', null, null, ''],
            ]);
            expect(remote.bulk_exec.mock.calls[1][0]).toContain('albums');
            expect(remote.bulk_exec.mock.calls[1][1]).toEqual([
                [3, 'en', 'alb', JSON.stringify({ id: 3, lang: 'en', searchdata: 'alb', title: 'Album' })],
                [4, '', '', JSON.stringify({ id: 4 })],
            ]);
        });

        it('handles empty or missing dbmeta arrays', async () => {
            const { db, remote } = await createDB();

            await db._populate_dbmeta({ song_source_info: [], albums: [] });
            expect(remote.bulk_exec).toHaveBeenCalledTimes(2);
            expect(remote.bulk_exec.mock.calls[0][1]).toEqual([]);
            expect(remote.bulk_exec.mock.calls[1][1]).toEqual([]);

            remote.bulk_exec.mockClear();
            await db._populate_dbmeta({});
            expect(remote.bulk_exec).toHaveBeenCalledTimes(2);
            expect(remote.bulk_exec.mock.calls[0][1]).toEqual([]);
            expect(remote.bulk_exec.mock.calls[1][1]).toEqual([]);
        });
    });
});
