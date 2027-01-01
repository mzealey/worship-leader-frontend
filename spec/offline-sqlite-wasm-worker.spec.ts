import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import compressedMap from '../compressed-key-map.json';
import { SQL } from '../src/db/offline-sqlite-sql';

const compressedKeys = Object.fromEntries((compressedMap as [string, string][]).map(([compressed, decompressed]) => [decompressed, compressed]));

function compress(obj: Record<string, unknown>): Record<string, unknown> {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj)) result[compressedKeys[key] || key] = value;
    return result;
}

function makeSong(files: unknown[]) {
    return {
        id: 10,
        lang: 'en',
        title: 'Song',
        source_title: 'Source',
        songxml: '<verse><chord>C</chord>lyrics</verse>',
        songkey: 'C',
        capo: 2,
        alternative_titles: [],
        related_songs: [],
        info: [],
        files,
        song_usage: 1,
        rating: 0,
        real_song_usage: 1,
        song_ts: 1234,
        search_title: 'song',
        alternative_search_titles: [],
        search_text: 'lyrics',
        search_meta: '',
        sort_title: 'song',
        is_original: 0,
        copyright_restricted: 0,
        year: 2020,
        albums: [],
        sources: [],
        tags: [],
    };
}

async function loadWorker(): Promise<any> {
    vi.resetModules();
    vi.clearAllMocks();

    const exposed: any[] = [];
    vi.doMock('comlink', () => ({
        expose: vi.fn((instance: unknown) => exposed.push(instance)),
    }));
    vi.doMock('../wa-sqlite/dist/wa-sqlite.mjs', () => ({ default: vi.fn() }));
    vi.doMock('../wa-sqlite/src/examples/OPFSCoopSyncVFS', () => ({
        OPFSCoopSyncVFS: { create: vi.fn() },
    }));
    vi.doMock('../wa-sqlite/src/sqlite-api', () => ({
        SQLITE_ROW: 100,
        Factory: vi.fn(),
    }));

    await import('../src/db/offline-sqlite-wasm.worker');
    expect(exposed).toHaveLength(1);
    return exposed[0];
}

describe('offline-sqlite-wasm worker', () => {
    beforeEach(() => {
        vi.resetModules();
        vi.clearAllMocks();
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('writes has_quality_mp3s as the final songs column for shared schema compatibility', async () => {
        const worker = await loadWorker();
        const bulkExec = vi.spyOn(worker, 'bulk_exec').mockResolvedValue(undefined) as any;

        await worker.add_songs([makeSong([{ id: 101, type: 'mp3', path: '/good.mp3', quality: 'good' }])], false, undefined, {});

        const [sql, rows] = bulkExec.mock.calls[0];
        expect(sql).toBe(SQL.add_song_song);
        expect(rows).toHaveLength(1);
        expect(rows[0]).toHaveLength(28);
        expect(rows[0][27]).toBe(1);
    });

    it('computes has_quality_mp3s for compressed payloads and rejects non-quality recordings', async () => {
        const worker = await loadWorker();
        const bulkExec = vi.spyOn(worker, 'bulk_exec').mockResolvedValue(undefined) as any;

        const compressed = compress(
            makeSong([
                { id: 102, type: 'mp3', path: '/pro.mp3', quality: 'professional' },
                { id: 103, type: 'instmp3', path: '/inst.mp3', quality: 'professional' },
            ]),
        );
        await worker.add_songs([compressed], true, undefined, {});
        expect(bulkExec.mock.calls[0][1][0][27]).toBe(1);

        bulkExec.mockClear();
        await worker.add_songs([makeSong([{ id: 104, type: 'mp3', path: '/medium.mp3', quality: 'medium' }])], false, undefined, {});
        expect(bulkExec.mock.calls[0][1][0][27]).toBe(0);
    });
});
