import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18nMock } from '../helpers/mocks/i18n';
import { renderWithRouter } from '../helpers/render';

let PageSongInfo: typeof import('../../src/page/songinfo').PageSongInfo;
const getSongMock = vi.fn();
const getSongsMock = vi.fn();
let playerMode = false;

describe('PageSongInfo', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        getSongMock.mockReset();
        getSongsMock.mockReset();
        playerMode = false;
        getSongMock.mockResolvedValue({ id: 1, title: 'Test Song', lang: 'en', songxml: '<song/>', related_songs: [] });
        getSongsMock.mockResolvedValue([]);

        vi.doMock('../../src/i18n', createI18nMock);
        vi.doMock('../../src/db', () => ({
            DB: Promise.resolve({
                get_song: getSongMock,
                get_songs: getSongsMock,
            }),
            DB_AVAILABLE: Promise.resolve({}),
        }));
        vi.doMock('../../src/db/offline-common', () => ({ OfflineDBCommon: class {} }));
        vi.doMock('../../src/db-search', () => ({
            useSongListStore: { getState: () => ({ items: [] }) },
        }));
        vi.doMock('../../src/globals', () => ({
            EVENT_SOCKET_HOST: '',
            DEBUG: false,
            get_uuid: () => 'test-uuid',
            match_media_watcher: vi.fn().mockReturnValue({ unsubscribe: vi.fn() }),
            BUILD_TYPE: 'www',
            get_client_type: () => 'www',
        }));
        vi.doMock('../../src/settings-store', () => ({
            useSetting: () => [true, vi.fn()],
        }));
        vi.doMock('../../src/transpose-details', () => ({
            TransposeDetails: class {
                keyName: string;
                capo: number;
                constructor() {
                    this.keyName = '';
                    this.capo = 0;
                }
                update_key = vi.fn();
                update_capo = vi.fn();
                subscribe = vi.fn(() => ({ unsubscribe: vi.fn() }));
            },
        }));
        vi.doMock('../../src/set-db', () => ({
            on_set_db_update: { subscribe: vi.fn(() => ({ unsubscribe: vi.fn() })) },
            SET_DB: {},
        }));
        vi.doMock('../../src/set-switcher', () => ({
            SetSwitcher: class {
                set_id: number;
                move: () => number;
                constructor(set_id: number) {
                    this.set_id = set_id;
                    this.move = vi.fn(() => 1);
                }
            },
        }));
        vi.doMock('../../src/can-print', () => ({
            useCanPrint: () => ({ canPrint: true }),
        }));
        vi.doMock('../../src/cordova-utils', () => ({
            statusbar: vi.fn(),
        }));
        vi.doMock('../../src/util', () => ({
            is_cordova: () => false,
            scroll_to: vi.fn(),
            try_to_run_fn: vi.fn(),
        }));
        vi.doMock('../../src/feedback', () => ({
            song_feedback: vi.fn(),
        }));
        vi.doMock('../../src/resize-watcher', () => ({
            send_fake_resize: vi.fn(),
        }));
        vi.doMock('../../src/persistent-storage.es5', () => ({
            persistentStorage: {
                getObj: vi.fn(() => false),
                setObj: vi.fn(),
            },
        }));
        vi.doMock('../../src/page-padding', () => ({
            usePagePadding: vi.fn((sel: (s: any) => any) => sel({ top: 0, bottom: 0 })),
        }));
        vi.doMock('../../src/component/songinfo-other', () => ({
            SongsDisplay: ({ children, song, in_presentation, song_loading }: any) => (
                <div
                    data-testid="songs-display"
                    data-song-id={song?.id ?? ''}
                    data-in-presentation={in_presentation ? 'true' : 'false'}
                    data-song-loading={song_loading ? 'true' : 'false'}
                >
                    {children}
                </div>
            ),
            SongPageSidebar: () => <div data-testid="song-page-sidebar" />,
            SongPresentBtn: ({ enter_single_presentor_mode }: any) => <button data-testid="present-btn" onClick={enter_single_presentor_mode} />,
            SongRefreshBtn: () => <div data-testid="refresh-btn" />,
            SetPrevNext: () => <div data-testid="set-prev-next" />,
            MobileScroller: () => <div data-testid="mobile-scroller" />,
            DialogPresent: () => <div data-testid="present-dialog" />,
            sidebar_width: 300,
        }));
        vi.doMock('../../src/component/songinfo-sidebar', () => ({
            SongInfoSide: () => <div data-testid="song-info-side" />,
            FavouriteButton: () => <div data-testid="favourite-btn" />,
        }));
        vi.doMock('../../src/component/song-list', () => ({
            TextDirection: ({ children }: any) => <span>{children}</span>,
        }));
        vi.doMock('../../src/component/presentation-options', () => ({
            PresentationOptions: () => <div data-testid="presentation-options" />,
        }));
        vi.doMock('../../src/component/song-view-options', () => ({
            SongViewOptions: ({ open, onClose }: any) =>
                open ? (
                    <div data-testid="song-view-options">
                        <button onClick={onClose}>close-view-options</button>
                    </div>
                ) : null,
        }));
        vi.doMock('../../src/component/top-bar', () => ({
            TopBar: ({ title, before, children, menuOnly }: any) => (
                <div data-testid="topbar">
                    {before}
                    <span>{typeof title === 'string' ? title : ''}</span>
                    <div data-testid="topbar-children">{children}</div>
                    <div data-testid="topbar-menu">{menuOnly}</div>
                </div>
            ),
        }));
        vi.doMock('../../src/component/router-link', () => ({
            Link: ({ to, children, ...props }: any) => (
                <a href={to} {...props}>
                    {children}
                </a>
            ),
        }));
        vi.doMock('../../src/component/container', () => ({
            useLastButtonHandler: vi.fn(() => ({ handler: undefined, set: vi.fn() })),
        }));
        vi.doMock('../../src/page/add-to-set', () => ({
            DialogAddToSet: () => <div data-testid="add-to-set" />,
        }));
        vi.doMock('../../src/page/copy', () => ({
            PageCopyTextarea: () => <div data-testid="copy-textarea" />,
        }));
        vi.doMock('../../src/page/sharer', () => ({
            PageSharer: () => <div data-testid="sharer" />,
        }));
        vi.doMock('../../src/app-mode', () => ({
            useIsPlayerMode: () => playerMode,
            useAppMode: () => (playerMode ? 'player' : 'worship'),
        }));
        vi.doMock('../../src/page/player-songinfo', () => ({
            PlayerSongInfo: ({ requested_song_id, set_id }: any) => <div data-testid="player-song-info" data-song={requested_song_id} data-set={set_id} />,
        }));

        const mod = await import('../../src/page/songinfo');
        PageSongInfo = mod.PageSongInfo;
    });

    it('renders song page with topbar', async () => {
        renderWithRouter(<PageSongInfo requested_song_id={1} />);

        const topbar = await screen.findByTestId('topbar');
        expect(topbar).toBeInTheDocument();
    });

    it('renders song info sidebar', async () => {
        renderWithRouter(<PageSongInfo requested_song_id={1} />);

        const sidebar = await screen.findByTestId('song-info-side');
        expect(sidebar).toBeInTheDocument();
    });

    it('renders favourite button', async () => {
        renderWithRouter(<PageSongInfo requested_song_id={1} />);

        const fav = await screen.findByTestId('favourite-btn');
        expect(fav).toBeInTheDocument();
    });

    it('shows add-to-set button when not in set', async () => {
        renderWithRouter(<PageSongInfo requested_song_id={1} />);

        await screen.findByText('Add to Set');
    });

    it('renders share button', async () => {
        renderWithRouter(<PageSongInfo requested_song_id={1} />);

        await screen.findByText('Share');
    });

    it('shows View Options in the topbar but keeps Presentation Options in the menu', async () => {
        renderWithRouter(<PageSongInfo requested_song_id={1} />);

        const view = await screen.findByText('View Options');
        const presentation = await screen.findByText('Presentation Options');
        const topbarChildren = screen.getByTestId('topbar-children');
        const topbarMenu = screen.getByTestId('topbar-menu');

        expect(topbarChildren).toContainElement(view.closest('button'));
        expect(topbarChildren).not.toContainElement(presentation.closest('button'));
        expect(topbarMenu).toContainElement(presentation.closest('button'));
    });

    it('opens presentation options from the menu button', async () => {
        renderWithRouter(<PageSongInfo requested_song_id={1} />);

        const button = await screen.findByRole('button', { name: 'Presentation Options' });
        expect(screen.queryByRole('dialog')).toBeNull();

        fireEvent.click(button);

        const dialog = await screen.findByRole('dialog');
        expect(within(dialog).getByTestId('presentation-options')).toBeInTheDocument();
        expect(button).toHaveAttribute('aria-expanded', 'true');

        fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    });

    it('toggles the view options panel from the topbar button', async () => {
        renderWithRouter(<PageSongInfo requested_song_id={1} />);

        const button = await screen.findByText('View Options');
        expect(screen.queryByTestId('song-view-options')).toBeNull();

        fireEvent.click(button);
        expect(screen.getByTestId('song-view-options')).toBeInTheDocument();
        expect(button.closest('button')).toHaveAttribute('aria-expanded', 'true');

        fireEvent.click(screen.getByText('close-view-options'));
        expect(screen.queryByTestId('song-view-options')).toBeNull();
    });

    it('handles missing songs without crashing', async () => {
        getSongMock.mockResolvedValue(null);
        renderWithRouter(<PageSongInfo requested_song_id={999} />);

        expect((await screen.findAllByText(/Song not available/)).length).toBeGreaterThan(0);
        expect(getSongsMock).not.toHaveBeenCalled();
    });

    it('ignores stale responses after the song changes', async () => {
        let resolveFirst!: (value: any) => void;
        let resolveSecond!: (value: any) => void;
        getSongMock.mockImplementation((id: number) => new Promise((resolve) => (id === 1 ? (resolveFirst = resolve) : (resolveSecond = resolve))));

        const { rerender } = renderWithRouter(<PageSongInfo requested_song_id={1} />);
        await waitFor(() => expect(getSongMock).toHaveBeenCalledWith(1, true));
        rerender(
            <MemoryRouter>
                <PageSongInfo requested_song_id={2} />
            </MemoryRouter>,
        );
        await waitFor(() => expect(getSongMock).toHaveBeenCalledWith(2, true));

        await act(async () => {
            resolveSecond({ id: 2, title: 'Second', lang: 'en', songxml: '<song/>', related_songs: [] });
        });
        await waitFor(() => expect(screen.getByTestId('songs-display')).toHaveAttribute('data-song-id', '2'));

        await act(async () => {
            resolveFirst({ id: 1, title: 'First', lang: 'en', songxml: '<song/>', related_songs: [] });
        });
        expect(screen.getByTestId('songs-display')).toHaveAttribute('data-song-id', '2');
    });

    it('does not refetch the song when toggling presentation mode', async () => {
        renderWithRouter(<PageSongInfo requested_song_id={1} />);
        await waitFor(() => expect(screen.getByTestId('songs-display')).toHaveAttribute('data-song-id', '1'));
        expect(getSongMock).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByTestId('present-btn'));

        await waitFor(() => expect(screen.getByTestId('songs-display')).toHaveAttribute('data-in-presentation', 'true'));
        expect(getSongMock).toHaveBeenCalledTimes(1);
    });

    it('delegates to the stripped Player song page when Player mode is enabled', async () => {
        playerMode = true;
        renderWithRouter(<PageSongInfo requested_song_id={33} set_id={8} />);
        const player = await screen.findByTestId('player-song-info');
        expect(player).toHaveAttribute('data-song', '33');
        expect(player).toHaveAttribute('data-set', '8');
        expect(getSongMock).not.toHaveBeenCalled();
    });
});
