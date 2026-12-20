import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18nMock } from '../helpers/mocks/i18n';
import { renderWithRouter } from '../helpers/render';

const setFilterSourceMock = vi.fn();
const setSearchTextMock = vi.fn();
const runSearchMock = vi.fn();
let mockItems: any[] = [];
let dbLangsUpdateCallback: (() => void) | undefined;

let SongList: typeof import('../../src/component/song-list').SongList;
let SongListLink: typeof import('../../src/component/song-list').SongListLink;
let TextDirection: typeof import('../../src/component/song-list').TextDirection;

describe('song-list', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        mockItems = [];
        dbLangsUpdateCallback = undefined;
        runSearchMock.mockClear();

        vi.doMock('../../src/i18n', createI18nMock);
        vi.doMock('../../src/db', () => ({
            DB: Promise.resolve({
                ideal_debounce: () => 300,
                type: () => 'offline',
                run_search: vi.fn(),
            }),
            DB_AVAILABLE: Promise.resolve({}),
            on_db_languages_update: {
                subscribe: vi.fn((fn: () => void) => {
                    dbLangsUpdateCallback = fn;
                    return { unsubscribe: vi.fn() };
                }),
            },
            on_db_change: { subscribe: vi.fn(() => ({ unsubscribe: vi.fn() })) },
        }));
        vi.doMock('../../src/db-search', () => {
            const searchState = {
                filters: { search: '', order_by: 'default' },
                tags: {},
                sources: {},
                current_search: undefined,
                setFilters: vi.fn(),
                updateTagFilter: vi.fn(),
                updateSourceFilter: vi.fn(),
                resetSourceFilter: vi.fn(),
                resetTagFilter: vi.fn(),
                setCurrentSearch: vi.fn(),
            };
            return {
                useSearchStore: Object.assign(
                    vi.fn((selector: (...args: any[]) => any) => (typeof selector === 'function' ? selector(searchState) : searchState)),
                    {
                        getState: () => searchState,
                        subscribe: vi.fn(() => vi.fn()),
                    },
                ),
                useSongListStore: Object.assign(
                    vi.fn((selector: (...args: any[]) => any) => {
                        const state = { items: mockItems, requested_items: undefined, pager: undefined };
                        return typeof selector === 'function' ? selector(state) : state;
                    }),
                    {
                        getState: () => ({
                            items: mockItems,
                            requested_items: undefined,
                            pager: undefined,
                            setSongList: vi.fn(),
                            setPager: vi.fn(),
                        }),
                    },
                ),
                DBSearch: class {
                    run = runSearchMock;
                    subscribe = vi.fn(() => ({ unsubscribe: vi.fn() }));
                },
            };
        });
        vi.doMock('../../src/favourite-db', () => ({
            FAVOURITE_DB: { get_favourite: vi.fn().mockReturnValue(null) },
            useFavouriteVersion: vi.fn(),
        }));
        vi.doMock('../../src/settings-store', () => ({
            useSetting: () => [false, vi.fn()],
        }));
        vi.doMock('../../src/resize-watcher', () => ({
            on_resize: vi.fn(() => ({ unsubscribe: vi.fn() })),
        }));
        vi.doMock('../../src/util', async (importOriginal) => {
            const actual = await importOriginal<typeof import('../../src/util')>();
            return {
                ...actual,
                is_rtl: () => false,
                is_vertical_lang: () => false,
                ensure_visible: vi.fn(),
                format_string: (s: string, ..._args: any[]) => s,
                scroll_to: vi.fn(),
            };
        });
        vi.doMock('../../src/song-utils', () => ({
            get_text_title: vi.fn(() => ''),
        }));
        vi.doMock('../../src/react-get-text', () => ({
            react_get_text: vi.fn(() => ''),
        }));
        vi.doMock('../../src/filter-sources', () => ({
            toggle_filter_source: vi.fn(),
            set_filter_source: setFilterSourceMock,
        }));
        vi.doMock('../../src/search', () => ({
            set_search_text: setSearchTextMock,
        }));
        vi.doMock('../../src/page/add-to-set', () => ({
            DialogAddToSet: () => <div data-testid="add-to-set" />,
        }));
        vi.doMock('../../img/unknown_album_icon.png', () => ({ default: 'mock-img.png' }));

        const mod = await import('../../src/component/song-list');
        SongList = mod.SongList;
        SongListLink = mod.SongListLink;
        TextDirection = mod.TextDirection;
    });

    describe('TextDirection', () => {
        it('renders children with ltr direction', () => {
            renderWithRouter(<TextDirection>Hello</TextDirection>);
            const span = document.querySelector('span');
            expect(span).toBeInTheDocument();
            expect(span?.getAttribute('dir')).toBe('ltr');
        });
    });

    describe('SongListLink', () => {
        it('renders a list item element', () => {
            const song = { id: 1, title: 'Test Song', lang: 'en' } as any;
            const { container } = renderWithRouter(<SongListLink song={song} />);
            const listItem = container.querySelector('.MuiListItem-root');
            expect(listItem).toBeInTheDocument();
        });

        it('renders unknown songs with a readable label and actions', () => {
            renderWithRouter(
                <SongListLink song={{ id: 30, not_loaded: 1 } as any}>
                    <span data-testid="extra-action" />
                </SongListLink>,
            );

            expect(screen.getByText('Song not available - connect to internet to try again? (i30)')).toBeInTheDocument();
            expect(screen.getByTestId('extra-action')).toBeInTheDocument();
        });

        it('renders with stripe class', () => {
            const song = { id: 1, title: 'Test', lang: 'en' } as any;
            renderWithRouter(<SongListLink withStripe song={song} />);
            const listItem = document.querySelector('.MuiListItem-root');
            expect(listItem).toBeInTheDocument();
        });
    });

    describe('SongList', () => {
        it('renders without crashing', () => {
            renderWithRouter(<SongList container={document} />);
            expect(document.body).toBeInTheDocument();
        });

        it('filters by a source meta link', () => {
            mockItems = [{ _type: 'song_source', id: 7, name: 'Test Source', abbreviation: 'TS', lang: 'en' }];
            renderWithRouter(<SongList container={document} />);

            fireEvent.click(screen.getByText(/Test Source/));

            expect(setFilterSourceMock).toHaveBeenCalledWith(7);
        });

        it('searches by an album meta link', () => {
            mockItems = [{ _type: 'album', id: 9, title: 'Test Album', lang: 'en' }];
            renderWithRouter(<SongList container={document} />);

            fireEvent.click(screen.getByText('Test Album'));

            expect(setSearchTextMock).toHaveBeenCalledWith('album_id=9');
        });
    });

    it('reruns the search when the database languages update', async () => {
        renderWithRouter(<SongList container={document} />);
        await waitFor(() => expect(runSearchMock).toHaveBeenCalledTimes(1));

        act(() => {
            dbLangsUpdateCallback?.();
        });

        await waitFor(() => expect(runSearchMock).toHaveBeenCalledTimes(2));
    });
});
