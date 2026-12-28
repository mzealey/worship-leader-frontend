import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import compressedMap from '../compressed-key-map.json';

const SQLITE_ROW = 100;
const compressedKeys = Object.fromEntries((compressedMap as [string, string][]).map(([compressed, decompressed]) => [decompressed, compressed]));

function compressObject(obj: Record<string, unknown>): Record<string, unknown> {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj)) {
        result[compressedKeys[key] || key] = value;
    }
    return result;
}

interface FakeStatement {
    sql: string;
    rows: unknown[][];
    columns?: string[];
    binds?: unknown[];
    index: number;
    resets: number;
}

interface Script {
    rows?: unknown[][];
    columns?: string[];
}

let exposed: any[];
let sqlite: any;
let sqliteStatementScripts: Record<string, Script[]>;
let sqliteFactoryArg: any;
let vfsCreateArg: any;
let vfsInstance: any;
let esmFactory: any;
let statementsCalls: Array<{ db: unknown; sql: string }>;
let statementsCreated: FakeStatement[];

function installSQLiteMock() {
    statementsCalls = [];
    statementsCreated = [];

    sqlite = {
        vfs_register: vi.fn(),
        open_v2: vi.fn(async (path: string) => ({ path, kind: 'db-handle' })),
        statements: vi.fn((db: unknown, sql: string) => {
            statementsCalls.push({ db, sql });
            const scripts = sqliteStatementScripts[sql] ?? [{ rows: [] }];
            return (async function* () {
                for (const script of scripts) {
                    const stmt: FakeStatement = {
                        sql,
                        rows: script.rows ?? [],
                        columns: script.columns,
                        index: -1,
                        resets: 0,
                    };
                    statementsCreated.push(stmt);
                    yield stmt;
                }
            })();
        }),
        bind_collection: vi.fn((stmt: FakeStatement, binds: unknown[]) => {
            stmt.binds = binds;
        }),
        step: vi.fn(async (stmt: FakeStatement) => {
            stmt.index++;
            return stmt.index < stmt.rows.length ? SQLITE_ROW : 0;
        }),
        column_names: vi.fn((stmt: FakeStatement) => stmt.columns ?? ['col']),
        row: vi.fn((stmt: FakeStatement) => stmt.rows[stmt.index]),
        reset: vi.fn(async (stmt: FakeStatement) => {
            stmt.resets++;
            stmt.index = -1;
        }),
    };
}

async function loadWorker(): Promise<any> {
    exposed = [];
    installSQLiteMock();
    vfsInstance = { name: 'vfs' };
    vfsCreateArg = undefined;
    sqliteFactoryArg = undefined;

    const module = { name: 'module' };
    esmFactory = vi.fn(async () => module);

    vi.doMock('comlink', () => ({
        expose: vi.fn((instance: unknown) => exposed.push(instance)),
    }));
    vi.doMock('../wa-sqlite/dist/wa-sqlite.mjs', () => ({
        default: esmFactory,
    }));
    vi.doMock('../wa-sqlite/src/examples/OPFSCoopSyncVFS', () => ({
        OPFSCoopSyncVFS: {
            create: vi.fn(async (name: string, mod: unknown) => {
                vfsCreateArg = { name, mod };
                return vfsInstance;
            }),
        },
    }));
    vi.doMock('../wa-sqlite/src/sqlite-api', () => ({
        SQLITE_ROW,
        Factory: vi.fn((mod: unknown) => {
            sqliteFactoryArg = mod;
            return sqlite;
        }),
    }));

    await import('../src/db/offline-sqlite-wasm.worker');
    expect(exposed).toHaveLength(1);
    return exposed[0];
}

describe('offline-sqlite-wasm worker', () => {
    beforeEach(() => {
        vi.resetModules();
        vi.clearAllMocks();
        sqliteStatementScripts = {};
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    describe('startup', () => {
        it('loads the sqlite module, registers the VFS and opens the songs database', async () => {
            const worker = await loadWorker();
            await worker.startup();

            expect(esmFactory).toHaveBeenCalledTimes(1);
            expect(sqliteFactoryArg).toEqual({ name: 'module' });
            expect(vfsCreateArg).toEqual({ name: 'songs', mod: { name: 'module' } });
            expect(sqlite.vfs_register).toHaveBeenCalledWith(vfsInstance, true);
            expect(sqlite.open_v2).toHaveBeenCalledWith('songs');
            expect(worker.db).toEqual({ path: 'songs', kind: 'db-handle' });
            expect(worker.sqlite3).toBe(sqlite);
        });
    });

    describe('exec', () => {
        it('returns rows mapped to column names for a single statement with binds', async () => {
            const worker = await loadWorker();
            await worker.startup();

            sqliteStatementScripts['SELECT * FROM songs WHERE id = ?'] = [
                {
                    rows: [
                        [1, 'Song A'],
                        [2, 'Song B'],
                    ],
                    columns: ['id', 'title'],
                },
            ];

            const result = await worker.exec('SELECT * FROM songs WHERE id = ?', [1]);

            expect(result).toEqual([
                { id: 1, title: 'Song A' },
                { id: 2, title: 'Song B' },
            ]);
            expect(sqlite.bind_collection).toHaveBeenCalledWith(statementsCreated[0], [1]);
            expect(sqlite.column_names).toHaveBeenCalledWith(statementsCreated[0]);
        });

        it('supports the batched args form and returns the results of the last statement', async () => {
            const worker = await loadWorker();
            await worker.startup();

            sqliteStatementScripts['SELECT 1'] = [{ rows: [[1]], columns: ['one'] }];
            sqliteStatementScripts['SELECT 2 WHERE x = ?'] = [{ rows: [[2]], columns: ['two'] }];

            const result = await worker.exec(['SELECT 1'], ['SELECT 2 WHERE x = ?', [5]]);

            expect(result).toEqual([{ two: 2 }]);
            expect(statementsCalls).toEqual([
                { db: { path: 'songs', kind: 'db-handle' }, sql: 'SELECT 1' },
                { db: { path: 'songs', kind: 'db-handle' }, sql: 'SELECT 2 WHERE x = ?' },
            ]);
            expect(statementsCreated).toHaveLength(2);
            expect(statementsCreated[0].binds).toBeUndefined();
            expect(statementsCreated[1].binds).toEqual([5]);
        });

        it('returns an empty array when a query produces no rows', async () => {
            const worker = await loadWorker();
            await worker.startup();

            sqliteStatementScripts['DELETE FROM songs'] = [{ rows: [] }];

            await expect(worker.exec('DELETE FROM songs')).resolves.toEqual([]);
            expect(sqlite.column_names).not.toHaveBeenCalled();
        });

        it('only saves rows from the last statement when multiple statements are returned for one sql string', async () => {
            const worker = await loadWorker();
            await worker.startup();

            sqliteStatementScripts['SELECT 1; SELECT 2'] = [
                { rows: [[10]], columns: ['first'] },
                { rows: [[20]], columns: ['second'] },
            ];

            const result = await worker.exec('SELECT 1; SELECT 2');

            expect(result).toEqual([{ second: 20 }]);
        });

        it('handles binding an empty parameter array without calling bind_collection', async () => {
            const worker = await loadWorker();
            await worker.startup();

            sqliteStatementScripts['SELECT * FROM songs'] = [{ rows: [[1]], columns: ['id'] }];

            await worker.exec('SELECT * FROM songs', []);

            expect(sqlite.bind_collection).not.toHaveBeenCalled();
        });
    });

    describe('bulk_exec', () => {
        it('does nothing when there are no bind rows', async () => {
            const worker = await loadWorker();
            await worker.startup();

            await worker.bulk_exec('INSERT INTO songs VALUES (?)', []);

            expect(sqlite.statements).not.toHaveBeenCalled();
        });

        it('resets and binds the statement for each row', async () => {
            const worker = await loadWorker();
            await worker.startup();

            sqliteStatementScripts['INSERT INTO songs VALUES (?, ?)'] = [{ rows: [] }];

            await worker.bulk_exec('INSERT INTO songs VALUES (?, ?)', [
                [1, 'a'],
                [2, 'b'],
                [3, 'c'],
            ]);

            const stmt = statementsCreated[0];
            expect(stmt).toBeDefined();
            expect(stmt.resets).toBe(3);
            expect(stmt.binds).toEqual([3, 'c']);
            expect(sqlite.bind_collection).toHaveBeenCalledTimes(3);
            expect(sqlite.bind_collection).toHaveBeenNthCalledWith(1, stmt, [1, 'a']);
            expect(sqlite.bind_collection).toHaveBeenNthCalledWith(2, stmt, [2, 'b']);
            expect(sqlite.bind_collection).toHaveBeenNthCalledWith(3, stmt, [3, 'c']);
        });

        it('binds explicit null for undefined values so previous row bindings do not leak', async () => {
            const worker = await loadWorker();
            await worker.startup();

            sqliteStatementScripts['INSERT INTO songs VALUES (?, ?)'] = [{ rows: [] }];

            await worker.bulk_exec('INSERT INTO songs VALUES (?, ?)', [
                [1, 'first'],
                [2, undefined],
            ]);

            expect(sqlite.bind_collection).toHaveBeenNthCalledWith(2, statementsCreated[0], [2, null]);
        });

        it('ignores rows returned while executing a bulk statement', async () => {
            const worker = await loadWorker();
            await worker.startup();

            sqliteStatementScripts['UPDATE songs SET x = 1 RETURNING id'] = [{ rows: [[1], [2]] }];

            await worker.bulk_exec('UPDATE songs SET x = 1 RETURNING id', [[3]]);

            expect(sqlite.step).toHaveBeenCalledTimes(3);
        });
    });

    describe('add_songs', () => {
        it('batches songs, metadata, albums, sources and tags into bulk_exec calls', async () => {
            const worker = await loadWorker();
            await worker.startup();
            const bulkExec = vi.spyOn(worker, 'bulk_exec').mockResolvedValue(undefined) as any;

            const song = {
                id: 10,
                lang: 'en',
                title: 'Song',
                source_title: 'Source',
                songxml: '<verse><chord>Am</chord>lyrics</verse>',
                songkey: 'C',
                capo: 2,
                files: [
                    null,
                    'ignored',
                    { type: 'audio/mp3' },
                    { type: 'abccache' },
                    { type: 'sheet.pdf' },
                    { type: 'image/png' },
                    { type: 123 },
                    { type: 'mp3', quality: 'good' },
                ],
                alternative_titles: ['Alt', ''],
                related_songs: [11],
                info: ['info'],
                alternative_search_titles: ['alt search'],
                song_usage: 3,
                rating: 4,
                real_song_usage: 5,
                song_ts: 1234,
                search_title: 'song',
                search_text: 'lyrics',
                search_meta: 'meta',
                sort_title: 'Song',
                is_original: 1,
                copyright_restricted: 1,
                year: 2020,
                albums: [{ album_id: 1, track: 2 }],
                sources: [{ id: 2, number: 5 }, { id: 3 }],
                tags: [7, 8],
            };

            await worker.add_songs([{ title: 'missing id' }, song], false, 'fts5', { 10: 1 });

            expect(bulkExec).toHaveBeenCalledTimes(4);
            expect(statementsCalls.some((call) => call.sql.startsWith('DELETE FROM album_songs WHERE song_id IN (?)'))).toBe(true);
            expect(statementsCalls.some((call) => call.sql.startsWith('DELETE FROM song_source WHERE song_id IN (?)'))).toBe(true);
            expect(statementsCalls.some((call) => call.sql.startsWith('DELETE FROM song_tags WHERE song_id IN (?)'))).toBe(true);
            expect(statementsCreated.find((stmt) => stmt.sql.startsWith('DELETE FROM album_songs'))?.binds).toEqual([10]);
            expect(statementsCreated.find((stmt) => stmt.sql.startsWith('DELETE FROM song_source'))?.binds).toEqual([10]);
            expect(statementsCreated.find((stmt) => stmt.sql.startsWith('DELETE FROM song_tags'))?.binds).toEqual([10]);

            const [songSql, songRows] = bulkExec.mock.calls[0];
            expect(songSql).toContain('INSERT INTO songs');
            expect(songRows).toHaveLength(1);
            expect(songRows[0][0]).toBe(10);
            expect(songRows[0][1]).toBe('en');
            expect(songRows[0][2]).toBe('Song');
            expect(songRows[0][3]).toBe('Source');
            expect(songRows[0][4]).toBe('<verse><chord>Am</chord>lyrics</verse>');
            expect(songRows[0][5]).toBe('C');
            expect(songRows[0][6]).toBe(2);
            expect(songRows[0][7]).toBe(JSON.stringify(['Alt']));
            expect(songRows[0][8]).toBe(JSON.stringify([11]));
            expect(songRows[0][9]).toBe(JSON.stringify(['info']));
            expect(songRows[0][10]).toBe(JSON.stringify(song.files));
            expect(songRows[0][11]).toBe(3);
            expect(songRows[0][12]).toBe(4);
            expect(songRows[0][13]).toBe(5);
            expect(songRows[0][14]).toBe(1234);
            expect(songRows[0][15]).toBe(1);
            expect(songRows[0][16]).toBe('song');
            expect(songRows[0][17]).toBe(JSON.stringify(['alt search']));
            expect(songRows[0][18]).toBe('lyrics');
            expect(songRows[0][19]).toBe('meta');
            expect(songRows[0][20]).toBe('Song');
            expect(songRows[0][21]).toBe(1);
            expect(songRows[0][22]).toBe(1);
            expect(songRows[0][23]).toBe(1);
            expect(songRows[0][24]).toBe(1);
            expect(songRows[0][25]).toBe(1);
            expect(songRows[0][26]).toBe(2020);
            expect(songRows[0][27]).toBe(1);

            const [albumSql, albumRows] = bulkExec.mock.calls[1];
            expect(albumSql).toContain('album_songs');
            expect(albumRows).toEqual([[10, 1, 2]]);

            const [sourceSql, sourceRows] = bulkExec.mock.calls[2];
            expect(sourceSql).toContain('song_source');
            expect(sourceRows).toEqual([
                [10, 2, 5],
                [10, 3, null],
            ]);

            const [tagSql, tagRows] = bulkExec.mock.calls[3];
            expect(tagSql).toContain('song_tags');
            expect(tagRows).toEqual([
                [10, 7],
                [10, 8],
            ]);
        });

        it('handles minimal songs and defaults to non-favourite with no flags', async () => {
            const worker = await loadWorker();
            await worker.startup();
            const bulkExec = vi.spyOn(worker, 'bulk_exec').mockResolvedValue(undefined) as any;

            const minimalSong = {
                id: 11,
                songxml: '<verse>no chords</verse>',
            };

            await worker.add_songs([minimalSong], false, 'fts5', {});

            const songRow = bulkExec.mock.calls[0][1][0];
            expect(songRow[0]).toBe(11);
            expect(songRow[1]).toBeNull();
            expect(songRow[4]).toBe('<verse>no chords</verse>');
            expect(songRow[5]).toBeNull();
            expect(songRow[7]).toBe('[]');
            expect(songRow[15]).toBe(0); // favourite
            expect(songRow[16]).toBe(''); // search_title default
            expect(songRow[17]).toBeNull(); // alternative_search_titles
            expect(songRow[18]).toBe('');
            expect(songRow[19]).toBe('');
            expect(songRow[21]).toBe(0); // is_original
            expect(songRow[23]).toBe(0); // has_mp3
            expect(songRow[24]).toBe(0); // has_sheet
            expect(songRow[25]).toBe(0); // has_chord
            expect(songRow[26]).toBeNull(); // year
            expect(songRow[27]).toBe(0); // has_quality_mp3s

            expect(songRow[2]).toBeNull();
            expect(songRow[11]).toBeNull();
            expect(songRow[20]).toBeNull();

            expect(bulkExec.mock.calls[1][1]).toEqual([]);
            expect(bulkExec.mock.calls[2][1]).toEqual([]);
            expect(bulkExec.mock.calls[3][1]).toEqual([]);
        });

        it('supports compressed song payloads', async () => {
            const worker = await loadWorker();
            await worker.startup();
            const bulkExec = vi.spyOn(worker, 'bulk_exec').mockResolvedValue(undefined) as any;

            const compressed = compressObject({
                id: 12,
                lang: 'tr',
                title: 'Sarki',
                songxml: '<verse><chord>C</chord>soz</verse>',
                files: [],
                alternative_titles: [],
                related_songs: [],
                info: [],
                alternative_search_titles: [],
                albums: [],
                sources: [],
                tags: [],
            });

            await worker.add_songs([compressed], true, 'fts5', { 12: true });

            const songRow = bulkExec.mock.calls[0][1][0];
            expect(songRow[0]).toBe(12);
            expect(songRow[1]).toBe('tr');
            expect(songRow[2]).toBe('Sarki');
            expect(songRow[15]).toBe(1);
            expect(songRow[25]).toBe(1);
        });

        it('handles songs with no songxml and malformed field values', async () => {
            const worker = await loadWorker();
            await worker.startup();
            const bulkExec = vi.spyOn(worker, 'bulk_exec').mockResolvedValue(undefined) as any;

            await worker.add_songs(
                [
                    {
                        id: '13',
                        title: 123,
                        songxml: undefined,
                        files: 'not-an-array',
                        albums: 'bad',
                        sources: 'bad',
                        tags: 'bad',
                    } as any,
                ],
                false,
                undefined,
                {},
            );

            const row = bulkExec.mock.calls[0][1][0];
            expect(row[0]).toBe(13);
            expect(row[4]).toBeNull();
            expect(row[25]).toBe(0);
            expect(row[1]).toBeNull();
        });
    });
});
