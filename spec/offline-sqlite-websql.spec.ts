import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FavouriteDB } from '../src/favourite-db';

interface FakeWebSQLOptions {
    rows?: Record<string, unknown>[];
    failSql?: RegExp | ((sql: string) => boolean);
    failureMessage?: string;
    transactionError?: unknown;
    openargs?: unknown;
}

function createFakeWebSQL(options: FakeWebSQLOptions = {}) {
    const sqlCalls: Array<{ sql: string; args: unknown[]; rw: boolean }> = [];
    const rows = options.rows ?? [];

    const makeTx = (rw: boolean) => {
        const tx: any = {
            executeSql: vi.fn((sql: string, args: unknown[], success?: (tx: any, res: any) => void, error?: (tx: any, msg: unknown) => void) => {
                sqlCalls.push({ sql, args, rw });
                const shouldFail = typeof options.failSql === 'function' ? options.failSql(sql) : options.failSql ? options.failSql.test(sql) : false;
                if (shouldFail) {
                    error?.(tx, options.failureMessage ?? 'sql error');
                    return;
                }
                success?.(tx, {
                    rows: {
                        length: rows.length,
                        item: (index: number) => rows[index],
                    },
                });
            }),
        };
        return tx;
    };

    const db: any = {
        transaction: vi.fn((cb: (tx: any) => void, errCb?: (error: unknown) => void) => {
            if (options.transactionError !== undefined) {
                errCb?.(options.transactionError);
                return;
            }
            cb(makeTx(true));
        }),
        readTransaction: vi.fn((cb: (tx: any) => void, errCb?: (error: unknown) => void) => {
            if (options.transactionError !== undefined) {
                errCb?.(options.transactionError);
                return;
            }
            cb(makeTx(false));
        }),
    };
    if ('openargs' in options) db.openargs = options.openargs;

    return { db, sqlCalls };
}

function createFavouriteDB(): FavouriteDB {
    return { get_favourite: vi.fn(() => false) } as unknown as FavouriteDB;
}

async function loadModule(buildType = 'www') {
    vi.resetModules();
    vi.doMock('../src/globals', async (importOriginal) => {
        const actual = await importOriginal<typeof import('../src/globals')>();
        return { ...actual, BUILD_TYPE: buildType };
    });
    return import('../src/db/offline-sqlite-websql');
}

describe('OfflineWebSQLDB', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
        delete (window as any).sqlitePlugin;
    });

    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('reports websql type, quota and FTS behaviour', async () => {
        const { OfflineWebSQLDB } = await loadModule();
        const { db } = createFakeWebSQL();
        const websql = new OfflineWebSQLDB(createFavouriteDB(), db as any, 12345);

        expect(websql.type()).toBe('offline');
        expect(websql.full_type()).toBe('offline-websql');
        expect(websql._should_try_fts()).toBe(false);
        expect(websql.get_version_string()).toContain('Quota: 12345');
        expect(websql.get_version_string()).toContain('websql');
    });

    describe('_is_cordova_sqlite', () => {
        it('is true only on phonegap builds with sqlitePlugin and openargs', async () => {
            vi.stubGlobal('sqlitePlugin', { deleteDatabase: vi.fn() });
            const { OfflineWebSQLDB } = await loadModule('phonegap');
            const { db } = createFakeWebSQL({ openargs: { name: 'songs' } });
            const websql = new OfflineWebSQLDB(createFavouriteDB(), db as any);

            expect(websql._is_cordova_sqlite()).toBe(true);
        });

        it('is false when not a phonegap build', async () => {
            vi.stubGlobal('sqlitePlugin', { deleteDatabase: vi.fn() });
            const { OfflineWebSQLDB } = await loadModule('www');
            const { db } = createFakeWebSQL({ openargs: { name: 'songs' } });
            const websql = new OfflineWebSQLDB(createFavouriteDB(), db as any);

            expect(websql._is_cordova_sqlite()).toBe(false);
        });

        it('is false when openargs is missing', async () => {
            vi.stubGlobal('sqlitePlugin', { deleteDatabase: vi.fn() });
            const { OfflineWebSQLDB } = await loadModule('phonegap');
            const { db } = createFakeWebSQL();
            const websql = new OfflineWebSQLDB(createFavouriteDB(), db as any);

            expect(websql._is_cordova_sqlite()).toBe(false);
        });
    });

    describe('trans', () => {
        it('executes read-write transactions and supports single and array exec calls', async () => {
            const { OfflineWebSQLDB } = await loadModule();
            const { db, sqlCalls } = createFakeWebSQL();
            const websql = new OfflineWebSQLDB(createFavouriteDB(), db as any);

            const callback = vi.fn((exec: any) => {
                exec('INSERT INTO songs VALUES (?)', [1]);
                exec('UPDATE songs SET title = ? WHERE id = ?');
                exec(['DELETE FROM song_tags WHERE song_id = ?', [1]], ['DELETE FROM songs WHERE id = ?', [1]]);
            });

            await websql.trans(callback, true);

            expect(db.transaction).toHaveBeenCalledTimes(1);
            expect(db.readTransaction).not.toHaveBeenCalled();
            expect(sqlCalls).toEqual([
                { sql: 'INSERT INTO songs VALUES (?)', args: [1], rw: true },
                { sql: 'UPDATE songs SET title = ? WHERE id = ?', args: [], rw: true },
                { sql: 'DELETE FROM song_tags WHERE song_id = ?', args: [1], rw: true },
                { sql: 'DELETE FROM songs WHERE id = ?', args: [1], rw: true },
                { sql: 'SELECT 1', args: [], rw: true },
            ]);
        });

        it('uses readTransaction for read-only transactions', async () => {
            const { OfflineWebSQLDB } = await loadModule();
            const { db, sqlCalls } = createFakeWebSQL();
            const websql = new OfflineWebSQLDB(createFavouriteDB(), db as any);

            await websql.trans((exec) => exec('SELECT * FROM songs'), false);

            expect(db.readTransaction).toHaveBeenCalledTimes(1);
            expect(db.transaction).not.toHaveBeenCalled();
            expect(sqlCalls).toEqual([
                { sql: 'SELECT * FROM songs', args: [], rw: false },
                { sql: 'SELECT 1', args: [], rw: false },
            ]);
        });

        it('rejects when a statement fails', async () => {
            const { OfflineWebSQLDB } = await loadModule();
            const { db } = createFakeWebSQL({ failSql: /bad sql/, failureMessage: 'bad statement' });
            const websql = new OfflineWebSQLDB(createFavouriteDB(), db as any);

            await expect(websql.trans((exec) => exec('bad sql'), true)).rejects.toBe('bad statement');
        });

        it('rejects and logs when the transaction itself fails', async () => {
            const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
            const { OfflineWebSQLDB } = await loadModule();
            const { db } = createFakeWebSQL({ transactionError: 'quota exceeded' });
            const websql = new OfflineWebSQLDB(createFavouriteDB(), db as any);

            await expect(websql.trans(() => {}, true)).rejects.toBe('quota exceeded');
            expect(errorSpy).toHaveBeenCalledWith('txn failed', 'quota exceeded');
        });
    });

    describe('queries', () => {
        it('returns copied row objects from read queries', async () => {
            const sourceRows = [
                { id: 1, title: 'Song A' },
                { id: 2, title: 'Song B' },
            ];
            const { OfflineWebSQLDB } = await loadModule();
            const { db, sqlCalls } = createFakeWebSQL({ rows: sourceRows });
            const websql = new OfflineWebSQLDB(createFavouriteDB(), db as any);

            const rows = await websql.single_query<{ id: number; title: string }>('SELECT * FROM songs WHERE lang = ?', ['en']);

            expect(rows).toEqual(sourceRows);
            expect(rows[0]).not.toBe(sourceRows[0]);
            expect(db.readTransaction).toHaveBeenCalledTimes(1);
            expect(db.transaction).not.toHaveBeenCalled();
            expect(sqlCalls).toEqual([{ sql: 'SELECT * FROM songs WHERE lang = ?', args: ['en'], rw: false }]);
        });

        it('runs read-write queries inside a transaction', async () => {
            const { OfflineWebSQLDB } = await loadModule();
            const { db, sqlCalls } = createFakeWebSQL({ rows: [{ total: 1 }] });
            const websql = new OfflineWebSQLDB(createFavouriteDB(), db as any);

            const rows = await websql.single_rw_query<{ total: number }>('SELECT COUNT(*) AS total FROM songs');

            expect(rows).toEqual([{ total: 1 }]);
            expect(db.transaction).toHaveBeenCalledTimes(1);
            expect(sqlCalls).toEqual([{ sql: 'SELECT COUNT(*) AS total FROM songs', args: [], rw: true }]);
            expect(await websql.single_query('SELECT 1', [], true)).toEqual([{ total: 1 }]);
            expect(db.transaction).toHaveBeenCalledTimes(2);
        });

        it('logs errors except missing table errors and rejects with a message object', async () => {
            const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
            const { OfflineWebSQLDB } = await loadModule();
            const missing = createFakeWebSQL({ failSql: /SELECT/, failureMessage: 'no such table: songs' });
            const websql = new OfflineWebSQLDB(createFavouriteDB(), missing.db as any);

            await expect(websql.single_query('SELECT * FROM songs')).rejects.toEqual({ message: 'no such table: songs' });
            expect(errorSpy).not.toHaveBeenCalled();

            const broken = createFakeWebSQL({ failSql: /SELECT/, failureMessage: 'disk failure' });
            const websql2 = new OfflineWebSQLDB(createFavouriteDB(), broken.db as any);
            await expect(websql2.single_query('SELECT * FROM songs')).rejects.toEqual({ message: 'disk failure' });
            expect(errorSpy).toHaveBeenCalledWith('sql failed:', 'disk failure');
        });
    });

    describe('_supports_without_rowid', () => {
        it('returns true when the test transaction succeeds', async () => {
            const { OfflineWebSQLDB } = await loadModule();
            const { db, sqlCalls } = createFakeWebSQL();
            const websql = new OfflineWebSQLDB(createFavouriteDB(), db as any);

            await expect(websql._supports_without_rowid()).resolves.toBe(true);
            expect(sqlCalls.map((c) => c.sql)).toEqual([
                'create table test_without_rowid ( a INT NOT NULL, b INT NOT NULL, PRIMARY KEY (a,b) ) WITHOUT ROWID',
                'drop table if exists test_without_rowid',
                'SELECT 1',
            ]);
        });

        it('returns false when the test transaction fails', async () => {
            const { OfflineWebSQLDB } = await loadModule();
            const { db } = createFakeWebSQL({ failSql: /WITHOUT ROWID/, failureMessage: 'unsupported' });
            const websql = new OfflineWebSQLDB(createFavouriteDB(), db as any);

            await expect(websql._supports_without_rowid()).resolves.toBe(false);
        });
    });

    describe('kill_db', () => {
        it('deletes the cordova sqlite database using its openargs', async () => {
            const deleteDatabase = vi.fn();
            vi.stubGlobal('sqlitePlugin', { deleteDatabase });
            const openargs = { name: 'songs', location: 'default' };
            const { OfflineWebSQLDB } = await loadModule('phonegap');
            const { db } = createFakeWebSQL({ openargs });
            const websql = new OfflineWebSQLDB(createFavouriteDB(), db as any);

            await websql.kill_db();

            expect(deleteDatabase).toHaveBeenCalledWith(openargs);
            expect(db.transaction).not.toHaveBeenCalled();
        });

        it('drops the tables in a transaction for non-cordova databases', async () => {
            const { OfflineWebSQLDB } = await loadModule('www');
            const { db, sqlCalls } = createFakeWebSQL();
            const websql = new OfflineWebSQLDB(createFavouriteDB(), db as any);

            await websql.kill_db();

            expect(sqlCalls.map((c) => c.sql)).toEqual(['drop table if exists version', 'drop table if exists songs', 'SELECT 1']);
        });
    });
});
