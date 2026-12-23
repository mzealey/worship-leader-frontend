import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18nMock } from '../helpers/mocks/i18n';
import { renderWithRouter } from '../helpers/render';

let PageSetView: typeof import('../../src/page/set-view').PageSetView;
let dbType = 'offline';
let getSetMock: ReturnType<typeof vi.fn>;
let getSongsDetailsMock: ReturnType<typeof vi.fn>;
let navigateMock: ReturnType<typeof vi.fn>;
let playerMode = false;
let generateShareMock: any;
let playFromSetMock: ReturnType<typeof vi.fn>;

describe('PageSetView', () => {
    const mockSongs = ['not_loaded' in {} ? null : { id: 10, title: 'Song 1' }, { id: 20, title: 'Song 2' }].filter(Boolean);

    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        dbType = 'offline';
        playerMode = false;
        navigateMock = vi.fn();
        generateShareMock = vi.fn().mockReturnValue('https://example.com/share/abc');
        playFromSetMock = vi.fn().mockResolvedValue(undefined);
        getSongsDetailsMock = vi.fn().mockResolvedValue(mockSongs);
        getSetMock = vi.fn().mockResolvedValue({
            id: 1,
            name: 'My Set',
            songs: [],
            ro: 0,
            uuid: 'set-uuid',
            total_songs: 2,
        });

        vi.doMock('../../src/i18n', createI18nMock);
        vi.doMock('react-router', async (importOriginal) => {
            const actual = await importOriginal<typeof import('react-router')>();
            return { ...actual, useNavigate: () => navigateMock };
        });
        vi.doMock('../../src/db', () => ({
            DB: Promise.resolve({
                get_songs: getSongsDetailsMock,
            }),
            DB_AVAILABLE: Promise.resolve({
                type: () => dbType,
            }),
            on_db_change: { subscribe: vi.fn(() => ({ unsubscribe: vi.fn() })) },
        }));
        vi.doMock('../../src/set-db', () => ({
            SET_DB: {
                get_songs: vi.fn(() => [{ song_id: 10 }, { song_id: 20 }]),
                get_set: getSetMock,
                remove_song_from_set: vi.fn().mockResolvedValue(undefined),
                reorder_set_songs: vi.fn().mockResolvedValue(undefined),
                update_set_db_order: vi.fn(),
                delete_song_from_set: vi.fn(),
            },
            on_set_db_update: { subscribe: vi.fn(() => ({ unsubscribe: vi.fn() })) },
        }));
        vi.doMock('../../src/set-utils', () => ({
            generate_set_share_link: (...args: any[]) => generateShareMock(...args),
        }));
        vi.doMock('../../src/page/dialog-set-share', () => ({
            PageSetShare: () => <div data-testid="share-dialog" />,
        }));
        vi.doMock('../../src/page/sharer', () => ({
            PageSharer: ({ url, subject }: any) => <div data-testid="sharer" data-url={url} data-subject={subject} />,
        }));
        vi.doMock('../../src/app-mode', () => ({
            useIsPlayerMode: () => playerMode,
            useAppMode: () => (playerMode ? 'player' : 'worship'),
            getAppMode: () => (playerMode ? 'player' : 'worship'),
        }));
        vi.doMock('../../src/player-store', () => ({
            usePlayerStore: { getState: () => ({ playFromSet: playFromSetMock }) },
        }));
        vi.doMock('../../src/component/top-bar', () => ({
            TopBar: ({ title, before, children }: any) => (
                <div data-testid="topbar">
                    {before}
                    <span>{title}</span>
                    {children}
                </div>
            ),
        }));
        vi.doMock('../../src/component/song-list', () => ({
            SongListLink: ({ song, children, onPlay }: any) => (
                <div data-testid={`song-link-${song?.id || 'x'}`}>
                    {song?.title || (song?.not_loaded ? 'unknown song' : 'no title')}
                    {onPlay ? <button onClick={() => onPlay(song)}>play row {song?.id}</button> : null}
                    {children}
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
        vi.doMock('@dnd-kit/core', () => ({
            DndContext: ({ children }: any) => <div data-testid="dnd-context">{children}</div>,
            MouseSensor: class {},
            TouchSensor: class {},
            closestCenter: vi.fn(),
            useSensor: vi.fn(() => ({}) as any),
            useSensors: vi.fn(() => [] as any),
        }));
        vi.doMock('@dnd-kit/modifiers', () => ({
            restrictToVerticalAxis: vi.fn(),
            restrictToWindowEdges: vi.fn(),
        }));
        vi.doMock('@dnd-kit/sortable', () => ({
            SortableContext: ({ children }: any) => <div data-testid="sortable-context">{children}</div>,
            useSortable: vi.fn(() => ({
                setNodeRef: vi.fn(),
                transform: null,
                attributes: {},
                listeners: {},
                transition: undefined,
            })),
            verticalListSortingStrategy: vi.fn(),
        }));
        vi.doMock('@dnd-kit/utilities', () => ({
            CSS: { Transform: { toString: vi.fn(() => '') } },
        }));

        const mod = await import('../../src/page/set-view');
        PageSetView = mod.PageSetView;
    });

    it('renders set name in title', async () => {
        renderWithRouter(<PageSetView set_id={1} />);

        const topbar = await screen.findByTestId('topbar');
        expect(topbar).toBeInTheDocument();
    });

    it('renders song list links', async () => {
        renderWithRouter(<PageSetView set_id={1} />);

        await screen.findByTestId('song-link-10');
        expect(screen.getByTestId('song-link-20')).toBeInTheDocument();
    });

    it('renders print and share buttons', async () => {
        renderWithRouter(<PageSetView set_id={1} />);

        await screen.findByText('Print Songbook');
        expect(screen.getByText('Share')).toBeInTheDocument();
        expect(screen.getByText('Present')).toBeInTheDocument();
    });

    it('presents the set starting from the first song', async () => {
        renderWithRouter(<PageSetView set_id={1} />);

        fireEvent.click(await screen.findByText('Present'));
        expect(navigateMock).toHaveBeenCalledWith('/song/10/1?present=1');
    });

    it('shows a loading spinner while loading the set', () => {
        const { container } = renderWithRouter(<PageSetView set_id={1} />);

        expect(container.querySelector('.MuiCircularProgress-root')).toBeInTheDocument();
    });

    it('shows an error and retries when the set fails to load', async () => {
        getSetMock.mockRejectedValueOnce(undefined);
        renderWithRouter(<PageSetView set_id={1} />);

        expect(await screen.findByText('Database update failed, please check your internet connection')).toBeInTheDocument();
        fireEvent.click(screen.getByText('Retry'));

        await waitFor(() => {
            expect(screen.getByText('Set: My Set')).toBeInTheDocument();
        });
        expect(getSetMock).toHaveBeenCalledTimes(2);
    });

    it('renders missing songs as unknown rows instead of dropping them', async () => {
        getSongsDetailsMock.mockResolvedValue([
            { id: 10, title: 'Song 1' },
            { id: 30, not_loaded: 1 },
        ]);
        renderWithRouter(<PageSetView set_id={1} />);

        expect(await screen.findByTestId('song-link-30')).toBeInTheDocument();
        expect(screen.getByText('unknown song')).toBeInTheDocument();
    });

    it('shows the print songbook button when using the online database', async () => {
        dbType = 'online';
        renderWithRouter(<PageSetView set_id={1} />);

        expect(await screen.findByText('Print Songbook')).toBeInTheDocument();
        expect(screen.getByText('Share')).toBeInTheDocument();
    });

    describe('Player mode playlist actions', () => {
        it('shows playlist title, play/shuffle and copy-only share', async () => {
            playerMode = true;
            getSetMock.mockResolvedValue({
                id: 1,
                name: 'My Set',
                songs: [],
                ro: 0,
                uuid: 'set-uuid',
                total_songs: 2,
                live: 1,
            });
            renderWithRouter(<PageSetView set_id={1} />);

            expect(await screen.findByText('Playlist: My Set')).toBeInTheDocument();
            expect(screen.queryByText('Live Set: My Set')).toBeNull();
            expect(screen.queryByText('Present')).toBeNull();
            expect(screen.queryByText('Print Songbook')).toBeNull();
            expect(screen.getByText('Share')).toBeInTheDocument();

            fireEvent.click(screen.getByRole('button', { name: 'Play' }));
            expect(playFromSetMock).toHaveBeenCalledWith(1, 10);

            fireEvent.click(screen.getByRole('button', { name: 'Shuffle' }));
            expect(playFromSetMock).toHaveBeenCalledWith(1, undefined, { shuffle: true, random_start: true });

            fireEvent.click(await screen.findByText('play row 20'));
            expect(playFromSetMock).toHaveBeenCalledWith(1, 20);

            fireEvent.click(screen.getByText('Share'));
            expect(generateShareMock).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }), false);
            expect(screen.queryByTestId('share-dialog')).toBeNull();
            expect(await screen.findByTestId('sharer')).toHaveAttribute('data-url', 'https://example.com/share/abc');
            expect(screen.getByTestId('sharer')).toHaveAttribute('data-subject', 'A playlist from Worship Leader');
        });

        it('disables playlist play and shuffle when empty and ignores unknown first songs', async () => {
            playerMode = true;
            getSongsDetailsMock.mockResolvedValue([{ id: 30, not_loaded: 1 }]);
            renderWithRouter(<PageSetView set_id={1} />);
            await screen.findByTestId('song-link-30');
            expect(screen.getByRole('button', { name: 'Play' })).not.toBeDisabled();
            fireEvent.click(screen.getByRole('button', { name: 'Play' }));
            expect(playFromSetMock).not.toHaveBeenCalled();
            expect(screen.queryByRole('button', { name: 'play row 30' })).toBeInTheDocument();

            getSongsDetailsMock.mockResolvedValue([]);
            renderWithRouter(<PageSetView set_id={1} />);
            await waitFor(() => expect(screen.getAllByRole('button', { name: 'Play' })[1]).toBeDisabled());
            expect(screen.getAllByRole('button', { name: 'Shuffle' })[1]).toBeDisabled();
        });
    });
});
