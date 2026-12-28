// TODO: Only build this file if we are in a non-phonegap build

import * as Comlink from 'comlink';
import * as wa_sqlite_package from '../../wa-sqlite/package.json';
import { type FavouriteDB } from '../favourite-db';
import type { Song } from '../song';
import { type LangPackResponse } from './offline-common';
import { OfflineSQLiteDB, type BindParams, type ExecFunction } from './offline-sqlite';
import { SQL } from './offline-sqlite-sql';
import type { SQLiteWorker } from './offline-sqlite-wasm.worker';

import { disable_browser_sqlite, supports_browser_sqlite } from './offline-support';

export { supports_browser_sqlite };

// Try loading and opening via worker process the sqlite database. This should
// only ever happen once in the app. If there was a load error then it may
// hang, meaning you should likely race this response against a timeout which
// will fallback to online db in case of a load error.
type SQLiteRemoteWorker = Comlink.Remote<SQLiteWorker>;
let db: Promise<SQLiteRemoteWorker> | undefined;
export const try_load_sqlite_wasm = async (): Promise<SQLiteRemoteWorker> => {
    if (!db) {
        const start = Date.now();
        const pending = (async () => {
            // I've tried writing spec tests for this as it's a key part of the program, and with @vitest/web-worker it
            // loads but Commlink doesn't want to work and even if it does the startup process hangs.
            const worker = new Worker(new URL('./offline-sqlite-wasm.worker.ts', import.meta.url), { type: 'module' });
            const obj = Comlink.wrap<SQLiteWorker>(worker);
            await obj.startup();
            return obj;
        })();
        db = pending;
        try {
            await pending;
            console.log('startup for wasm completed after', Date.now() - start, 'ms');
        } catch (e) {
            if (db === pending) db = undefined;
            disable_browser_sqlite();
            throw e;
        }
    }

    return db;
};

/* WASM SQLite3 implementation of the song database. With the obsoletion of
 * WebSQL this is the best route still available to us, and seems to be
 * generally performant and portable.
 *
 * Queries in the SQL worker thread run synchronously so if you have a
 * long-running query it will block the others; however they won't block the
 * UI.
 */
export class OfflineWASMDB extends OfflineSQLiteDB {
    _offline_type = 'wa-sqlite';
    _last_update_key = 'sqlite-wasm-update';

    private db: SQLiteRemoteWorker;

    constructor(favorite_db: FavouriteDB, db: SQLiteRemoteWorker) {
        super(favorite_db);
        this.db = db;
    }

    get_version_string(): string {
        let text = super.get_version_string();
        text += ` (WASM version ${wa_sqlite_package.version})`;
        return text;
    }

    _should_try_fts(): boolean {
        return false;
    }

    // Because of message passing overhead we want to use big batches. But we
    // also want to show progress to the end-user so we need somewhat smaller
    // chunks too.
    _import_batch_size = 500;

    serialized_txns = Promise.resolve();

    // All access to the worker connection goes through one queue. Reads must
    // wait for an in-progress write transaction and writes must not run inside
    // an unrelated import transaction (where they could be rolled back).
    private _serialize<T>(task: () => Promise<T>): Promise<T> {
        const result = this.serialized_txns.then(task, task);
        this.serialized_txns = result.then(
            () => undefined,
            () => undefined,
        );
        return result;
    }

    async trans(callback: (exec: ExecFunction) => Promise<void>, rw: boolean): Promise<void> {
        if (rw) {
            return this._serialize(async () => {
                //console.error('begin rw txn', callback);
                try {
                    await this.db.exec('BEGIN');
                } catch (err) {
                    console.error('BEGIN failed, ignoring', err);
                    throw err;
                }
                try {
                    // In WebSQL we cannot use promises, but _exec here creates
                    // promises. So we need to collect them and wait for them
                    // all to finish successfully, and pray that they execute
                    // in parallel correctly.
                    const promises: Promise<unknown[]>[] = [];
                    const execWrapper = ((...args: [string, BindParams?]) => {
                        promises.push(this.db.exec(...(args as Parameters<SQLiteWorker['exec']>)));
                    }) as ExecFunction;
                    const res = await callback(execWrapper);
                    await Promise.all(promises);
                    //console.error('end rw txn', callback);
                    await this.db.exec('COMMIT');
                    return res;
                } catch (err) {
                    console.error('rollback rw txn', err);
                    await this.db.exec('ROLLBACK');
                    throw err;
                }
            });
        } else {
            return callback(this.db.exec);
        }
    }

    async single_query<T>(cmd: string, vars?: BindParams, _rw?: boolean): Promise<T[]> {
        return this._serialize(async () => {
            //console.log(cmd, vars);
            try {
                const result = await this.db.exec(cmd, vars);
                //console.log(cmd, vars, 'returned', result);
                return result as T[];
            } catch (err) {
                // A fresh database has no tables yet; this is expected during startup.
                if (!/no such table/i.test(String(err))) console.error('sql failed:', err);
                throw err;
            }
        });
    }
    single_rw_query = this.single_query;

    async _add_songs(_exec: ExecFunction, songs: Array<Record<string, unknown>>, is_compressed?: boolean): Promise<void> {
        // Run bulk imports in the worker process as a single transaction for maximal performance. For 3000 songs goes from 150s to 2s when doing like this.
        // If run from a main-thread txn with all the inserts happening individually it takes about 10s
        // Must be called from within a txn
        await this.db.add_songs(songs, !!is_compressed, this.fts_table, this.FAVOURITE_DB.get_favourites());
    }

    _cleanup_import_batch(): void {
        // The worker's add_songs clears old relational rows itself in bulk.
    }

    async add_song(song: Song): Promise<void> {
        // The worker upserts the song and replaces its relations in bulk, so
        // avoid issuing separate delete statements that could race with it.
        await this.rw_trans(async () => {
            await this._add_songs(() => {}, [song as unknown as Record<string, unknown>]);
        });
    }

    // Higher performance than the standard sqlite one - make the worker process do it in bulk
    async _populate_dbmeta(to_import: LangPackResponse): Promise<void> {
        const sources = to_import.song_source_info ?? [];
        const albums = to_import.albums ?? [];
        await this.rw_trans(async () => {
            await this.db.bulk_exec(
                SQL.add_dbmeta_sources,
                sources.map((source) => [
                    source.id,
                    source.lang ?? '',
                    source.name ?? '',
                    source.abbreviation ?? null,
                    source.searchdata ?? null,
                    source.sort_title ?? '',
                ]),
            );

            await this.db.bulk_exec(
                SQL.add_dbmeta_albums,
                albums.map((album) => [album.id, album.lang ?? '', album.searchdata ?? '', JSON.stringify(album)]),
            );
        });
    }

    async _supports_without_rowid(): Promise<boolean> {
        return true;
    }
}
