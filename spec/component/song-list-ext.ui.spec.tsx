import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let settings: Record<string, any>;
let rtl = false;
let vertical = false;
let favourites: Record<number, boolean>;
let items: any[] = [];
let requestedItems: any;
let pager: any;
let searchState: any;
let songListState: any;
let runSearch: ReturnType<typeof vi.fn>;
let ensureVisible: ReturnType<typeof vi.fn>;
let scrollTo: ReturnType<typeof vi.fn>;
let onResizeCb: ((...args: any[]) => void) | undefined;
let onResizeUnsubscribe: ReturnType<typeof vi.fn>;
let dbUpdateCallback: (() => void) | undefined;
let currentSearchSubscribeCallback: ((state: any) => void) | undefined;
let infiniteScrollResult: ReturnType<typeof vi.fn>;

let songListMod: typeof import('../../src/component/song-list');
let SongList: typeof import('../../src/component/song-list').SongList;
let SongListLink: typeof import('../../src/component/song-list').SongListLink;
let TextDirection: typeof import('../../src/component/song-list').TextDirection;
let PagerElem: typeof import('../../src/component/song-list').PagerElem;

function createPager(overrides: Record<string, any> = {}) {
    return {
        no_results: vi.fn(() => false),
        first: vi.fn(() => 1),
        last: vi.fn(() => 10),
        total: 100,
        has_prev: vi.fn(() => true),
        has_next: vi.fn(() => true),
        ...overrides,
    };
}

function createCurrentSearch(overrides: Record<string, any> = {}) {
    const unsubscribe = vi.fn();
    return {
        isEqual: vi.fn(() => false),
        run: vi.fn(),
        subscribe: vi.fn((cb: (state: any) => void) => {
            currentSearchSubscribeCallback = cb;
            return { unsubscribe };
        }),
        change_page: vi.fn(),
        infinite_scroll: infiniteScrollResult,
        unsubscribe,
        ...overrides,
    };
}

function createSong(overrides: Record<string, any> = {}) {
    return {
        id: 1,
        title: 'Song One',
        lang: 'en',
        alternative_titles: ['Alt One'],
        songkey: 'G',
        info: [
            { type: 'timesignature', value: '4/4' },
            { type: 'tempo', value: '120' },
        ],
        is_original: 1,
        has_chord: 1,
        has_mp3: 1,
        has_sheet: 1,
        ...overrides,
    } as any;
}

async function loadSongList(options: { chosenLangs?: string[]; currentSearch?: any } = {}) {
    vi.resetModules();
    vi.clearAllMocks();
    settings = { 'display-chords': true, 'show-key-in-list': true, 'use-h-notation': false };
    rtl = false;
    vertical = false;
    favourites = {};
    items = [];
    requestedItems = undefined;
    pager = undefined;
    onResizeCb = undefined;
    onResizeUnsubscribe = vi.fn();
    dbUpdateCallback = undefined;
    currentSearchSubscribeCallback = undefined;
    runSearch = vi.fn();
    ensureVisible = vi.fn();
    scrollTo = vi.fn();
    infiniteScrollResult = vi.fn(() => Promise.resolve());
    searchState = {
        filters: { search: '', order_by: 'default' },
        tags: {},
        sources: {},
        current_search: options.currentSearch,
        setFilters: vi.fn(),
        updateTagFilter: vi.fn(),
        updateSourceFilter: vi.fn(),
        resetSourceFilter: vi.fn(),
        resetTagFilter: vi.fn(),
        setCurrentSearch: vi.fn(),
    };
    songListState = {
        items,
        requested_items: requestedItems,
        pager,
        setSongList: vi.fn(),
        setPager: vi.fn(),
    };

    vi.doMock('../../src/i18n', () => ({
        useAppLang: () => ({ appLang: 'en' }),
        lang_name: (code: string) => code,
    }));
    vi.doMock('../../src/db', () => ({
        DB: Promise.resolve({ ideal_debounce: () => 300, type: () => 'offline', run_search: vi.fn() }),
        DB_AVAILABLE: Promise.resolve({}),
        on_db_languages_update: {
            subscribe: vi.fn((fn: () => void) => {
                dbUpdateCallback = fn;
                return { unsubscribe: vi.fn() };
            }),
        },
        on_db_change: { subscribe: vi.fn(() => ({ unsubscribe: vi.fn() })) },
    }));
    vi.doMock('../../src/db-search', () => ({
        useSearchStore: Object.assign(
            vi.fn((selector: (...args: any[]) => any) => (typeof selector === 'function' ? selector(searchState) : searchState)),
            { getState: () => searchState, subscribe: vi.fn(() => vi.fn()) },
        ),
        useSongListStore: Object.assign(
            vi.fn((selector: (...args: any[]) => any) => (typeof selector === 'function' ? selector(songListState) : songListState)),
            { getState: () => songListState },
        ),
        DBSearch: class {
            run = runSearch;
            subscribe = vi.fn(() => ({ unsubscribe: vi.fn() }));
        },
    }));
    vi.doMock('../../src/favourite-db', () => ({
        FAVOURITE_DB: { get_favourite: vi.fn((id: number) => !!favourites[id]) },
        useFavouriteVersion: vi.fn(),
    }));
    vi.doMock('../../src/settings-store', () => ({
        useSetting: (key: string) => [settings[key], vi.fn()],
    }));
    vi.doMock('../../src/resize-watcher', () => ({
        on_resize: vi.fn((cb: (...args: any[]) => void) => {
            onResizeCb = cb;
            return { unsubscribe: onResizeUnsubscribe };
        }),
    }));
    vi.doMock('../../src/util', async (importOriginal) => {
        const actual = await importOriginal<typeof import('../../src/util')>();
        return {
            ...actual,
            is_rtl: () => rtl,
            is_vertical_lang: () => vertical,
            ensure_visible: ensureVisible,
            scroll_to: scrollTo,
        };
    });
    vi.doMock('../../src/song-utils', () => ({
        get_text_title: (song: any) => song.title,
    }));
    vi.doMock('../../src/react-get-text', () => ({
        react_get_text: (v: any) => String(v ?? ''),
    }));
    vi.doMock('../../src/filter-sources', () => ({
        toggle_filter_source: vi.fn(),
        set_filter_source: vi.fn(),
    }));
    vi.doMock('../../src/search', () => ({ set_search_text: vi.fn() }));
    vi.doMock('../../src/page/add-to-set', () => ({
        DialogAddToSet: ({ onClose }: any) => (
            <div data-testid="add-to-set">
                <button data-testid="close-add" onClick={onClose}>
                    close
                </button>
            </div>
        ),
    }));
    vi.doMock('../../img/unknown_album_icon.png', () => ({ default: 'mock-img.png' }));
    vi.doMock('../../src/component/icons', () => ({
        Prev: () => <span data-testid="icon-prev" />,
        Next: () => <span data-testid="icon-next" />,
        SymbolFavourite: () => <span data-testid="icon-favourite" />,
        SymbolOriginal: () => <span data-testid="icon-original" />,
        SymbolHasChord: () => <span data-testid="icon-chord" />,
        SymbolHasMP3: () => <span data-testid="icon-mp3" />,
        SymbolHasSheet: () => <span data-testid="icon-sheet" />,
        Search: () => <span data-testid="icon-search" />,
    }));

    songListMod = await import('../../src/component/song-list');
    SongList = songListMod.SongList;
    SongListLink = songListMod.SongListLink;
    TextDirection = songListMod.TextDirection;
    PagerElem = songListMod.PagerElem;
}

function setSharedState() {
    searchState.items = items;
    searchState.requested_items = requestedItems;
    searchState.pager = pager;
    songListState.items = items;
    songListState.requested_items = requestedItems;
    songListState.pager = pager;
}

function renderWithRouter(ui: React.ReactNode) {
    return render(<MemoryRouter>{ui}</MemoryRouter>);
}

describe('song-list extended', () => {
    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
        document.body.innerHTML = '';
    });

    describe('TextDirection', () => {
        beforeEach(async () => {
            await loadSongList();
        });

        it('renders rtl and vertical main block styling', () => {
            rtl = true;
            vertical = true;
            renderWithRouter(
                <TextDirection text="مرحبا" lang="mn-TR" is_main_block className="extra">
                    مرحبا
                </TextDirection>,
            );
            const span = document.querySelector('span.extra')!;
            expect(span).toHaveAttribute('dir', 'rtl');
            expect(span).toHaveClass('vertical-lr', 'vertical-lr-scroll');
        });

        it('derives direction from children when text is absent', () => {
            renderWithRouter(<TextDirection>Hello</TextDirection>);
            expect(document.querySelector('span')).toHaveAttribute('dir', 'ltr');
        });
    });

    describe('SongListLink and headers', () => {
        beforeEach(async () => {
            await loadSongList();
        });

        it('renders all song metadata, keys, alternatives and icons', () => {
            favourites[1] = true;
            const song = createSong();
            renderWithRouter(
                <SongListLink song={song} prefix="P: " set_id={4} withStripe is_active noAddToSet>
                    <span data-testid="child" />
                </SongListLink>,
            );

            const link = document.querySelector('a') as HTMLAnchorElement;
            expect(link.getAttribute('href')).toBe('/song/1/4');
            expect(document.body.textContent).toContain('P: Song One');
            expect(document.body.textContent).toContain('Alt One');
            expect(document.body.textContent).toContain('Key: G');
            expect(document.body.textContent).toContain('Tempo: 120');
            expect(document.body.textContent).toContain('4/4');
            expect(screen.getByTestId('icon-favourite')).toBeInTheDocument();
            expect(screen.getByTestId('icon-original')).toBeInTheDocument();
            expect(screen.getByTestId('icon-chord')).toBeInTheDocument();
            expect(screen.getByTestId('icon-mp3')).toBeInTheDocument();
            expect(screen.getByTestId('icon-sheet')).toBeInTheDocument();
            expect(document.querySelector('.song-list-item')).toHaveClass('stripe', 'with-icons');
            expect(document.querySelector('.song-list-item .Mui-selected')).toBeInTheDocument();
        });

        it('hides key/chord/icons according to settings and data', () => {
            settings['display-chords'] = false;
            favourites[1] = false;
            const song = createSong({
                alternative_titles: [],
                songkey: '',
                info: [],
                is_original: 0,
                has_chord: 1,
                has_mp3: 0,
                has_sheet: 0,
            });
            renderWithRouter(<SongListLink song={song} />);
            expect(document.body.textContent).not.toContain('Key');
            expect(document.body.textContent).not.toContain('Alt');
            expect(screen.queryByTestId('icon-favourite')).toBeNull();
            expect(screen.queryByTestId('icon-original')).toBeNull();
            expect(screen.queryByTestId('icon-chord')).toBeNull();
            expect(screen.queryByTestId('icon-mp3')).toBeNull();

            settings['show-key-in-list'] = false;
            renderWithRouter(<SongListLink song={song} />);
            expect(document.body.textContent).not.toContain('Key');
        });

        it('renders key info without tempo/timesignature when missing', () => {
            renderWithRouter(<SongListLink song={createSong({ info: [{ type: 'other', value: 'x' }] })} />);
            expect(document.body.textContent).toContain('Key: G');
            expect(document.body.textContent).not.toContain('Tempo');
        });

        it('renders the song key in H notation when enabled', () => {
            settings['use-h-notation'] = true;
            const first = renderWithRouter(<SongListLink song={createSong({ songkey: 'Bb', info: [] })} />);
            expect(first.container.textContent).toContain('Key: B');
            first.unmount();

            const second = renderWithRouter(<SongListLink song={createSong({ songkey: 'B', info: [] })} />);
            expect(second.container.textContent).toContain('Key: H');
        });

        it('renders unknown songs without children and stops secondary clicks propagating', () => {
            renderWithRouter(<SongListLink song={{ id: 9, not_loaded: 1 } as any} />);
            expect(screen.getByText(/Song not available/)).toBeInTheDocument();

            const wrapperClick = vi.fn();
            render(
                <MemoryRouter>
                    <div onClick={wrapperClick}>
                        <SongListLink song={createSong()}>
                            <span>actions</span>
                        </SongListLink>
                    </div>
                </MemoryRouter>,
            );
            fireEvent.click(document.querySelector('.song-list-secondary')!);
            expect(wrapperClick).not.toHaveBeenCalled();
        });

        it('opens add-to-set on context menu and closes it', async () => {
            renderWithRouter(<SongListLink song={createSong()} />);
            fireEvent.contextMenu(document.querySelector('.song-list-item a')!);
            expect(await screen.findByTestId('add-to-set')).toBeInTheDocument();
            fireEvent.click(screen.getByTestId('close-add'));
            expect(screen.queryByTestId('add-to-set')).toBeNull();
        });

        it('opens add-to-set on a touch long press and suppresses the following click', async () => {
            const wrapper_click = vi.fn();
            render(
                <MemoryRouter>
                    <div onClick={wrapper_click}>
                        <SongListLink song={createSong()} />
                    </div>
                </MemoryRouter>,
            );
            const link = document.querySelector('.song-list-item a')!;
            const start_event = new Event('touchstart', { bubbles: true, cancelable: true });
            Object.defineProperty(start_event, 'touches', { value: [{ clientX: 100, clientY: 100 }] });
            act(() => {
                link.dispatchEvent(start_event);
            });
            expect(await screen.findByTestId('add-to-set')).toBeInTheDocument();
            const end_event = new Event('touchend', { bubbles: true, cancelable: true });
            Object.defineProperty(end_event, 'changedTouches', { value: [{ clientX: 100, clientY: 100 }] });
            act(() => {
                link.dispatchEvent(end_event);
            });
            fireEvent.click(link);
            expect(wrapper_click).not.toHaveBeenCalled();
        });

        it('cancels a long press when the finger moves', async () => {
            vi.useFakeTimers();
            try {
                renderWithRouter(<SongListLink song={createSong()} />);
                const link = document.querySelector('.song-list-item a')!;
                const start_event = new Event('touchstart', { bubbles: true, cancelable: true });
                Object.defineProperty(start_event, 'touches', { value: [{ clientX: 100, clientY: 100 }] });
                act(() => {
                    link.dispatchEvent(start_event);
                });
                const move_event = new Event('touchmove', { bubbles: true, cancelable: true });
                Object.defineProperty(move_event, 'touches', { value: [{ clientX: 140, clientY: 105 }] });
                act(() => {
                    link.dispatchEvent(move_event);
                });
                act(() => {
                    vi.advanceTimersByTime(600);
                });
                expect(screen.queryByTestId('add-to-set')).toBeNull();
            } finally {
                vi.useRealTimers();
            }
        });

        it('does not open add-to-set when noAddToSet is set', () => {
            renderWithRouter(<SongListLink song={createSong()} noAddToSet />);
            fireEvent.contextMenu(document.querySelector('.song-list-item a')!);
            expect(screen.queryByTestId('add-to-set')).toBeNull();
        });

        it('renders album and source metadata links with optional image/abbreviation', () => {
            items = [
                { _type: 'album', id: 1, title: 'Album', lang: 'en', image_path: '/img.png' },
                { _type: 'album', id: 2, title: 'Album 2', lang: 'en' },
                { _type: 'song_source', id: 3, name: 'Source', abbreviation: null, lang: 'en' },
                { _type: 'song_source', id: 4, name: 'Source 2', abbreviation: 'S2', lang: 'en' },
            ];
            setSharedState();
            renderWithRouter(<SongList container={document} />);
            expect(document.querySelectorAll('img')).toHaveLength(2);
            expect(document.body.textContent).toContain('Album 2');
            expect(document.body.textContent).toContain('Source');
            expect(document.body.textContent).toContain('Source 2 (S2)');
        });
    });

    describe('PagerElem', () => {
        beforeEach(async () => {
            await loadSongList();
        });

        it('returns null without pager or when pager has no results', () => {
            const { container, rerender } = renderWithRouter(<PagerElem on_change={vi.fn()} />);
            expect(container.textContent).toBe('');

            pager = createPager({ no_results: () => true });
            setSharedState();
            rerender(
                <MemoryRouter>
                    <PagerElem on_change={vi.fn()} />
                </MemoryRouter>,
            );
            expect(container.textContent).toBe('');
        });

        it('renders range, handles unknown totals and changes page', () => {
            pager = createPager({ total: -1 });
            setSharedState();
            const currentSearch = createCurrentSearch();
            const on_change = vi.fn();
            renderWithRouter(<PagerElem current_search={currentSearch as any} on_change={on_change} />);

            expect(document.body.textContent).toContain('Displaying results 1 to 10 of ...');
            fireEvent.click(document.querySelector('button[aria-label="Previous"]')!);
            fireEvent.click(document.querySelector('button[aria-label="Next"]')!);
            expect(currentSearch.change_page).toHaveBeenNthCalledWith(1, -1);
            expect(currentSearch.change_page).toHaveBeenNthCalledWith(2, 1);
            expect(on_change).toHaveBeenCalledTimes(2);
        });

        it('hides pager buttons when there are no prev/next pages', () => {
            pager = createPager({ has_prev: () => false, has_next: () => false, total: 10 });
            setSharedState();
            renderWithRouter(<PagerElem on_change={vi.fn()} />);
            expect((document.querySelector('button[aria-label="Previous"]') as HTMLElement).style.visibility).toBe('hidden');
            expect((document.querySelector('button[aria-label="Next"]') as HTMLElement).style.visibility).toBe('hidden');
        });
    });

    describe('rerun_search subscriptions', () => {
        it('runs a new search when no current search exists', async () => {
            await loadSongList();
            await Promise.resolve();
            await Promise.resolve();
            expect(runSearch).toHaveBeenCalled();
        });

        it('skips rerunning when the current search already matches the db', async () => {
            const current = createCurrentSearch({ isEqual: vi.fn(() => true) });
            await loadSongList({ currentSearch: current });
            await Promise.resolve();
            await Promise.resolve();
            expect(runSearch).not.toHaveBeenCalled();
        });

        it('reruns search when search store or languages update', async () => {
            const current = createCurrentSearch({ isEqual: vi.fn(() => false) });
            await loadSongList({ currentSearch: current });
            await Promise.resolve();
            await Promise.resolve();
            runSearch.mockClear();

            act(() => {
                dbUpdateCallback?.();
            });
            await Promise.resolve();
            await Promise.resolve();
            expect(runSearch).toHaveBeenCalledTimes(1);
        });
    });

    describe('SongList rendering and interactions', () => {
        beforeEach(async () => {
            await loadSongList();
        });

        it('renders empty results message on first page only', () => {
            items = [];
            requestedItems = undefined;
            setSharedState();
            const { rerender } = renderWithRouter(<SongList container={document} />);
            expect(screen.getByText('No results found')).toBeInTheDocument();

            requestedItems = { infinite_scroll: true, start: 10 };
            setSharedState();
            rerender(
                <MemoryRouter>
                    <SongList container={document} />
                </MemoryRouter>,
            );
            expect(screen.queryByText('No results found')).toBeNull();
        });

        it('renders songs and meta entries and scrolls active song into view', () => {
            const container = document.createElement('div');
            document.body.appendChild(container);
            items = [createSong({ id: 1, title: 'Song One' }), { _type: 'album', id: 9, title: 'Album', lang: 'en' }];
            requestedItems = { infinite_scroll: false, start: 20 };
            setSharedState();

            renderWithRouter(<SongList container={container} active_song_id={1} />);

            expect(screen.getByText('Song One')).toBeInTheDocument();
            expect(screen.getByText('Album')).toBeInTheDocument();
            expect(document.querySelector('.songid-1 a')).toHaveClass('Mui-selected');
            expect(ensureVisible).toHaveBeenCalledWith(expect.any(HTMLElement), container, 500);
        });

        it('uses document scrolling for container document', () => {
            items = [createSong({ id: 5, title: 'Active' })];
            requestedItems = { start: 0 };
            setSharedState();
            renderWithRouter(<SongList container={document} active_song_id={5} />);
            expect(ensureVisible).toHaveBeenCalledWith(expect.any(HTMLElement), undefined, 500);
        });

        it('does not scroll the document before a custom scroll container is ready', () => {
            items = [createSong({ id: 1, title: 'Song One' })];
            requestedItems = { start: 0 };
            setSharedState();
            const container = document.createElement('div');
            document.body.appendChild(container);

            const { rerender } = renderWithRouter(<SongList active_song_id={1} />);
            expect(ensureVisible).not.toHaveBeenCalled();

            rerender(
                <MemoryRouter>
                    <SongList container={container} active_song_id={1} />
                </MemoryRouter>,
            );
            expect(ensureVisible).toHaveBeenCalledWith(expect.any(HTMLElement), container, 500);
        });

        it('updates loading state from search subscription and renders spinner', () => {
            vi.useFakeTimers();
            const current = createCurrentSearch();
            searchState.current_search = current;
            items = [createSong()];
            setSharedState();
            renderWithRouter(<SongList container={document} />);
            expect(currentSearchSubscribeCallback).toBeDefined();

            act(() => {
                currentSearchSubscribeCallback!({ state: 'running' });
            });
            expect(document.querySelector('.song-list-loader')).toBeNull();
            act(() => {
                vi.advanceTimersByTime(100);
            });
            expect(document.querySelector('.song-list-loader')).toBeInTheDocument();

            act(() => {
                currentSearchSubscribeCallback!({ state: 'idle' });
            });
            expect(document.querySelector('.song-list-loader')).toBeNull();
            expect(document.querySelector('.songid-1')).toBeInTheDocument();
        });

        it('cancels pending spinner timer when search finishes quickly', () => {
            vi.useFakeTimers();
            const current = createCurrentSearch();
            searchState.current_search = current;
            items = [createSong()];
            setSharedState();
            renderWithRouter(<SongList container={document} />);

            act(() => {
                currentSearchSubscribeCallback!({ state: 'running' });
            });
            act(() => {
                currentSearchSubscribeCallback!({ state: 'idle' });
            });
            act(() => {
                vi.advanceTimersByTime(150);
            });
            expect(document.querySelector('.song-list-loader')).toBeNull();
        });

        it('shows loader alongside list during infinite scrolling', () => {
            vi.useFakeTimers();
            const current = createCurrentSearch();
            searchState.current_search = current;
            items = [createSong()];
            setSharedState();
            renderWithRouter(<SongList container={document} />);

            act(() => {
                currentSearchSubscribeCallback!({ state: 'running', infinite_scroll: true });
            });
            act(() => {
                vi.advanceTimersByTime(100);
            });
            expect(document.querySelector('.song-list-loader')).toBeInTheDocument();
            expect(document.querySelector('.songid-1')).toBeInTheDocument();
        });

        it('loads more results on scroll near the bottom for document container', async () => {
            vi.useFakeTimers();
            const current = createCurrentSearch();
            searchState.current_search = current;
            items = [createSong()];
            setSharedState();
            const pending = Promise.resolve();
            current.infinite_scroll.mockReturnValue(pending);
            const scrollHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollHeight');
            Object.defineProperty(document.documentElement, 'scrollTop', { configurable: true, writable: true, value: 900 });
            Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 1000 });
            Object.defineProperty(window, 'innerHeight', { configurable: true, value: 100 });

            const { unmount } = renderWithRouter(<SongList container={document} />);
            expect(onResizeCb).toBeDefined();

            onResizeCb!();
            expect(current.infinite_scroll).toHaveBeenCalledTimes(1);

            // A second call before promise settles should not issue another request
            onResizeCb!();
            expect(current.infinite_scroll).toHaveBeenCalledTimes(1);

            await act(async () => {
                await pending;
            });
            await act(async () => {
                vi.advanceTimersByTime(250);
            });
            onResizeCb!();
            expect(current.infinite_scroll.mock.calls.length).toBeGreaterThanOrEqual(2);

            unmount();
            expect(onResizeUnsubscribe).toHaveBeenCalled();
            if (scrollHeight) Object.defineProperty(HTMLElement.prototype, 'scrollHeight', scrollHeight);
        });

        it('uses container dimensions for custom element containers and toggles scroll', () => {
            vi.useFakeTimers();
            const current = createCurrentSearch();
            searchState.current_search = current;
            items = [createSong()];
            setSharedState();
            const container = document.createElement('div');
            container.style.overflow = 'auto';
            Object.defineProperty(container, 'scrollTop', { configurable: true, writable: true, value: 500 });
            Object.defineProperty(container, 'scrollHeight', { configurable: true, value: 600 });
            Object.defineProperty(container, 'clientHeight', { configurable: true, value: 0 });
            document.body.appendChild(container);
            current.infinite_scroll.mockReturnValue(undefined);

            renderWithRouter(<SongList container={container} />);
            onResizeCb!();
            expect(current.infinite_scroll).toHaveBeenCalledTimes(1);
        });

        it('handles zero scrollable area as full scroll and ignores when no current search', () => {
            vi.useFakeTimers();
            const current = createCurrentSearch();
            searchState.current_search = current;
            items = [createSong()];
            setSharedState();
            const container = document.createElement('div');
            Object.defineProperty(container, 'scrollTop', { configurable: true, writable: true, value: 0 });
            Object.defineProperty(container, 'scrollHeight', { configurable: true, value: 0 });
            Object.defineProperty(container, 'clientHeight', { configurable: true, value: 0 });
            document.body.appendChild(container);
            current.infinite_scroll.mockReturnValue(undefined);

            const first = renderWithRouter(<SongList container={container} />);
            onResizeCb!();
            expect(current.infinite_scroll).toHaveBeenCalledTimes(1);
            first.unmount();

            searchState.current_search = undefined;
            requestedItems = { start: 0 };
            items = [createSong()];
            setSharedState();
            renderWithRouter(<SongList container={document} />);
            onResizeCb!();
        });

        it('scrolls the container to the top when the pager is used', () => {
            pager = createPager();
            setSharedState();
            searchState.current_search = createCurrentSearch();
            const scrollTarget = document.createElement('div');
            items = [createSong()];
            requestedItems = { start: 0 };
            setSharedState();
            const first = renderWithRouter(<SongList container={scrollTarget} />);
            fireEvent.click(screen.getAllByLabelText('Next')[0]);
            expect(scrollTo).toHaveBeenCalledWith(scrollTarget, 0, 500);
            first.unmount();

            scrollTo.mockClear();
            renderWithRouter(<SongList container={document} />);
            fireEvent.click(screen.getAllByLabelText('Next')[0]);
            expect(scrollTo).toHaveBeenCalledWith(document.documentElement, 0, 500);
        });
    });
});
