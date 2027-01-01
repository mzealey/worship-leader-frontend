// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('meta-db module', function () {
    let mockUtil: any;
    let mockGlobals: any;
    let mockPersistentStorage: any;

    beforeEach(() => {
        mockUtil = {
            fetch_json: vi.fn(),
        };
        mockGlobals = {
            DB_SMETA_PATH: '/test/smeta',
            BUILD_TYPE: 'www',
        };
        mockPersistentStorage = {
            setObj: vi.fn(),
            getObj: vi.fn(),
        };

        vi.doMock('../src/util', () => mockUtil);
        vi.doMock('../src/globals', () => mockGlobals);
        vi.doMock('../src/persistent-storage.es5', () => ({
            persistentStorage: mockPersistentStorage,
        }));

        vi.spyOn(Date, 'now').mockReturnValue(1000000);
    });

    afterEach(() => {
        vi.resetModules();
        vi.restoreAllMocks();
        document.body.innerHTML = '';
    });

    it('imports without throwing', async function () {
        await expect(import('../src/meta-db')).resolves.toBeDefined();
    });

    it('exports the expected functions', async function () {
        const module = await import('../src/meta-db');
        expect(typeof module.get_meta_db_update_ts).toBe('function');
        expect(typeof module.refresh_meta_db).toBe('function');
        expect(typeof module.get_meta_db).toBe('function');
    });

    it('get_meta_db_update_ts calls persistentStorage.getObj', async function () {
        mockPersistentStorage.getObj.mockReturnValue(12345);

        const module = await import('../src/meta-db');
        const result = module.get_meta_db_update_ts();

        expect(mockPersistentStorage.getObj).toHaveBeenCalledWith('meta-db-update', 0);
        expect(result).toBe(12345);
    });

    it('refresh_meta_db loads localized server metadata and merges bundled tag names', async function () {
        mockUtil.fetch_json.mockImplementation((url: string) => {
            if (url === '/test/smeta/tag_mappings.json') {
                return Promise.resolve({
                    '1': { id: 1, tag_group: 'theme', tag_code: 'worship', count: 4 },
                });
            }
            if (url === '/test/smeta/en.json') {
                return Promise.resolve({
                    tag_groups: { theme: { en: 'Server Theme' } },
                    tags: { worship: { en: 'Server Worship' } },
                });
            }
            return Promise.reject(new Error(`Unexpected URL ${url}`));
        });

        const module = await import('../src/meta-db');
        const result = await module.refresh_meta_db();

        expect(mockUtil.fetch_json).toHaveBeenCalledWith('/test/smeta/tag_mappings.json', { cache: 'no-store' });
        expect(mockUtil.fetch_json).toHaveBeenCalledWith('/test/smeta/en.json', { cache: 'no-store' });
        expect(result.tag_mappings).toEqual({ '1': { id: 1, tag_group: 'theme', tag_code: 'worship', count: 4 } });
        expect(result.tag_groups.theme).toEqual({ en: 'Server Theme' });
        expect(result.tags.worship).toEqual({ en: 'Server Worship' });
        expect(result.tags.prayer).toEqual({ en: 'Prayer' });
    });

    it('uses a locale-matching embedded payload without fetching', async function () {
        document.body.innerHTML = `<script id="json-metadb" data-locale="en" type="application/json">${JSON.stringify({
            tag_mappings: { 1: { id: 1, tag_group: 'theme', tag_code: 'worship', count: 2 } },
            tag_groups: { theme: { en: 'Embedded Theme' } },
            tags: { worship: { en: 'Embedded Worship' } },
        })}</script>`;

        const module = await import('../src/meta-db');
        const result = await module.refresh_meta_db();

        expect(mockUtil.fetch_json).not.toHaveBeenCalled();
        expect(result.tag_groups.theme).toEqual({ en: 'Embedded Theme' });
        expect(result.tags.worship).toEqual({ en: 'Embedded Worship' });
    });

    it('ignores an embedded payload for a different locale', async function () {
        document.body.innerHTML = `<script id="json-metadb" data-locale="tr" type="application/json">${JSON.stringify({
            tag_mappings: {},
            tag_groups: {},
            tags: {},
        })}</script>`;
        mockUtil.fetch_json.mockImplementation((url: string) => Promise.resolve(url.endsWith('tag_mappings.json') ? {} : { tag_groups: {}, tags: {} }));

        const module = await import('../src/meta-db');
        await module.refresh_meta_db();

        expect(mockUtil.fetch_json).toHaveBeenCalledTimes(2);
    });

    it('get_meta_db loads from persistent storage when available', async function () {
        const storedData = { stored: 'data' };
        mockPersistentStorage.getObj.mockImplementation((key: string, fallback?: unknown) => (key === 'meta-db-v2-en' ? storedData : fallback));

        const module = await import('../src/meta-db');
        const result = await module.get_meta_db();

        expect(mockPersistentStorage.getObj).toHaveBeenCalledWith('meta-db-v2-en');
        expect(result).toEqual(storedData);
    });

    it('get_meta_db triggers refresh when cache is expired', async function () {
        const sevenDaysInMs = 7 * 24 * 60 * 60 * 1000;
        vi.mocked(Date.now).mockReturnValue(sevenDaysInMs + 1000000);

        const storedData = { stored: 'data' };
        const freshData = { fresh: 'data' };

        mockPersistentStorage.getObj.mockImplementation((key: string, fallback?: unknown) => {
            if (key === 'meta-db-v2-en') return storedData;
            if (key === 'meta-db-update-v2-en') return 1;
            return fallback;
        });
        mockUtil.fetch_json.mockResolvedValue(freshData);

        const module = await import('../src/meta-db');
        const result = await module.get_meta_db();

        expect(result).toEqual(storedData);
        expect(mockUtil.fetch_json).toHaveBeenCalledTimes(2);
    });

    it('refresh_meta_db obeys cooldown period', async function () {
        mockUtil.fetch_json.mockImplementation((url: string) => Promise.resolve(url.endsWith('tag_mappings.json') ? {} : { tag_groups: {}, tags: {} }));

        const module = await import('../src/meta-db');

        await module.refresh_meta_db();
        expect(mockUtil.fetch_json).toHaveBeenCalledTimes(2);

        vi.mocked(Date.now).mockReturnValue(1000000 + 30 * 60 * 1000);
        await module.refresh_meta_db();
        expect(mockUtil.fetch_json).toHaveBeenCalledTimes(2);
    });

    it('refresh_meta_db saves results to persistent storage', async function () {
        mockUtil.fetch_json.mockImplementation((url: string) => Promise.resolve(url.endsWith('tag_mappings.json') ? {} : { tag_groups: {}, tags: {} }));

        const module = await import('../src/meta-db');
        await module.refresh_meta_db();

        expect(mockPersistentStorage.setObj).toHaveBeenCalledWith('meta-db-update-v2-en', 1000000);
        expect(mockPersistentStorage.setObj).toHaveBeenCalledWith('meta-db-update', 1000000);
        expect(mockPersistentStorage.setObj).toHaveBeenCalledWith(
            'meta-db-v2-en',
            expect.objectContaining({ tag_mappings: {}, tags: expect.objectContaining({ prayer: { en: 'Prayer' } }) }),
        );
    });
});
