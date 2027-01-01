import type { Page } from '@playwright/test';
import { readFileSync } from 'fs';
import path from 'path';

/**
 * Serves the production API and database dumps that the app expects from a
 * local fixture copy so browser tests don't depend on the live server being
 * reachable from CI.
 */

type CompressedSong = Record<string, unknown>;

let cached_backend: ReturnType<typeof load_backend> | undefined;

function decompress_keys(value: unknown, key_map: Map<string, string>): unknown {
    if (Array.isArray(value)) return value.map((item) => decompress_keys(item, key_map));
    if (value && typeof value === 'object') {
        const result: Record<string, unknown> = {};
        for (const [key, item] of Object.entries(value)) {
            result[key_map.get(key) ?? key] = decompress_keys(item, key_map);
        }
        return result;
    }
    return value;
}

function load_backend() {
    const fixtures_dir = path.resolve(process.cwd(), 'spec/fixtures');
    const read_json = (name: string) => JSON.parse(readFileSync(path.join(fixtures_dir, name), 'utf8'));

    const key_entries = JSON.parse(readFileSync(path.resolve(process.cwd(), 'compressed-key-map.json'), 'utf8')) as [string, string][];
    const key_map = new Map(key_entries);

    const index = read_json('db.index.json');
    const dbmeta = read_json('db.dbmeta.json');
    const smeta = read_json('db.smeta.json');
    const langpacks: Record<string, CompressedSong[]> = {
        en: read_json('db.en.json').data,
        tr: read_json('db.tr.json').data,
        ru: read_json('db.ru.json').data,
    };

    const raw_songs = new Map<number, CompressedSong>();
    for (const songs of Object.values(langpacks)) {
        for (const song of songs) {
            raw_songs.set(Number(song.i), song);
        }
    }

    const get_song = (id: number): Record<string, unknown> | undefined => {
        const raw = raw_songs.get(id);
        return raw ? (decompress_keys(raw, key_map) as Record<string, unknown>) : undefined;
    };

    const get_songs = (ids: number[]): Record<string, unknown>[] => ids.map((id) => get_song(id)).filter((song): song is Record<string, unknown> => !!song);

    return { index, dbmeta, smeta, langpacks, get_song, get_songs };
}

function backend() {
    if (!cached_backend) cached_backend = load_backend();
    return cached_backend;
}

export async function setup_local_backend(page: Page): Promise<void> {
    await page.route(
        (url) => !['localhost', '127.0.0.1'].includes(url.hostname),
        async (route) => {
            const request = route.request();
            const url = new URL(request.url());
            const cors_headers = {
                'access-control-allow-origin': '*',
                'access-control-allow-methods': 'GET, POST, OPTIONS',
                'access-control-allow-headers': '*',
            };

            if (request.method() === 'OPTIONS') {
                await route.fulfill({ status: 204, headers: cors_headers });
                return;
            }

            const fulfill_json = (body: unknown) =>
                route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    headers: cors_headers,
                    body: JSON.stringify(body),
                });

            const data = backend();

            try {
                if (url.pathname === '/db2/db.index.json') {
                    await fulfill_json(data.index);
                } else if (url.pathname === '/db2/db.dbmeta.json') {
                    await fulfill_json(data.dbmeta);
                } else if (url.pathname === '/db2/db.smeta.json') {
                    await fulfill_json(data.smeta);
                } else if (url.pathname === '/db2/smeta/tag_mappings.json') {
                    await fulfill_json(data.smeta.tag_mappings ?? {});
                } else if (/^\/db2\/smeta\/[^/]+\.json$/.test(url.pathname)) {
                    await fulfill_json({ tag_groups: data.smeta.tag_groups ?? {}, tags: data.smeta.tags ?? {} });
                } else if (url.pathname === '/db2/index/base.json') {
                    const base = Object.fromEntries(
                        Object.entries(data.index as Record<string, Record<string, unknown>>).map(([lang, info]) => [
                            lang,
                            {
                                count: info.count,
                                ...(info.quality_mp3_count !== undefined ? { quality_mp3_count: info.quality_mp3_count } : {}),
                                ...(info.size !== undefined ? { size: info.size } : {}),
                            },
                        ]),
                    );
                    await fulfill_json(base);
                } else if (/^\/db2\/index\/[^/]+\.json$/.test(url.pathname)) {
                    const localized = Object.fromEntries(
                        Object.entries(data.index as Record<string, Record<string, unknown>>).map(([lang, info]) => [lang, { name: info.name ?? {} }]),
                    );
                    await fulfill_json(localized);
                } else if (url.pathname === '/db2/db.sources.json') {
                    await fulfill_json({ song_source_info: data.dbmeta.song_source_info });
                } else if (/^\/db2\/db\.[a-z-]+\.json$/.test(url.pathname)) {
                    const lang = url.pathname.slice('/db2/db.'.length, -'.json'.length);
                    const songs = data.langpacks[lang];
                    if (songs) await fulfill_json({ data: songs });
                    else await route.fulfill({ status: 404, headers: cors_headers });
                } else if (url.pathname === '/api/get') {
                    const id = Number(url.searchParams.get('id'));
                    const song = Number.isFinite(id) ? data.get_song(id) : undefined;
                    await fulfill_json(song ? { success: true, data: song } : {});
                } else if (url.pathname === '/api/grid') {
                    if (url.searchParams.get('pager_only') === '1') {
                        await fulfill_json({ total: data.dbmeta.albums.length });
                        return;
                    }

                    let filters: { id?: number[]; lang?: string } = {};
                    try {
                        filters = JSON.parse(url.searchParams.get('filters') ?? '{}');
                    } catch {
                        filters = {};
                    }

                    let songs: Record<string, unknown>[];
                    if (Array.isArray(filters.id)) {
                        songs = data.get_songs(filters.id.map(Number));
                    } else if (filters.lang) {
                        const langs = String(filters.lang).split(',');
                        const raw_songs = langs.flatMap((lang) => data.langpacks[lang] ?? []).slice(0, 20);
                        songs = raw_songs.map((song) => data.get_song(Number(song.i))).filter((song): song is Record<string, unknown> => !!song);
                    } else {
                        const song = data.get_song(1);
                        songs = song ? [song] : [];
                    }

                    await fulfill_json({ success: true, data: songs, total: songs.length });
                } else if (url.pathname === '/api/app/search_meta') {
                    await fulfill_json({
                        success: true,
                        albums: data.dbmeta.albums.slice(0, 2),
                        sources: data.dbmeta.song_source_info.filter((source: { abbreviation?: string }) => !!source.abbreviation).slice(0, 2),
                    });
                } else if (url.pathname.startsWith('/api/event/add/')) {
                    await fulfill_json({ completed: [] });
                } else if (url.pathname.startsWith('/api/')) {
                    await fulfill_json({ success: true });
                } else {
                    await route.fulfill({ status: 404, headers: cors_headers });
                }
            } catch (e) {
                console.error('Failed to serve local test backend response for', url.href, e);
                await route.fulfill({ status: 500, headers: cors_headers });
            }
        },
    );

    await page.routeWebSocket(
        (url) => !['localhost', '127.0.0.1'].includes(url.hostname),
        (ws) => {
            void ws.close();
        },
    );
}
