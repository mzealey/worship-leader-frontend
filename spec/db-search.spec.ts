import { beforeEach, describe, expect, it, vi } from 'vitest';

const storage = new Map<string, string>();
const sendSearchEvent = vi.fn();
let appMode: 'player' | 'worship';
let settingsListener: ((state: any, prev: any) => void) | undefined;

function makeDb(overrides: Record<string, any> = {}) {
    let validity = 'test-0';
    const db: any = {
        _instant_total_query: true,
        query_validity: vi.fn(() => validity),
        _prepare_query: vi.fn((filters: any) => ({ filters })),
        _run_search: vi.fn(async () => ({
            data: [{ id: 1, title: 'Song 1' }],
            total: 1,
        })),
        _get_total: vi.fn(async () => 10),
        search_meta: vi.fn(async () => [{ id: 100, name: 'Source' }]),
        add_timing_stat: vi.fn(),
        ...overrides,
    };
    db.set_validity = (value: string) => {
        validity = value;
    };
    return db;
}

describe('db search', () => {
    let mod: typeof import('../src/db-search');
    let mobile = false;

    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        storage.clear();
        mobile = false;
        appMode = 'worship';
        settingsListener = undefined;

        vi.doMock('../src/event-socket', () => ({
            eventSocket: { add_queue: vi.fn(() => sendSearchEvent) },
        }));
        vi.doMock('../src/persistent-storage.es5', () => ({
            persistentStorage: {
                get: vi.fn((key: string) => storage.get(key)),
                set: vi.fn((key: string, value: string) => storage.set(key, value)),
                getObj: vi.fn((key: string, fallback: unknown) => (storage.has(key) ? JSON.parse(storage.get(key)!) : fallback)),
                setObj: vi.fn((key: string, value: unknown) => storage.set(key, JSON.stringify(value))),
            },
        }));
        vi.doMock('../src/util', async (importOriginal) => {
            const actual = await importOriginal<typeof import('../src/util')>();
            return {
                ...actual,
                is_mobile_browser: () => mobile,
                prepare_search_string: (value: string) => value.trim(),
            };
        });
        vi.doMock('../src/unidecode', () => ({
            unidecode: (value: string) => Promise.resolve(value),
        }));
        vi.doMock('../src/app-mode', () => ({
            getAppMode: () => appMode,
            useAppMode: () => appMode,
            useIsPlayerMode: () => appMode === 'player',
        }));
        vi.doMock('../src/settings-store', () => ({
            useSettingsStore: {
                subscribe: (fn: (state: any, prev: any) => void) => {
                    settingsListener = fn;
                    return () => {};
                },
            },
        }));

        mod = await import('../src/db-search');
        mod.useSearchStore.setState({
            filters: { order_by: 'default', lang: 'all', search: '' },
            tags: {},
            sources: {},
            current_search: undefined,
            search_stamp: 0,
        });
        mod.useSongListStore.setState({ items: [], requested_items: undefined, pager: undefined });
    });

    it('builds filters from the search store and parses key=value terms', () => {
        mod.useSearchStore.setState({
            filters: { order_by: 'title', lang: 'en', search: '  key=C  has_chord=1  grace  ' },
            tags: { 1: 1, 2: 0 },
            sources: { 5: 1, 6: 1 },
        });
        expect(mod.get_filters()).toEqual({
            order_by: 'title',
            lang: 'en',
            search: 'grace',
            songkey: 'C',
            has_chord: '1',
            advanced_tags: { 1: 1, 2: 0 },
            source_id: '5,6',
        });

        mod.useSearchStore.setState({ filters: { order_by: 'default', lang: 'all', search: '' }, tags: {}, sources: {} });
        expect(mod.get_filters()).toEqual({ order_by: 'default', search: '', advanced_tags: {} });
    });

    it('ignores unknown key=value terms and unsafe sort/filter values', () => {
        mod.useSearchStore.setState({
            filters: {
                order_by: 'default',
                lang: 'all',
                search: 'foo=bar order_by=title;DROP/**/TABLE/**/songs;-- has_chord=2 grace',
            },
            tags: {},
            sources: {},
        });
        const filters = mod.get_filters();
        expect(filters.order_by).toBe('default');
        expect(filters).not.toHaveProperty('foo');
        expect(filters).not.toHaveProperty('has_chord');
        expect(filters.search).toContain('foo=bar');
        expect(filters.search).toContain('grace');

        mod.useSearchStore.setState({ filters: { order_by: 'title;DROP TABLE songs', lang: 'all', search: 'grace' } });
        expect(mod.get_filters().order_by).toBe('default');
    });

    it('does not allow key=value terms to change non-whitelisted fields', () => {
        mod.useSearchStore.setState({
            filters: { order_by: 'default', lang: 'all', search: 'source_id=5,6 lang=en has_sheet=1' },
            tags: {},
            sources: { 9: 1 },
        });
        const filters = mod.get_filters();
        expect(filters).toMatchObject({ source_id: '9', lang: 'en', has_sheet: '1', search: '' });
    });

    it('normalises H notation and lower-case songkey filters', () => {
        mod.useSearchStore.setState({
            filters: { order_by: 'default', lang: 'all', search: '', songkey: 'H' },
            tags: {},
            sources: {},
        });
        expect(mod.get_filters().songkey).toBe('B');

        mod.useSearchStore.setState({ filters: { order_by: 'default', lang: 'all', search: '', songkey: 'hm' } });
        expect(mod.get_filters().songkey).toBe('Bm');

        mod.useSearchStore.setState({ filters: { order_by: 'default', lang: 'all', search: '', songkey: 'Hb' } });
        expect(mod.get_filters().songkey).toBe('Bb');
    });

    it('updates additional store actions and persists source selections', () => {
        mod.useSearchStore.getState().setFilters({ lang: 'fr', order_by: 'rating' });
        mod.useSearchStore.getState().updateSourceFilter({ 1: 1 });
        mod.useSearchStore.getState().updateSourceFilter({ 2: 1 });
        mod.useSearchStore.getState().updateSourceFilter({ 1: 0 });
        expect(mod.useSearchStore.getState().sources).toEqual({ 2: 1 });
        expect(storage.get('source-select')).toBe(JSON.stringify({ 2: 1 }));

        mod.useSearchStore.getState().updateTagFilter({ 1: 1, 2: 0 });
        mod.useSearchStore.getState().updateTagFilter({ 1: undefined });
        expect(mod.useSearchStore.getState().tags).toEqual({ 2: 0 });

        const before = mod.useSearchStore.getState().search_stamp;
        mod.useSearchStore.getState().bumpSearchStamp();
        expect(mod.useSearchStore.getState().search_stamp).toBe(before + 1);
    });

    it('implements pager navigation, totals, infinite scroll limits and updates', () => {
        const pager = new mod.Pager();
        expect(pager.page_size).toBe(50);
        expect(pager.get_requested_items(true)).toEqual({ start: 0, size: 51, infinite_scroll: true });
        expect(pager.has_prev()).toBe(false);
        expect(pager.no_results()).toBe(true);

        expect(pager.change_page(-1)).toBe(false);
        expect(pager.change_page(1)).toBe(true);
        expect(pager.start).toBe(50);
        expect(pager.last_real_start).toBe(50);
        pager.update({ start: 50, size: 51 }, 10);
        expect(pager.has_prev()).toBe(true);

        pager.set_total(125);
        expect(pager.change_page(1, true)).toBe(true);
        expect(pager.start).toBe(100);
        expect(pager.change_page(1, true)).toBe(false);
        expect(pager.change_page(-1)).toBe(true);
        expect(pager.start).toBe(0);

        const clone = pager.clone();
        expect(clone).not.toBe(pager);
        expect(clone.start).toBe(pager.start);

        const update = new mod.Pager();
        update.update({ start: 0, size: 51 }, 51);
        expect(update.has_next()).toBe(true);
        expect(update.first()).toBe(1);
        expect(update.last()).toBe(50);
        expect(update.no_results()).toBe(false);

        const mid = new mod.Pager();
        mid.set_total(3);
        mid.update({ start: 0, size: 51 }, 3);
        expect(mid.total).toBe(3);
        expect(mid.has_next()).toBe(false);
        mid.update({ start: 20, size: 51 }, 3);
        expect(mid.last_end_update).toBe(3);

        mobile = true;
        expect(new mod.Pager().page_size).toBe(20);
    });

    it('runs a search, updates stores, emits states, prepends meta and merges infinite scroll items', async () => {
        const db = makeDb({
            _run_search: vi
                .fn()
                .mockResolvedValueOnce({ data: [{ id: 1 }, { id: 2 }], total: 2 })
                .mockResolvedValueOnce({ data: [{ id: 3 }], total: 2 }),
        });
        mod.useSearchStore.getState().setFilters({ search: 'grace' });
        const search = new mod.DBSearch(db);
        const states: any[] = [];
        search.subscribe((state) => states.push(state));

        const results = await search.run();
        expect(results).toEqual({ data: [{ id: 1 }, { id: 2 }], total: 2 });
        expect(sendSearchEvent).toHaveBeenCalledWith(expect.objectContaining({ search: 'grace' }));
        expect(states).toEqual([
            { state: 'running', infinite_scroll: false },
            { state: 'resolved', infinite_scroll: false },
        ]);
        expect(mod.useSearchStore.getState().current_search).toBe(search);
        expect(mod.useSongListStore.getState().items.length).toBeGreaterThan(0);
        expect(db.search_meta).toHaveBeenCalled();
        expect(db._get_total).not.toHaveBeenCalled();

        search.pager.set_total(100);
        mod.useSongListStore.getState().setSongList([{ id: 99 }] as any[], { start: 0, size: 51 }, search.pager);
        const scroll = await search.infinite_scroll();
        expect(scroll).toEqual({ data: [{ id: 3 }], total: 2 });
        expect(mod.useSongListStore.getState().items[0]).toEqual({ id: 99 });
    });

    it('fetches total separately and handles empty pages, stale queries and equality', async () => {
        const db = makeDb({
            _instant_total_query: false,
            _run_search: vi.fn(async () => ({ data: [] })),
            _get_total: vi.fn(async () => 42),
        });
        mod.useSearchStore.getState().setFilters({ search: 'none' });
        const search = new mod.DBSearch(db);
        const results = await search.run();
        expect(results).toEqual({ data: [], total: 42 });
        expect(db._get_total).toHaveBeenCalled();
        expect(search.pager.total).toBe(42);

        mod.useSearchStore.getState().setFilters({ search: 'other' });
        expect(search.isEqual(db)).toBe(false);
        mod.useSearchStore.getState().setFilters({ search: 'none' });
        expect(search.isEqual(db)).toBe(true);

        db.set_validity('test-1');
        await expect(search.run()).rejects.toThrow('stale-query');
        expect(await search.change_page(1)).toEqual({ data: [], total: 42 });

        const db2 = makeDb({ _run_search: vi.fn(async () => ({ data: [{ id: 5 }], total: 1 })) });
        mod.useSearchStore.setState((state) => ({
            filters: { ...state.filters, search: '', source_id: '3' },
        }));
        const search2 = new mod.DBSearch(db2);
        vi.spyOn(search2.pager, 'change_page').mockReturnValueOnce(false);
        await expect(search2.infinite_scroll()).rejects.toThrow('cannot-scroll');
    });

    it('skips meta for sourced searches and drops out-of-range results', async () => {
        const db = makeDb({
            _run_search: vi.fn(async () => ({ data: [], total: 0 })),
        });
        mod.useSearchStore.setState({
            filters: { order_by: 'default', lang: 'all', search: 'abc' },
            sources: { 1: 1 },
            current_search: undefined,
        });
        const search = new mod.DBSearch(db);
        vi.spyOn(search.pager, 'get_requested_items').mockReturnValue({ start: 5, size: 51 });
        const result = await search.run();
        expect(result).toEqual({ data: [], total: 10 });
        expect(db.search_meta).not.toHaveBeenCalled();

        vi.useFakeTimers();
        const slowDb = makeDb({ _instant_total_query: false, _run_search: vi.fn(async () => ({ data: [{ id: 1, title: 'Song 1' }] })) });
        let now = 0;
        const dateNow = vi.spyOn(Date, 'now').mockImplementation(() => {
            now += 250;
            return now;
        });
        const slow = new mod.DBSearch(slowDb);
        const slowResult = await slow.run();
        expect(slowResult.data).toEqual([{ id: 1, title: 'Song 1' }]);
        await vi.runAllTimersAsync();
        expect(slowDb._get_total).toHaveBeenCalled();
        dateNow.mockRestore();
        vi.useRealTimers();
    });

    it('restricts Player mode filters to search/language/tags/album and quality mp3s', () => {
        appMode = 'player';
        mod.useSearchStore.setState({
            filters: {
                order_by: 'rating desc',
                lang: 'en',
                search: '  grace  ',
                songkey: 'C',
                has_chord: 1,
                album_id: '5,6',
            },
            tags: { 1: 1, 2: 0 },
            sources: { 5: 1 },
        });
        expect(mod.get_filters()).toEqual({
            search: 'grace',
            order_by: 'default',
            advanced_tags: { 1: 1, 2: 0 },
            has_quality_mp3s: 1,
            lang: 'en',
            album_id: '5,6',
        });

        mod.useSearchStore.setState({
            filters: { order_by: '', lang: 'all', search: 'key=C grace' },
            tags: {},
            sources: { 5: 1 },
        });
        // Player mode only keeps the three UI filters; songkey typed in search is still parsed as a search term
        expect(mod.get_filters()).toEqual({
            search: 'grace',
            order_by: 'default',
            advanced_tags: {},
            has_quality_mp3s: 1,
            songkey: 'C',
        });
    });

    it('does not fetch or prepend meta results in Player mode', async () => {
        appMode = 'player';
        const db = makeDb({
            _run_search: vi.fn(async () => ({ data: [{ id: 7, title: 'Song 7' }], total: 1 })),
        });
        mod.useSearchStore.setState({
            filters: { order_by: 'default', lang: 'all', search: 'grace' },
            tags: {},
            sources: {},
            current_search: undefined,
        });
        const search = new mod.DBSearch(db);
        const result = await search.run();
        expect(db.search_meta).not.toHaveBeenCalled();
        expect(result.data).toEqual([{ id: 7, title: 'Song 7' }]);
        expect(mod.useSongListStore.getState().items).toEqual([{ id: 7, title: 'Song 7' }]);
    });

    it('bumps the search stamp when the app mode changes', () => {
        expect(settingsListener).toBeDefined();
        const before = mod.useSearchStore.getState().search_stamp;
        settingsListener!({ settings: { 'app-mode': 'worship' } }, { settings: { 'app-mode': 'worship' } });
        expect(mod.useSearchStore.getState().search_stamp).toBe(before);

        settingsListener!({ settings: { 'app-mode': 'player' } }, { settings: { 'app-mode': 'worship' } });
        expect(mod.useSearchStore.getState().search_stamp).toBe(before + 1);
    });
});
