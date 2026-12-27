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
let playerMode: boolean;
let mockSettings: Record<string, unknown>;
const playFromSearchMock = vi.fn();

describe('song-list', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        mockItems = [];
        dbLangsUpdateCallback = undefined;
        playerMode = false;
        mockSettings = { 'show-key-in-list': false, 'display-chords': true, 'use-h-notation': false };
        playFromSearchMock.mockReset();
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
            useSetting: (key: string) => [mockSettings[key] ?? false, vi.fn()],
            getSetting: (key: string) => mockSettings[key],
            updateSetting: vi.fn(),
        }));
        vi.doMock('../../src/app-mode', () => ({
            useIsPlayerMode: () => playerMode,
            useAppMode: () => (playerMode ? 'player' : 'worship'),
            getAppMode: () => (playerMode ? 'player' : 'worship'),
        }));
        vi.doMock('../../src/player-store', () => ({
            usePlayerStore: { getState: () => ({ playFromSearch: playFromSearchMock }) },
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
            get_text_title: vi.fn((song: any) => song?.title || ''),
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

        it('sets the reading direction on prefixed title wrappers in RTL UIs', () => {
            const song = { id: 11, title: 'English Song', lang: 'en' } as any;
            const { container } = renderWithRouter(<SongListLink song={song} prefix={<span>English: </span>} />);
            const primary = container.querySelector('.MuiListItemText-primary');
            expect(primary?.firstElementChild).toHaveAttribute('dir', 'ltr');
            expect(screen.getByText('English Song')).toHaveAttribute('dir', 'ltr');
        });

        it('renders with stripe class', () => {
            const song = { id: 1, title: 'Test', lang: 'en' } as any;
            renderWithRouter(<SongListLink withStripe song={song} />);
            const listItem = document.querySelector('.MuiListItem-root');
            expect(listItem).toBeInTheDocument();
        });

        it('renders Player mode rows with only a play button and no worship icons', () => {
            playerMode = true;
            mockSettings['show-key-in-list'] = true;
            const song = {
                id: 5,
                title: 'Player Song',
                lang: 'en',
                alternative_titles: ['Alt Player'],
                songkey: 'G',
                info: [
                    { type: 'tempo', value: '120' },
                    { type: 'timesignature', value: '4/4' },
                ],
                is_original: 1,
                has_chord: 1,
                has_mp3: 1,
                has_sheet: 1,
            } as any;
            const { container } = renderWithRouter(<SongListLink song={song} set_id={9} />);

            expect(screen.getByText('Player Song')).toBeInTheDocument();
            expect(screen.getByText('Alt Player')).toBeInTheDocument();
            expect(screen.queryByText(/Key:|Tempo:/)).toBeNull();
            expect(screen.getByRole('link')).toHaveAttribute('href', '/song/5/9');
            const secondary = container.querySelector('.song-list-secondary')!;
            expect(secondary.querySelectorAll('.MuiSvgIcon-root')).toHaveLength(1);

            const playButton = screen.getByRole('button', { name: 'Play' });
            fireEvent.click(playButton);
            expect(playFromSearchMock).toHaveBeenCalledWith(5);
            expect(playFromSearchMock).toHaveBeenCalledTimes(1);
        });

        it('prefers a custom Player mode play handler and keeps row actions', () => {
            playerMode = true;
            const onPlay = vi.fn();
            const song = { id: 6, title: 'Custom Play', lang: 'en' } as any;
            const { container } = renderWithRouter(
                <SongListLink song={song} onPlay={onPlay}>
                    <button data-testid="row-action">Delete</button>
                </SongListLink>,
            );

            expect(container.querySelector('.song-list-children')).toContainElement(screen.getByTestId('row-action'));
            fireEvent.click(screen.getByRole('button', { name: 'Play' }));
            expect(onPlay).toHaveBeenCalledWith(song);
            expect(playFromSearchMock).not.toHaveBeenCalled();
        });

        it('allows disabling the play button and ignores play for unloaded songs', () => {
            playerMode = true;
            const song = { id: 7, title: 'No Play', lang: 'en' } as any;
            const { unmount } = renderWithRouter(
                <SongListLink song={song} disablePlay>
                    <span data-testid="only-child">child</span>
                </SongListLink>,
            );
            expect(screen.queryByRole('button', { name: 'Play' })).toBeNull();
            expect(screen.getByTestId('only-child')).toBeInTheDocument();
            unmount();

            // not loaded row renders with no extra action when there are no children
            const notLoaded = renderWithRouter(<SongListLink song={{ id: 30, not_loaded: 1 } as any} />);
            expect(notLoaded.getByText('Song not available - connect to internet to try again? (i30)')).toBeInTheDocument();
            fireEvent.click(notLoaded.getByRole('button', { name: 'Play' }));
            expect(playFromSearchMock).not.toHaveBeenCalled();
        });

        it('keeps worship mode song indicators and fields', () => {
            const song = {
                id: 8,
                title: 'Worship Song',
                lang: 'en',
                songkey: 'C',
                info: [{ type: 'tempo', value: '90' }],
                is_original: 1,
                has_chord: 1,
                has_mp3: 1,
                has_sheet: 1,
            } as any;
            const { container } = renderWithRouter(<SongListLink song={song} />);
            expect(screen.getByRole('link')).toHaveAttribute('href', '/song/8');
            expect(container.querySelector('.song-list-secondary')!.querySelectorAll('.MuiSvgIcon-root').length).toBeGreaterThan(1);
            expect(screen.queryByRole('button', { name: 'Play' })).toBeNull();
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
