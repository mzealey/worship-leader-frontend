import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import compressedMap from '../compressed-key-map.json';
import { OfflineSQLiteDB, type BindParams, type ExecFunction } from '../src/db/offline-sqlite';
import { SQL } from '../src/db/offline-sqlite-sql';
import type { DBLangCode } from '../src/lang-types';
import { persistentStorage } from '../src/persistent-storage.es5';
import type { Song } from '../src/song';

vi.mock('../src/error-catcher', () => ({ send_error_report: vi.fn() }));

function allStrings(value: unknown): string[] {
    if (typeof value === 'string') return [value];
    if (Array.isArray(value)) return value.flatMap(allStrings);
    return [];
}

const compressedKeys = Object.fromEntries((compressedMap as [string, string][]).map(([compressed, decompressed]) => [decompressed, compressed]));

function compressSong(song: Record<string, unknown>): Record<string, unknown> {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(song)) result[compressedKeys[key] || key] = value;
    return result;
}

class FakeSQLiteDB extends OfflineSQLiteDB {
    execCalls: any[][] = [];
    transCalls: Array<{ rw: boolean }> = [];
    singleQueryCalls: Array<{ cmd: string; vars?: BindParams; rw?: boolean }> = [];
    ftsFlag = false;
    transImpl?: (cb: (exec: ExecFunction) => void | Promise<void>, rw: boolean, exec: ExecFunction) => Promise<void>;
    singleQueryImpl: (cmd: string, vars?: BindParams, rw?: boolean) => Promise<any[]> = async () => [];

    constructor() {
        super({ get_favourite: vi.fn(() => false) } as any);
        this._offline_type = 'fake';
        this._last_update_key = 'fake-update';
    }

    _should_try_fts(): boolean {
        return this.ftsFlag;
    }

    async trans(cb: (exec: ExecFunction) => void | Promise<void>, rw: boolean): Promise<void> {
        this.transCalls.push({ rw });
        const exec = ((...args: any[]) => {
            this.execCalls.push(args);
        }) as ExecFunction;
        if (this.transImpl) return this.transImpl(cb, rw, exec);
        await cb(exec);
    }

    async single_query<T>(cmd: string, vars?: BindParams, rw?: boolean): Promise<T[]> {
        this.singleQueryCalls.push({ cmd, vars, rw });
        return (await this.singleQueryImpl(cmd, vars, rw)) as T[];
    }

    async single_rw_query<T>(cmd: string, vars?: BindParams): Promise<T[]> {
        return this.single_query<T>(cmd, vars, true);
    }

    async _supports_without_rowid(): Promise<boolean> {
        return true;
    }
}

function createDB() {
    const db = new FakeSQLiteDB();
    persistentStorage.clear();
    return db;
}

function fullSong(overrides: Record<string, unknown> = {}): Record<string, unknown> {
    return {
        id: 10,
        lang: 'en',
        title: 'Song',
        source_title: 'Source',
        songxml: '<verse><chord>Am</chord>lyrics</verse>',
        songkey: 'C',
        capo: 2,
        files: [null, 'ignored', { type: 'audio/mp3' }, { type: 'abccache' }, { type: 'sheet.pdf' }, { type: 'image/png' }, { type: 123 }],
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
        ...overrides,
    };
}

describe('OfflineSQLiteDB extended', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        persistentStorage.clear();
    });

    afterEach(() => {
        vi.restoreAllMocks();
        persistentStorage.clear();
    });

    describe('version and feature detection', () => {
        it('formats version strings based on fts configuration', () => {
            const db = createDB();
            expect(db.get_version_string()).toContain('. Without FTS (not tried)');

            db.ftsFlag = true;
            expect(db.get_version_string()).toContain('. Without FTS (but tried)');

            db.fts_table = 'fts5';
            expect(db.get_version_string()).toContain('. With FTS fts5');
        });

        it('_supports_fts returns false when FTS is disabled', async () => {
            const db = createDB();
            await expect(db._supports_fts(5)).resolves.toBe(false);
            expect(db.transCalls).toHaveLength(0);
        });

        it('_supports_fts tests creating and dropping a virtual table', async () => {
            const db = createDB();
            db.ftsFlag = true;

            await expect(db._supports_fts(5)).resolves.toBe(true);
            expect(db.transCalls).toEqual([{ rw: true }]);
            expect(db.execCalls).toEqual([['create virtual table fts_test5 using fts5(content)'], ['drop table if exists fts_test5']]);
        });

        it('_supports_fts swallows errors', async () => {
            const db = createDB();
            db.ftsFlag = true;
            db.transImpl = async () => {
                throw new Error('no fts');
            };
            await expect(db._supports_fts(4)).resolves.toBe(false);
        });

        it('list_loaded_langs maps lang rows and tolerates query errors', async () => {
            const db = createDB();
            db.singleQueryImpl = async () => [{ lang: 'en' }, { lang: 'tr' }];
            await expect(db.list_loaded_langs()).resolves.toEqual(['en', 'tr']);

            db.singleQueryImpl = async () => {
                throw new Error('no table');
            };
            await expect(db.list_loaded_langs()).resolves.toEqual([]);
        });

        it('has_any_songs reports whether languages are loaded', async () => {
            const db = createDB();
            db.singleQueryImpl = async () => [];
            await expect(db.has_any_songs()).resolves.toBe(false);
            db.singleQueryImpl = async () => [{ lang: 'en' }];
            await expect(db.has_any_songs()).resolves.toBe(true);
        });
    });

    describe('_add_songs', () => {
        it('inserts songs, albums, sources, tags and detects file types', () => {
            const db = createDB();
            const exec = vi.fn();
            db._add_songs(exec as any, [{ title: 'no id' }, fullSong()], false);

            const songCall = exec.mock.calls.find(([sql]) => sql === SQL.add_song_song)!;
            expect(songCall).toBeDefined();
            const row = songCall[1];
            expect(row[0]).toBe(10);
            expect(row[1]).toBe('en');
            expect(row[7]).toBe(JSON.stringify(['Alt']));
            expect(row[10]).toBe(JSON.stringify(fullSong().files));
            expect(row[15]).toBe(0); // favourite
            expect(row[17]).toBe(JSON.stringify(['alt search']));
            expect(row[23]).toBe(1); // has_mp3
            expect(row[24]).toBe(1); // has_sheet
            expect(row[25]).toBe(1); // has_chord

            const albumCall = exec.mock.calls.find(([sql]) => sql === SQL.add_song_album)!;
            expect(albumCall[1]).toEqual([10, 1, 2]);
            const sourceCalls = exec.mock.calls.filter(([sql]) => sql === SQL.add_song_source);
            expect(sourceCalls.map((c) => c[1])).toEqual([
                [10, 2, 5],
                [10, 3, null],
            ]);
            const tagCalls = exec.mock.calls.filter(([sql]) => sql === SQL.add_song_tag);
            expect(tagCalls.map((c) => c[1])).toEqual([
                [10, 7],
                [10, 8],
            ]);
            expect(exec.mock.calls.some(([sql]) => typeof sql === 'string' && sql.includes('fts'))).toBe(false);
        });

        it('uses favourite db, fts table and compressed fields', () => {
            const db = createDB();
            db.FAVOURITE_DB = { get_favourite: vi.fn(() => true) } as any;
            db.fts_table = 'fts5';
            const exec = vi.fn();
            const songs = [
                compressSong({
                    id: 11,
                    songxml: '<verse><chord>C</chord>hi</verse>',
                    files: [],
                    alternative_titles: [],
                    related_songs: [],
                    info: [],
                    albums: [],
                    sources: [],
                    tags: [],
                }),
            ];
            const compressed = [compressSong(fullSong({ id: 12 }))];

            db._add_songs(exec as any, songs, true);
            const row = exec.mock.calls.find(([sql]) => sql === SQL.add_song_song)![1];
            expect(row[15]).toBe(1);
            expect(row[25]).toBe(1);
            const ftsCall = exec.mock.calls.find(([sql]) => typeof sql === 'string' && sql.includes('INSERT INTO fts5'))!;
            expect(ftsCall).toBeDefined();
            expect(ftsCall[1][0]).toBe(11);

            exec.mockClear();
            db._add_songs(exec as any, compressed, true);
            const compressedRow = exec.mock.calls.find(([sql]) => sql === SQL.add_song_song)![1];
            expect(compressedRow[0]).toBe(12);
            expect(compressedRow[10]).toBe(JSON.stringify(fullSong().files));
            expect(compressedRow[24]).toBe(1);
        });

        it('handles minimal songs with defaults', () => {
            const db = createDB();
            const exec = vi.fn();
            db._add_songs(exec as any, [{ id: 13, songxml: '<verse>no chord</verse>' }], false);
            const row = exec.mock.calls.find(([sql]) => sql === SQL.add_song_song)![1];
            expect(row[1]).toBeNull();
            expect(row[2]).toBeNull();
            expect(row[3]).toBeNull();
            expect(row[4]).toBe('<verse>no chord</verse>');
            expect(row[5]).toBeNull();
            expect(row[7]).toBe('[]');
            expect(row[16]).toBe('');
            expect(row[17]).toBeNull();
            expect(row[21]).toBe(0);
            expect(row[23]).toBe(0);
            expect(row[24]).toBe(0);
            expect(row[25]).toBe(0);
            expect(row[26]).toBeNull();
        });
    });

    describe('add_song', () => {
        it('deletes old song rows and re-adds within an rw transaction', async () => {
            const db = createDB();
            await db.add_song(fullSong() as unknown as Song);

            expect(db.transCalls).toEqual([{ rw: true }]);
            expect(db.execCalls[0]).toEqual([
                ['DELETE FROM songs WHERE id = ?', [10]],
                ['DELETE FROM song_source WHERE song_id = ?', [10]],
                ['DELETE FROM song_tags WHERE song_id = ?', [10]],
                ['DELETE FROM album_songs WHERE song_id = ?', [10]],
            ]);
            expect(db.execCalls.some(([sql]) => sql === SQL.add_song_song)).toBe(true);
            expect(db.execCalls.some(([sql]) => typeof sql === 'string' && sql.includes('fts'))).toBe(false);
        });

        it('handles fts5 and fts4 deletion forms', async () => {
            const db = createDB();
            db.fts_table = 'fts5';
            await db.add_song(fullSong({ id: 20 }) as unknown as Song);
            expect(db.execCalls[0][0]).toContain('INSERT INTO fts5 (fts5, rowid, search_title');
            expect(db.execCalls[0][0]).toContain("SELECT 'delete', id");
            expect(db.execCalls[0][1]).toEqual([20]);

            db.execCalls = [];
            db.fts_table = 'fts4';
            await db.add_song(fullSong({ id: 21 }) as unknown as Song);
            expect(db.execCalls[0][0]).toBe('DELETE FROM fts4 WHERE rowid = ?');
            expect(db.execCalls[0][1]).toEqual([21]);
        });
    });

    describe('_create_db_tables and _recreate_db', () => {
        it('creates tables without fts when unsupported', async () => {
            const db = createDB();
            await db._create_db_tables(false, false, false);

            expect(persistentStorage.getObj('fake-update')).toEqual({});
            expect(db.transCalls).toEqual([{ rw: true }]);
            expect(db.fts_table).toBeUndefined();
            const sqls = db.execCalls.flatMap((c) => c.filter((x) => typeof x === 'string'));
            expect(sqls.some((s) => s.includes('WITHOUT ROWID'))).toBe(false);
            expect(sqls.some((s) => s.includes('VIRTUAL TABLE'))).toBe(false);
        });

        it('creates WITHOUT ROWID tables and fts5 when supported', async () => {
            const db = createDB();
            await db._create_db_tables(true, true, false);

            expect(db.fts_table).toBe('fts5');
            const sqls = allStrings(db.execCalls);
            expect(sqls.some((s) => s.includes('CREATE VIRTUAL TABLE fts5'))).toBe(true);
            expect(sqls.some((s) => s.includes('WITHOUT ROWID'))).toBe(true);
        });

        it('creates fts4 when only fts4 is supported', async () => {
            const db = createDB();
            await db._create_db_tables(false, false, true);
            expect(db.fts_table).toBe('fts4');
            const sqls = allStrings(db.execCalls);
            expect(sqls.some((s) => s.includes('CREATE VIRTUAL TABLE fts4'))).toBe(true);
        });

        it('logs and rethrows creation errors', async () => {
            const db = createDB();
            const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
            db.transImpl = async () => {
                throw new Error('create failed');
            };
            await expect(db._create_db_tables(false, false, false)).rejects.toThrow('create failed');
            expect(errorSpy).toHaveBeenCalledWith('create db failed:', expect.any(Error));
        });

        it('recreates the db by probing capabilities and importing dbmeta', async () => {
            const db = createDB();
            db._supports_without_rowid = vi.fn(async () => true);
            db._supports_fts = vi.fn(async (version: number) => version === 5);
            db._create_db_tables = vi.fn(async () => {});
            db.add_languages = vi.fn(async () => {});

            await db._recreate_db();

            expect(db._supports_fts).toHaveBeenCalledWith(5);
            expect(db._supports_fts).toHaveBeenCalledWith(4);
            expect(db._create_db_tables).toHaveBeenCalledWith(true, true, false);
            expect(db.add_languages).toHaveBeenCalledWith(['dbmeta'], true);
        });
    });

    describe('_populate_dbmeta', () => {
        it('inserts sources and albums with defaults', async () => {
            const db = createDB();
            db.singleQueryImpl = async () => [];
            await db._populate_dbmeta({
                song_source_info: [{ id: 1, lang: 'en', name: 'Source', abbreviation: 'SRC', searchdata: 'src', sort_title: 'Source' }, { id: 2 }],
                albums: [{ id: 3 }, { id: 4, lang: 'en', searchdata: 'alb' }],
            });

            expect(db.transCalls).toEqual([{ rw: true }]);
            expect(db.execCalls[0][0]).toBe(SQL.add_dbmeta_sources);
            expect(db.execCalls[0][1]).toEqual([1, 'en', 'Source', 'SRC', 'src', 'Source']);
            expect(db.execCalls[1][0]).toBe(SQL.add_dbmeta_sources);
            expect(db.execCalls[1][1]).toEqual([2, '', '', null, null, '']);
            expect(db.execCalls[2][0]).toBe(SQL.add_dbmeta_albums);
            expect(db.execCalls[2][1]).toEqual([3, '', '', JSON.stringify({ id: 3 })]);
            expect(db.execCalls[3][1]).toEqual([4, 'en', 'alb', JSON.stringify({ id: 4, lang: 'en', searchdata: 'alb' })]);
        });

        it('handles missing arrays without executing sql', async () => {
            const db = createDB();
            await db._populate_dbmeta({});
            expect(db.transCalls).toEqual([{ rw: true }]);
            expect(db.execCalls).toHaveLength(0);
        });
    });

    describe('_populate_lang', () => {
        const lang = 'en' as DBLangCode;

        it('deletes a language when the import has no valid ids', async () => {
            for (const fts of [undefined, 'fts4', 'fts5'] as const) {
                const db = createDB();
                db.fts_table = fts;
                db.singleQueryImpl = async () => [{ id: 1 }];
                await db._populate_lang({ data: [{ id: 'invalid' } as any] }, lang, false);

                expect(db.transCalls).toEqual([{ rw: true }]);
                const flat = allStrings(db.execCalls);
                expect(flat.some((x) => x.includes('DELETE FROM songs WHERE lang = ?'))).toBe(true);
                if (fts === 'fts5') {
                    expect(flat.some((x) => x.includes('INSERT INTO fts5 (fts5, rowid') && x.includes('WHERE lang = ?'))).toBe(true);
                } else if (fts === 'fts4') {
                    expect(flat.some((x) => x.includes('DELETE FROM fts4 WHERE rowid IN'))).toBe(true);
                } else {
                    expect(flat.some((x) => x.includes('fts'))).toBe(false);
                }
            }
        });

        it('deletes removed song ids and imports songs in batches with progress', async () => {
            const db = createDB();
            db._import_batch_size = 2;
            db.singleQueryImpl = async () => [{ id: 1 }, { id: 2 }, { id: 3 }];
            db._add_songs = vi.fn();
            const data = [2, 4, 5, 6, 7].map((id) => compressSong({ id, songxml: '<verse>x</verse>' }));
            const progress = vi.fn();

            await db._populate_lang({ data: data as any[] }, lang, true, progress);

            expect(db.transCalls).toHaveLength(2);
            expect(db.execCalls[0][0]).toEqual(['DELETE FROM song_source WHERE song_id IN (?,?)', [1, 3]]);
            expect(db.execCalls[0][1]).toEqual(['DELETE FROM album_songs WHERE song_id IN (?,?)', [1, 3]]);
            expect((db._add_songs as any).mock.calls.map((c: any[]) => c[1].length)).toEqual([2, 2, 1]);
            expect((db._add_songs as any).mock.calls.every((c: any[]) => c[2] === true)).toBe(true);
            expect(progress.mock.calls).toEqual([
                [2, 5],
                [4, 5],
                [5, 5],
            ]);
        });

        it('handles fts deletion for removed ids', async () => {
            for (const fts of ['fts5', 'fts4'] as const) {
                const db = createDB();
                db.fts_table = fts;
                db.singleQueryImpl = async () => [{ id: 1 }];
                db._add_songs = vi.fn();

                await db._populate_lang({ data: [{ id: 2 }] as any[] }, lang, false);

                const first = db.execCalls[0];
                if (fts === 'fts5') {
                    expect(first[0]).toContain('INSERT INTO fts5 (fts5, rowid');
                    expect(first[0]).toContain('WHERE id IN (?)');
                } else {
                    expect(first[0]).toContain('DELETE FROM fts4 WHERE rowid IN');
                }
            }
        });

        it('does not run a delete transaction when no ids were removed', async () => {
            const db = createDB();
            db.singleQueryImpl = async () => [{ id: 1 }];
            db._add_songs = vi.fn();

            await db._populate_lang({ data: [{ id: 1 }] as any[] }, lang, false);

            expect(db.transCalls).toHaveLength(1);
            expect(db._add_songs).toHaveBeenCalledTimes(1);
        });

        it('works with an empty data list', async () => {
            const db = createDB();
            db.singleQueryImpl = async () => [];
            await db._populate_lang({ data: [] }, lang, false);
            expect(db.transCalls).toEqual([{ rw: true }]);
        });

        it('rejects missing or malformed data instead of deleting the language', async () => {
            const db = createDB();
            db.singleQueryImpl = async () => [{ id: 1 }];
            await expect(db._populate_lang({}, lang, false)).rejects.toThrow('Invalid language pack data');
            expect(db.transCalls).toEqual([]);
            expect(db.execCalls).toEqual([]);
        });

        it('clears old relations and fts rows for every imported batch', async () => {
            const db = createDB();
            db.fts_table = 'fts5';
            db.singleQueryImpl = async () => [{ id: 2 }];
            db._import_batch_size = 2;
            db._add_songs = vi.fn();
            const data = [2, 4, 5].map((id) => ({ id }));

            await db._populate_lang({ data: data as any[] }, lang, false);

            const sqls = allStrings(db.execCalls);
            expect(sqls.filter((sql) => sql.includes('DELETE FROM song_source WHERE song_id IN'))).toHaveLength(2);
            expect(sqls.filter((sql) => sql.includes('DELETE FROM album_songs WHERE song_id IN'))).toHaveLength(2);
            expect(sqls.filter((sql) => sql.includes('DELETE FROM song_tags WHERE song_id IN'))).toHaveLength(2);
            expect(
                sqls.filter((sql) => sql.includes('INSERT INTO fts5') && sql.includes("SELECT 'delete'") && sql.includes('FROM songs WHERE id IN')),
            ).toHaveLength(2);
        });
    });

    describe('_initialize_db', () => {
        it('recreates the database when the version is missing or mismatched', async () => {
            const db = createDB();
            db.singleQueryImpl = async (cmd) => (cmd.includes('SELECT version') ? [{ version: 1 }] : []);
            db._recreate_db = vi.fn(async () => {});

            await db._initialize_db();

            expect(db._recreate_db).toHaveBeenCalledTimes(1);
        });

        it('fails over to on_dbload_fail if recreating during version check fails', async () => {
            const db = createDB();
            db.singleQueryImpl = async (cmd) => (cmd.includes('SELECT version') ? [{ version: 50 }, { version: 50 }] : [{ x: 1 }]);
            // Force rows length != 1 via the version query
            db.singleQueryImpl = async (cmd) => (cmd.includes('SELECT version') ? [{ version: 50 }, { version: 48 }] : []);
            db._recreate_db = vi.fn(async () => {
                throw new Error('recreate broke');
            });
            const failSpy = vi.fn();
            db.on_dbload_fail = vi.fn(async () => {
                failSpy();
            });

            await db._initialize_db();

            expect(db._recreate_db).toHaveBeenCalledTimes(1);
            expect(failSpy).toHaveBeenCalledTimes(1);
        });

        it('recreates when the songs table is empty', async () => {
            const db = createDB();
            db.singleQueryImpl = async (cmd) => {
                if (cmd.includes('SELECT version')) return [{ version: 50 }];
                if (cmd.includes('SELECT 1 FROM songs')) return [];
                return [];
            };
            db._recreate_db = vi.fn(async () => {});

            await db._initialize_db();

            expect(db._recreate_db).toHaveBeenCalledTimes(1);
        });

        it('detects fts4 or fts5 tables when fts is enabled', async () => {
            for (const scenario of ['fts4-only', 'fts5-only', 'both'] as const) {
                const db = createDB();
                db.ftsFlag = true;
                db.singleQueryImpl = async (cmd) => {
                    if (cmd.includes('SELECT version')) return [{ version: 50 }];
                    if (cmd.includes('SELECT 1 FROM songs')) return [{ 1: 1 }];
                    if (cmd.includes('SELECT 1 FROM fts4')) {
                        if (scenario === 'fts5-only') throw new Error('no fts4');
                        return [{ 1: 1 }];
                    }
                    if (cmd.includes('SELECT 1 FROM fts5')) {
                        if (scenario === 'fts4-only') throw new Error('no fts5');
                        return [{ 1: 1 }];
                    }
                    return [];
                };

                await db._initialize_db();

                if (scenario === 'fts4-only') expect(db.fts_table).toBe('fts4');
                else expect(db.fts_table).toBe('fts5');
            }
        });

        it('leaves fts undefined when fts probing fails completely', async () => {
            const db = createDB();
            db.ftsFlag = true;
            db.singleQueryImpl = async (cmd) => {
                if (cmd.includes('SELECT version')) return [{ version: 50 }];
                if (cmd.includes('SELECT 1 FROM songs')) return [{ 1: 1 }];
                throw new Error('no fts');
            };
            await db._initialize_db();
            expect(db.fts_table).toBeUndefined();
        });

        it('handles missing table errors quietly and other errors loudly', async () => {
            const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
            const db = createDB();
            db.singleQueryImpl = async () => {
                throw new Error('no such table: version');
            };
            db._recreate_db = vi.fn(async () => {});
            await db._initialize_db();
            expect(errorSpy).not.toHaveBeenCalled();

            const db2 = createDB();
            db2.singleQueryImpl = async () => {
                throw new Error('disk corrupt');
            };
            db2._recreate_db = vi.fn(async () => {});
            await db2._initialize_db();
            expect(errorSpy).toHaveBeenCalledWith(expect.any(Error));
        });
    });

    describe('metadata queries', () => {
        it('searches sources with and without length threshold and language filter', async () => {
            const db = createDB();
            db.singleQueryImpl = async () => [];
            await db.search_meta_sources('ab', '');
            expect(db.singleQueryCalls[0].cmd).toContain('abbreviation LIKE ?');
            expect(db.singleQueryCalls[0].cmd).not.toContain('searchdata LIKE');
            expect(db.singleQueryCalls[0].cmd).toContain('AND lang IN (SELECT DISTINCT lang FROM songs)');
            expect(db.singleQueryCalls[0].vars).toEqual(['ab%']);

            await db.search_meta_sources('abc', 'en');
            expect(db.singleQueryCalls[1].cmd).toContain('searchdata LIKE ? OR searchdata LIKE ?');
            expect(db.singleQueryCalls[1].cmd).toContain('AND lang = ?');
            expect(db.singleQueryCalls[1].vars).toEqual(['abc%', 'abc%', '% abc%', 'en']);
        });

        it('searches albums and parses their data', async () => {
            const db = createDB();
            db.singleQueryImpl = async () => [{ data: JSON.stringify({ id: 1, title: 'Album' }) }];

            await expect(db.search_meta_albums('wor', '')).resolves.toEqual([{ id: 1, title: 'Album' }]);
            expect(db.singleQueryCalls[0].cmd).toContain('AND lang IN (SELECT DISTINCT lang FROM songs)');
            await db.search_meta_albums('wor', 'en');
            expect(db.singleQueryCalls[1].cmd).toContain('AND lang = ?');
            expect(db.singleQueryCalls[1].vars).toEqual(['wor%', '% wor%', 'en']);
        });

        it('_search_meta combines albums and sources based on search length', async () => {
            const db = createDB();
            db.search_meta_albums = vi.fn(async () => [{ id: 1 } as any]);
            db.search_meta_sources = vi.fn(async () => [{ id: 2 } as any]);

            const longSearch = await db._search_meta({ search: 'worship', lang: 'en', order_by: 'default', advanced_tags: {} });
            expect(db.search_meta_albums).toHaveBeenCalledWith('worship', 'en');
            expect(longSearch).toEqual({ albums: [{ id: 1 }], sources: [{ id: 2 }] });

            const shortSearch = await db._search_meta({ search: 'wo', order_by: 'default', advanced_tags: {} });
            expect(db.search_meta_sources).toHaveBeenLastCalledWith('wo', '');
            expect(shortSearch.albums).toEqual([]);
        });

        it('handle_returned_songs parses json fields and keeps empty values', () => {
            const db = createDB();
            const rows = [
                {
                    id: 1,
                    alternative_titles: '["A"]',
                    related_songs: '[1]',
                    info: '{"a":1}',
                    files: '[{"type":"mp3"}]',
                },
                { id: 2, alternative_titles: '' },
            ] as any[];
            const result = db.handle_returned_songs(rows);
            expect(result[0].alternative_titles).toEqual(['A']);
            expect((result[0] as any).files).toEqual([{ type: 'mp3' }]);
            expect(result[1].alternative_titles).toBe('');
        });
    });

    describe('get_song', () => {
        it('returns null for falsy id', async () => {
            const db = createDB();
            await expect(db.get_song(0)).resolves.toBeNull();
            expect(db.singleQueryCalls).toHaveLength(0);
        });

        it('returns null for missing song without fallback', async () => {
            const db = createDB();
            db.singleQueryImpl = async () => [];
            await expect(db.get_song(5, false)).resolves.toBeNull();
            expect(db.singleQueryCalls).toHaveLength(4);
        });

        it('loads song rows and parses sources, tags and albums', async () => {
            const db = createDB();
            db.singleQueryImpl = async (cmd) => {
                if (cmd.includes('FROM songs WHERE id')) {
                    return [
                        {
                            id: 5,
                            title: 'Song',
                            alternative_titles: '["Alt"]',
                            related_songs: '[]',
                            info: '{}',
                            files: '[]',
                        },
                    ];
                }
                if (cmd.includes('FROM song_source')) return [{ id: 2, name: 'Source' }];
                if (cmd.includes('FROM album_songs')) return [{ song_id: 5, album_id: 3, album: JSON.stringify({ id: 3, title: 'Album' }) }];
                if (cmd.includes('FROM song_tags')) return [{ tag_id: 8 }, { tag_id: 9 }];
                return [];
            };

            const song = await db.get_song(5, false);

            expect(song).toMatchObject({
                id: 5,
                title: 'Song',
                alternative_titles: ['Alt'],
                sources: [{ id: 2, name: 'Source' }],
                tags: [8, 9],
                albums: [{ song_id: 5, album_id: 3, album: { id: 3, title: 'Album' } }],
            });
        });

        it('records usage stats when ajax fallback is enabled and song exists', async () => {
            const db = createDB();
            db.singleQueryImpl = async (cmd) => {
                if (cmd.includes('FROM songs WHERE id')) return [{ id: 5, title: 'Song' }];
                return [];
            };

            const song = await db.get_song(5, true);

            expect(song?.id).toBe(5);
            expect(db.transCalls).toEqual([{ rw: true }]);
            expect(db.execCalls[0][0][0]).toContain('INSERT OR IGNORE INTO usage_stat');
            expect(db.execCalls[0][0][1][0]).toBe(5);
            expect(db.execCalls[0][1][0]).toContain('UPDATE usage_stat');
        });

        it('refreshes missing songs from the online database when fallback is enabled', async () => {
            const db = createDB();
            db.singleQueryImpl = async () => [];
            db.refresh_song_from_db = vi.fn(async (id: number) => ({ id, title: 'Fetched' }) as Song);

            const song = await db.get_song(7, true);

            expect(db.refresh_song_from_db).toHaveBeenCalledWith(7);
            expect(song).toEqual({ id: 7, title: 'Fetched' });
            expect(db.transCalls).toEqual([{ rw: true }]);
        });
    });

    describe('_prepare_query', () => {
        it('handles default ordering for search, source, album and blank queries', () => {
            const db = createDB();

            const search = db._prepare_query({ search: 'grace', order_by: 'default', advanced_tags: {} });
            expect(search.order_by).toContain('( songs.search_title LIKE ?');
            expect(search.order_by).toContain('sort_title ASC, title ASC');
            expect(search.order_params).toEqual(['grace%', '%"grace%']);

            const source = db._prepare_query({ search: '', order_by: 'default', source_id: '2,3', advanced_tags: {} });
            expect(source.order_by).toContain('song_source.number IS NULL');
            expect(source.where).toContain('song_source_info_id  IN (?,?)');
            expect(source.params).toEqual(['2', '3']);

            const album = db._prepare_query({ search: '', order_by: 'default', album_id: '4,5', advanced_tags: {} });
            expect(album.order_by).toContain('album_songs.track ASC');
            expect(album.where).toContain('album_songs.album_id  IN (?,?)');
            expect(album.params).toEqual(['4', '5', '4', '5']);

            const blank = db._prepare_query({ search: '', order_by: 'default', advanced_tags: {} });
            expect(blank.order_by).toContain('song_usage DESC');
        });

        it('handles non-default ordering with special song number ordering', () => {
            const db = createDB();
            const q = db._prepare_query({ search: '', order_by: 'song_source.number asc', advanced_tags: {} });
            expect(q.order_by).toContain('song_source.number asc,sort_title ASC');
            expect(q.where).toContain('AND song_source.number');

            const plain = db._prepare_query({ search: 'abc', order_by: 'rating DESC', advanced_tags: {} });
            expect(plain.order_by).toBe('rating DESC');
        });

        it('handles searching by song ids', () => {
            const db = createDB();
            db.fts_table = 'fts5';
            const q = db._prepare_query({ search: 'i12, i34 ', order_by: 'default', has_chord: 1, advanced_tags: {} });
            expect(q.where).toContain('AND songs.id IN (?,?)');
            expect(q.params).toEqual(['12', '34']);
            expect(q.fallback_fetch).toEqual(['12', '34']);
            // filters are cleared when searching by specific ids
            expect(q.where).not.toContain('has_chord');
        });

        it('handles wildcard text searches with fts4, fts5 and no fts', () => {
            const db = createDB();

            const fts4 = db._prepare_query({ search: 'gra*ce', order_by: 'default', advanced_tags: {} });
            db.fts_table = 'fts4';
            const withFts4 = db._prepare_query({ search: 'gra*ce', order_by: 'default', advanced_tags: {} });
            expect(fts4.order_by).toContain('( songs.search_title LIKE ?');
            expect(fts4.order_params).toEqual(['gra%ce%', '%"gra%ce%']);
            expect(withFts4.from).toContain('JOIN fts4 AS fts');
            expect(withFts4.where).toContain('fts.fts4 MATCH ?');
            expect(withFts4.params).toEqual(['"gra*ce*"']);

            db.fts_table = 'fts5';
            const withFts5 = db._prepare_query({ search: 'gra*ce', order_by: 'default', advanced_tags: {} });
            expect(withFts5.from).toContain('JOIN fts5 AS fts');
            expect(withFts5.where).toContain('fts.fts5 MATCH ?');
            expect(withFts5.params).toEqual(['"gra"* "ce"* ""']);

            db.fts_table = undefined;
            const noFts = db._prepare_query({ search: 'grace', order_by: 'rating DESC', advanced_tags: {} });
            expect(noFts.where).toContain('songs.search_trash'.replace('trash', 'text') + ' LIKE ?');
            expect(noFts.where).toContain('songs.search_title LIKE ?');
            expect(noFts.params).toEqual(['%grace%', '%grace%', '%grace%', '%grace%']);
        });

        it('handles song number search', () => {
            const db = createDB();
            const q = db._prepare_query({ search: '123', order_by: 'default', advanced_tags: {} });
            expect(q.where).toContain('SELECT song_id FROM song_source WHERE number = ?');
            expect(q.params).toEqual(['123']);
            expect(q.order_by).toContain('sort_title ASC, title ASC');
        });

        it('handles joins for special order_by prefixes and sort_title de-duplication', () => {
            const db = createDB();
            expect(db._prepare_query({ search: '', order_by: 'album_songs.track ASC', advanced_tags: {} }).from).toContain('JOIN album_songs');
            expect(db._prepare_query({ search: '', order_by: 'song_source.number DESC', advanced_tags: {} }).from).toContain('AS song_source');
            expect(db._prepare_query({ search: '', order_by: 'usage_stat.last_view DESC', advanced_tags: {} }).from).toContain('JOIN usage_stat');
            const sortTitle = db._prepare_query({ search: '', order_by: 'sort_title DESC', advanced_tags: {} });
            expect(sortTitle.from).toBe('FROM songs');
            expect(sortTitle.order_by).toBe('sort_title DESC, title DESC');
        });

        it('handles advanced tags, album/source filters and generic filters', () => {
            const db = createDB();
            const q = db._prepare_query({
                search: '',
                order_by: 'rating DESC',
                lang: 'en',
                songkey: 'C',
                has_chord: 1,
                has_mp3: undefined,
                advanced_tags: { 5: 1, 6: 0 },
                album_id: '1',
                source_id: '2',
            });
            expect(q.where).toContain('EXISTS ( SELECT 1 FROM song_tags WHERE song_id = songs.id AND tag_id = ? )');
            expect(q.where).toContain('NOT EXISTS ( SELECT 1 FROM song_tags WHERE song_id = songs.id AND tag_id = ? )');
            expect(q.where).toContain('SELECT song_id FROM album_songs WHERE album_id');
            expect(q.where).toContain('SELECT song_id FROM song_source WHERE song_source_info_id');
            expect(q.where).toContain('AND LOWER(songkey)=?');
            expect(q.where).toContain('AND lang=?');
            expect(q.where).not.toContain('has_mp3');
            expect(q.params).toEqual(['5', '6', '1', '2', 'en', 'c', 1]);

            const hQuery = db._prepare_query({ search: '', order_by: 'default', advanced_tags: {}, songkey: 'H' });
            expect(hQuery.params).toEqual(['b']);
            const hbQuery = db._prepare_query({ search: '', order_by: 'default', advanced_tags: {}, songkey: 'Hb' });
            expect(hbQuery.params).toEqual(['bb']);
        });

        it('sanitises unsafe order_by expressions and ignores unknown filter keys', () => {
            const db = createDB();
            const q = db._prepare_query({
                search: '',
                order_by: 'title;DROP TABLE songs;--',
                advanced_tags: {},
                foo: 'bar',
            } as any);
            expect(q.order_by).toContain('song_usage DESC');
            expect(q.order_by).not.toContain('DROP');
            expect(q.where).not.toContain('foo');
        });

        it('rejects invalid parameter types', () => {
            const db = createDB();
            expect(() =>
                db._prepare_query({
                    search: '',
                    order_by: 'rating DESC',
                    advanced_tags: {},
                    lang: { bad: true } as any,
                }),
            ).toThrow('Invalid type for add_item');
        });
    });

    describe('searching and fetching songs', () => {
        it('_get_total returns total from query', async () => {
            const db = createDB();
            db.singleQueryImpl = async () => [{ total: 42 }];
            const q = { from: 'FROM songs', where: '1=1', params: [] };
            await expect(db._get_total(q)).resolves.toBe(42);
            expect(db.singleQueryCalls[0].cmd).toContain('SELECT COUNT(*) AS total FROM songs WHERE 1=1');
        });

        it('_run_search returns parsed rows with limit and params', async () => {
            const db = createDB();
            db.singleQueryImpl = async () => [{ id: 1, title: 'Song' }];
            const q = {
                from: 'FROM songs',
                where: '1=1',
                params: ['a'],
                order_by: 'sort_title',
                order_params: ['b'],
                fallback_fetch: [],
            };
            const result = await db._run_search(q, { start: 10, size: 20 });
            expect(result.data).toEqual([{ id: 1, title: 'Song' }]);
            expect(db.singleQueryCalls[0].cmd).toContain('LIMIT 10,20');
            expect(db.singleQueryCalls[0].vars).toEqual(['a', 'b']);
        });

        it('_run_search falls back to online refresh when id search has no rows', async () => {
            const db = createDB();
            db.singleQueryImpl = async () => [];
            db.refresh_songs_from_db = vi.fn(async () => [null, { id: 2, title: 'Two' } as Song]);
            const q = {
                from: 'FROM songs',
                where: '1=1',
                params: [],
                order_by: 'sort_title',
                order_params: [],
                fallback_fetch: ['1', '2'],
            };
            const result = await db._run_search(q, { start: 0, size: 10 });
            expect(db.refresh_songs_from_db).toHaveBeenCalledWith([1, 2]);
            expect(result).toEqual({ data: [{ id: 2, title: 'Two' }] });

            const emptyFallback = await db._run_search({ ...q, fallback_fetch: [] }, { start: 0, size: 10 });
            expect(emptyFallback).toEqual({ data: [] });
        });

        it('_get_songs returns rows and supports fallback loading of missing ids', async () => {
            const db = createDB();
            db.singleQueryImpl = async () => [{ id: 1, title: 'One' }];
            await expect(db._get_songs([1])).resolves.toEqual([{ id: 1, title: 'One' }]);

            // Partial result without ajax fallback returns what exists
            await expect(db._get_songs([1, 2], false)).resolves.toEqual([{ id: 1, title: 'One' }]);

            db.refresh_songs_from_db = vi.fn(async () => []);
            let calls = 0;
            db.singleQueryImpl = async () => {
                calls++;
                return calls === 1
                    ? [{ id: 1, title: 'One' }]
                    : [
                          { id: 1, title: 'One' },
                          { id: 2, title: 'Two' },
                      ];
            };
            const results = await db._get_songs([1, 2], true);
            expect(db.refresh_songs_from_db).toHaveBeenCalledWith([2]);
            expect(results).toEqual([
                { id: 1, title: 'One' },
                { id: 2, title: 'Two' },
            ]);
        });

        it('set_favourite, get_tag_counts, get_song_sources and kill_db delegate to queries', async () => {
            const db = createDB();
            db.singleQueryImpl = async (cmd) => {
                if (cmd.includes('FROM song_tags')) {
                    return [
                        { tag_id: 1, total: 5 },
                        { tag_id: 2, total: 3 },
                    ];
                }
                if (cmd.includes('FROM song_source_info')) return [{ id: 1, name: 'Source' }];
                return [];
            };

            await db.set_favourite(7, 1);
            expect(db.singleQueryCalls[0]).toMatchObject({
                cmd: 'UPDATE songs SET favourite = ? WHERE id = ?',
                vars: [1, 7],
                rw: true,
            });

            await expect(db.get_tag_counts()).resolves.toEqual({ 1: 5, 2: 3 });
            await expect(db.get_tag_counts(true)).resolves.toEqual({ 1: 5, 2: 3 });
            expect(db.singleQueryCalls[2].cmd).toBe(
                'SELECT song_tags.tag_id AS tag_id, COUNT(*) AS total FROM song_tags JOIN songs ON songs.id = song_tags.song_id WHERE songs.has_quality_mp3s = 1 GROUP BY song_tags.tag_id',
            );
            await expect(db.get_song_sources()).resolves.toEqual([{ id: 1, name: 'Source' }]);

            await db.kill_db();
            expect(db.transCalls).toEqual([{ rw: true }]);
            expect(db.execCalls[0]).toEqual([['drop table if exists version'], ['drop table if exists songs']]);
        });
    });
});
