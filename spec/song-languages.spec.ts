// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DBLangCode } from '../src/lang-types';
import { persistentStorage } from '../src/persistent-storage.es5';

vi.mock('../src/langdetect.es5', () => ({
    get_app_languages: vi.fn(),
}));
vi.mock('../src/globals', () => ({
    DB_INDEX_PATH: 'db/index',
    BUILD_TYPE: 'www',
}));

function mock_fetch_responses(responses: Record<string, unknown>) {
    return vi.fn((url: string) => {
        const data = responses[url];
        if (data === undefined) return Promise.reject(new Error(`Unexpected fetch ${url}`));
        return Promise.resolve({ json: () => Promise.resolve(data) });
    });
}

describe('song-languages', () => {
    let songLanguagesMod: typeof import('../src/song-languages');
    let getAppLanguagesMock: any;
    let fetchMock: ReturnType<typeof vi.fn>;

    beforeEach(async () => {
        vi.resetModules();
        persistentStorage.clear();

        fetchMock = vi.fn();
        vi.stubGlobal('fetch', fetchMock);

        const ld = await import('../src/langdetect.es5');
        getAppLanguagesMock = ld.get_app_languages;

        songLanguagesMod = await import('../src/song-languages');
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        document.body.innerHTML = '';
    });

    describe('refresh_song_languages', () => {
        it('merges server base counts, localized names and bundled fallback names', async () => {
            fetchMock = mock_fetch_responses({
                'db/index/base.json': {
                    en: { count: 10, quality_mp3_count: 3, size: 100 },
                    fr: { count: 5 },
                    zz: { count: 1 },
                },
                'db/index/en.json': {
                    en: { name: { en: 'Server English' } },
                    fr: { name: { en: 'Server French' } },
                    zz: { name: {} },
                },
            });
            vi.stubGlobal('fetch', fetchMock);

            const result = await songLanguagesMod.refresh_song_languages();

            expect(fetchMock).toHaveBeenCalledWith('db/index/base.json', expect.anything());
            expect(fetchMock).toHaveBeenCalledWith('db/index/en.json', expect.anything());
            expect(result['en' as DBLangCode]).toEqual({ count: 10, quality_mp3_count: 3, size: 100, name: { en: 'Server English' } });
            expect(result['fr' as DBLangCode]).toEqual({ count: 5, name: { en: 'Server French' } });
            expect(result['zz' as DBLangCode]).toEqual({ count: 1 });
            expect(persistentStorage.getObj('song-languages-v2-en')).toEqual(result);
        });

        it('uses the bundled dictionary when the localized server file omits a language name', async () => {
            fetchMock = mock_fetch_responses({
                'db/index/base.json': { de: { count: 4 }, mg: { count: 2 } },
                'db/index/en.json': { de: { name: {} } },
            });
            vi.stubGlobal('fetch', fetchMock);

            const result = await songLanguagesMod.refresh_song_languages();

            expect(result['de' as DBLangCode].name).toEqual({ en: 'German' });
            expect(result['mg' as DBLangCode].name).toEqual({ en: 'Malagasy' });
        });

        it('uses a locale-matching embedded payload without fetching', async () => {
            const embedded = { en: { count: 7, name: { en: 'Embedded English' } } };
            document.body.innerHTML = `<script id="json-song_lang_db" data-locale="en" type="application/json">${JSON.stringify(embedded)}</script>`;

            const result = await songLanguagesMod.refresh_song_languages();

            expect(fetchMock).not.toHaveBeenCalled();
            expect(result).toEqual(embedded);
            expect(persistentStorage.getObj('song-languages-v2-en')).toEqual(embedded);
        });

        it('ignores an embedded payload for a different UI locale', async () => {
            const embedded = { en: { count: 7, name: { en: 'Embedded Turkish' } } };
            document.body.innerHTML = `<script id="json-song_lang_db" data-locale="tr" type="application/json">${JSON.stringify(embedded)}</script>`;
            fetchMock = mock_fetch_responses({
                'db/index/base.json': { en: { count: 1 } },
                'db/index/en.json': { en: { name: { en: 'Fetched' } } },
            });
            vi.stubGlobal('fetch', fetchMock);

            const result = await songLanguagesMod.refresh_song_languages();

            expect(fetchMock).toHaveBeenCalled();
            expect(result['en' as DBLangCode].name).toEqual({ en: 'Fetched' });
        });

        it('refreshes the cached language list after an hour', async () => {
            let now = 1_000;
            const now_spy = vi.spyOn(Date, 'now').mockImplementation(() => now);
            fetchMock = mock_fetch_responses({
                'db/index/base.json': { en: { count: 1 } },
                'db/index/en.json': { en: { name: { en: 'English' } } },
            });
            vi.stubGlobal('fetch', fetchMock);
            try {
                await songLanguagesMod.refresh_song_languages();
                await songLanguagesMod.refresh_song_languages();
                expect(fetchMock).toHaveBeenCalledTimes(2);

                now += 3600 * 1000 + 1;
                await songLanguagesMod.refresh_song_languages();
                expect(fetchMock).toHaveBeenCalledTimes(4);
            } finally {
                now_spy.mockRestore();
            }
        });

        it('fetches and caches names per UI locale', async () => {
            const runtime = await import('../src/i18n/runtime');
            const i18n = runtime.i18n;
            fetchMock.mockImplementation((url: string) => {
                const data = url === 'db/index/tr.json' ? { en: { name: { tr: 'İngilizce' } } } : url === 'db/index/base.json' ? { en: { count: 3 } } : {};
                return Promise.resolve({ json: () => Promise.resolve(data) });
            });
            vi.stubGlobal('fetch', fetchMock);
            i18n.loadAndActivate({ locale: 'tr', messages: {} });

            const result = await songLanguagesMod.refresh_song_languages();

            expect(fetchMock).toHaveBeenCalledWith('db/index/tr.json', expect.anything());
            expect(result['en' as DBLangCode]).toEqual({ count: 3, name: { tr: 'İngilizce' } });
            expect(songLanguagesMod.song_language_translations()).toEqual(result);
        });
    });

    describe('load_song_languages', () => {
        it('loads from persistentStorage on first call', async () => {
            const mockData = { fr: { count: 5 } };
            persistentStorage.setObj('song-languages-v2-en', mockData);

            const result = songLanguagesMod.load_song_languages(true);

            expect(result).toEqual(mockData);
            expect(fetchMock).not.toHaveBeenCalled();
        });

        it('returns promise if no_wait is false (or undefined)', async () => {
            const mockData = { fr: { count: 5 } };
            persistentStorage.setObj('song-languages-v2-en', mockData);

            const result = await songLanguagesMod.load_song_languages();
            expect(result).toEqual(mockData);
        });

        it('refreshes if storage is empty', async () => {
            fetchMock = mock_fetch_responses({
                'db/index/base.json': { de: { count: 1 } },
                'db/index/en.json': {},
            });
            vi.stubGlobal('fetch', fetchMock);

            const result = await songLanguagesMod.load_song_languages();
            expect(fetchMock).toHaveBeenCalled();
            expect(result).toEqual({ de: { count: 1, name: { en: 'German' } } });
        });
    });

    describe('get_default_db_languages', () => {
        it('filters available languages', async () => {
            persistentStorage.setObj('song-languages-v2-en', {
                en: { count: 1 },
                fr: { count: 1 },
            });
            getAppLanguagesMock.mockReturnValue(['fr', 'es', 'en']);

            const defaults = songLanguagesMod.get_default_db_languages();
            expect(defaults).toEqual(['fr', 'en']);
        });

        it('defaults to en if nothing loaded', () => {
            getAppLanguagesMock.mockReturnValue(['es']);

            const defaults = songLanguagesMod.get_default_db_languages();
            expect(defaults).toEqual([]);
        });

        it('defaults to en if user matches en fallback', () => {
            getAppLanguagesMock.mockReturnValue(['en']);

            const defaults = songLanguagesMod.get_default_db_languages();
            expect(defaults).toEqual(['en']);
        });
    });
});
