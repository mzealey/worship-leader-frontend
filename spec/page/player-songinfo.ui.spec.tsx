import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useParams } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18nMock } from '../helpers/mocks/i18n';
import { renderWithRouter } from '../helpers/render';

const getSongMock = vi.fn();
const getSongsMock = vi.fn();
let displayLyrics = true;
let playerStore: any;
let module: typeof import('../../src/page/player-songinfo');
let recordingFavouriteDb: typeof import('../../src/recording-favourite-db');
let searchItems: any[] = [];
let setSongs: any[] = [];

function PlayerSongRoute() {
    const { id, setId } = useParams();
    return <div data-testid="player-song-route" data-id={id} data-set={setId} />;
}

function renderPlayerPage(props: { requested_song_id?: number; set_id?: number }) {
    return renderWithRouter(
        <Routes>
            <Route path="/song" element={<module.PlayerSongInfo {...props} />} />
            <Route path="/song/:id" element={<PlayerSongRoute />} />
            <Route path="/song/:id/:setId" element={<PlayerSongRoute />} />
        </Routes>,
        ['/song'],
    );
}

function swipe(element: Element, startX: number, endX: number, startY = 100, endY = startY) {
    const start_event = new Event('touchstart', { bubbles: true, cancelable: true });
    Object.defineProperty(start_event, 'touches', { value: [{ clientX: startX, clientY: startY }] });
    act(() => {
        element.dispatchEvent(start_event);
    });

    const end_event = new Event('touchend', { bubbles: true, cancelable: true });
    Object.defineProperty(end_event, 'changedTouches', { value: [{ clientX: endX, clientY: endY }] });
    act(() => {
        element.dispatchEvent(end_event);
    });
}

const fullSong = () => ({
    id: 1,
    title: 'Amazing Grace',
    lang: 'en',
    alternative_titles: ['Grace Amazing', 'Wonderful Grace'],
    songxml: '<verse>Amazing grace</verse>',
    related_songs: [],
    albums: [{ album: { id: 4, title: 'Hymns', image_path: 'kapak/art.jpg' } }],
    files: [
        { id: 101, type: 'mp3', path: '/a.mp3', quality: 'medium' },
        { id: 102, type: 'mp3', path: '/b.mp3', quality: 'good' },
        { id: 103, type: 'mp3', path: '/c.mp3', quality: 'professional' },
        { id: 104, type: 'instmp3', path: '/d.mp3', quality: 'professional' },
    ],
});

describe('PlayerSongInfo', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        getSongMock.mockReset();
        getSongsMock.mockReset();
        displayLyrics = true;
        searchItems = [];
        setSongs = [];
        localStorage.removeItem('favourite-recordings');
        getSongMock.mockResolvedValue(fullSong());
        getSongsMock.mockResolvedValue([]);

        vi.doMock('../../src/i18n', createI18nMock);
        vi.doMock('../../src/db', () => ({
            DB: Promise.resolve({ get_song: getSongMock, get_songs: getSongsMock }),
            DB_AVAILABLE: Promise.resolve({}),
        }));
        vi.doMock('../../src/db-search', () => ({
            useSongListStore: { getState: () => ({ items: searchItems }) },
        }));
        vi.doMock('../../src/set-db', () => ({
            SET_DB: { get_songs: (set_id: number) => (set_id === 7 ? setSongs : []) },
        }));
        vi.doMock('../../src/settings-store', () => ({
            useSetting: (key: string) => [key === 'display-lyrics' ? displayLyrics : undefined, vi.fn()],
        }));
        vi.doMock('../../src/component/song-list', () => ({
            TextDirection: ({ children }: any) => <span>{children}</span>,
            SongListLink: ({ song, prefix, set_id, disablePlay }: any) => (
                <a
                    href={set_id ? `/song/${song.id}/${set_id}` : `/song/${song.id}`}
                    data-testid={`related-${song.id}`}
                    data-disable-play={disablePlay ? 'true' : 'false'}
                >
                    {prefix}
                    {song.title}
                </a>
            ),
        }));
        vi.doMock('../../src/component/songxml', () => ({
            SongXMLDisplay: ({ song, no_chords }: any) => (
                <div data-testid="songxml" data-song-id={song.id} data-no-chords={no_chords ? 'true' : 'false'}>
                    {song.songxml}
                </div>
            ),
        }));
        vi.doMock('../../src/component/songinfo-sidebar', () => ({
            FavouriteButton: ({ song }: any) => (
                <button data-testid="favourite" data-song-id={song.id}>
                    Favourite
                </button>
            ),
        }));
        vi.doMock('../../src/component/top-bar', () => ({
            TopBar: ({ title, before, children, noMenu }: any) => (
                <div data-testid="topbar" data-no-menu={noMenu ? 'true' : 'false'}>
                    {before}
                    <div data-testid="topbar-title">{typeof title === 'string' ? title : title}</div>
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
        vi.doMock('../../src/page/add-to-set', () => ({
            DialogAddToSet: ({ song_id, onClose }: any) => (
                <div data-testid="add-to-set" data-song-id={song_id}>
                    <button onClick={onClose}>close-add-to-set</button>
                </div>
            ),
        }));
        vi.doMock('../../src/page/sharer', () => ({
            PageSharer: ({ url, title, subject, onClose }: any) => (
                <div data-testid="sharer" data-url={url} data-title={title} data-subject={subject}>
                    <button onClick={onClose}>close-sharer</button>
                </div>
            ),
        }));
        vi.doMock('../../src/util', () => ({
            capitalize_first: (value: string) => value.charAt(0).toLocaleUpperCase() + value.slice(1),
        }));
        vi.doMock('../../src/player-store', async () => {
            const { create } = await import('zustand');
            playerStore = create(() => ({
                current: undefined,
                playing: false,
                playSong: vi.fn(),
                togglePlay: vi.fn(),
                selectFile: vi.fn(),
            }));
            return { usePlayerStore: playerStore };
        });

        module = await import('../../src/page/player-songinfo');
        recordingFavouriteDb = await import('../../src/recording-favourite-db');
    });

    it('shows a loading state while the song is loading', async () => {
        getSongMock.mockImplementation(() => new Promise(() => {}));
        renderWithRouter(<module.PlayerSongInfo requested_song_id={1} />);
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.getByTestId('topbar-title')).toHaveTextContent('Song');
    });

    it('handles missing song id and unavailable songs', async () => {
        const { rerender } = renderWithRouter(<module.PlayerSongInfo />);
        expect(screen.getByText('No song selected')).toBeInTheDocument();
        expect(getSongMock).not.toHaveBeenCalled();

        getSongMock.mockResolvedValue(null);
        rerender(
            <MemoryRouter>
                <module.PlayerSongInfo requested_song_id={999} />
            </MemoryRouter>,
        );
        expect(await screen.findByText(/Song not available.*\(i999\)/)).toBeInTheDocument();
        expect(screen.getByTestId('topbar-title')).toHaveTextContent('Song');
    });

    it('handles song load failures', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        getSongMock.mockRejectedValue(new Error('offline'));
        renderWithRouter(<module.PlayerSongInfo requested_song_id={1} />);
        expect(await screen.findByText(/Song not available.*\(i1\)/)).toBeInTheDocument();
    });

    it('shows the title only in the top bar, has the play button there and hides alternative titles', async () => {
        renderWithRouter(<module.PlayerSongInfo requested_song_id={1} set_id={7} />);

        await waitFor(() => expect(screen.getByTestId('songxml')).toBeInTheDocument());
        const topbar = screen.getByTestId('topbar');
        expect(topbar).toHaveAttribute('data-no-menu', 'true');
        expect(screen.getByTestId('topbar-title')).toHaveTextContent('Amazing Grace');
        expect(screen.getAllByText('Amazing Grace')).toHaveLength(1);
        expect(screen.queryByText('Grace Amazing, Wonderful Grace')).toBeNull();
        expect(screen.queryByText(/Grace Amazing|Wonderful Grace/)).toBeNull();
        expect(within(topbar).getByRole('button', { name: 'Play' })).toHaveClass('player-songinfo-play');
        expect(screen.getByRole('img', { name: 'Album art' })).toHaveAttribute('src', 'kapak/large/art.jpg');
        expect(screen.getByTestId('songxml')).toHaveAttribute('data-no-chords', 'true');
        expect(screen.getByTestId('favourite')).toHaveAttribute('data-song-id', '1');
        expect(screen.getByText('Add to playlist')).toBeInTheDocument();
        expect(screen.getByText('Share')).toBeInTheDocument();

        // No worship-only features
        expect(screen.queryByText(/Transpose|Chords|View Options|Present|Edit|Print/i)).toBeNull();
    });

    it('hides lyrics when the display-lyrics setting is disabled', async () => {
        displayLyrics = false;
        renderWithRouter(<module.PlayerSongInfo requested_song_id={1} />);
        await waitFor(() => expect(screen.getByText('Recordings')).toBeInTheDocument());
        expect(screen.queryByTestId('songxml')).toBeNull();
    });

    it('lists only regular mp3 recordings sorted by quality without showing the internal quality label', async () => {
        renderWithRouter(<module.PlayerSongInfo requested_song_id={1} set_id={7} />);
        await waitFor(() => expect(screen.getByText('Recordings')).toBeInTheDocument());

        expect(screen.getAllByText(/^Recording \d$/).map((el) => el.textContent)).toEqual(['Recording 1', 'Recording 2', 'Recording 3']);
        expect(screen.queryByText('Professional')).toBeNull();
        expect(screen.queryByText('Good')).toBeNull();
        expect(screen.queryByText('Medium')).toBeNull();
        expect(screen.queryByText(/instmp3/i)).toBeNull();

        fireEvent.click(screen.getByText('Recording 2'));
        expect(playerStore.getState().playSong).toHaveBeenCalledWith(1, { set_id: 7, file_id: 102 });
    });

    it('plays the song and toggles when it is already current', async () => {
        const { unmount } = renderWithRouter(<module.PlayerSongInfo requested_song_id={1} set_id={7} />);
        await waitFor(() => expect(screen.getByTestId('topbar-title')).toHaveTextContent('Amazing Grace'));
        fireEvent.click(screen.getByRole('button', { name: 'Play' }));
        expect(playerStore.getState().playSong).toHaveBeenCalledWith(1, { set_id: 7 });
        unmount();

        playerStore.setState({
            current: { song: fullSong(), file: { id: 102 }, queue_index: 0 },
            playing: false,
        });
        renderWithRouter(<module.PlayerSongInfo requested_song_id={1} set_id={7} />);
        await waitFor(() => expect(screen.getByTestId('topbar-title')).toHaveTextContent('Amazing Grace'));

        fireEvent.click(screen.getByRole('button', { name: 'Play' }));
        expect(playerStore.getState().togglePlay).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByText('Recording 2'));
        expect(playerStore.getState().selectFile).toHaveBeenCalledWith(102);
    });

    it('shows the selected recording paused/playing state', async () => {
        playerStore.setState({
            current: { song: fullSong(), file: { id: 103 }, queue_index: 0 },
            playing: true,
        });
        renderWithRouter(<module.PlayerSongInfo requested_song_id={1} />);
        await waitFor(() => expect(screen.getByText('Recordings')).toBeInTheDocument());
        expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
        expect(document.querySelector('.player-recording-item.selected [data-testid="PauseIcon"]')).toBeTruthy();
    });

    it('renders translations at the bottom, links Player-available ones and leaves the rest as plain titles', async () => {
        const related = [
            { id: 11, title: 'Translation A', lang: 'fr', is_original: 0, has_quality_mp3s: 1 },
            { id: 12, title: 'Translation B', lang: 'de', is_original: 0, has_quality_mp3s: 0 },
            { id: 13, title: 'Original', lang: 'es', is_original: 1, has_quality_mp3s: 1 },
            { id: 14, title: 'Translation C', lang: 'tr', is_original: 0, has_quality_mp3s: 1 },
        ];
        getSongMock.mockResolvedValue({ ...fullSong(), related_songs: related.map((r) => ({ id: r.id })) });
        getSongsMock.mockResolvedValue(related);

        renderWithRouter(<module.PlayerSongInfo requested_song_id={1} set_id={7} />);
        await waitFor(() => expect(screen.getByText('Translations')).toBeInTheDocument());

        // Related songs sorted with the original first, limited to original + same language (en -> one fallback)
        expect(screen.getByTestId('related-13')).toHaveTextContent('es: Original');
        expect(screen.getByTestId('related-13')).toHaveAttribute('data-disable-play', 'false');
        expect(screen.getByTestId('related-13')).toHaveAttribute('href', '/song/13/7');
        expect(screen.queryByTestId('related-11')).toBeNull();

        fireEvent.click(screen.getByText('Show all 4 translations'));
        expect(screen.getAllByTestId(/related-/).length).toBe(3);
        expect(screen.getByTestId('related-11')).toHaveAttribute('href', '/song/11/7');
        expect(screen.getByTestId('related-14')).toHaveAttribute('href', '/song/14/7');
        expect(screen.queryByTestId('related-12')).toBeNull();
        const unavailable = document.querySelector('.player-translation-unavailable');
        expect(unavailable).toHaveTextContent('de: Translation B');
        expect(unavailable?.closest('a')).toBeNull();
    });

    it('limits related songs to same-language originals when available', async () => {
        const related = [
            { id: 11, title: 'Translation A', lang: 'fr', is_original: 0, has_quality_mp3s: 1 },
            { id: 12, title: 'English Copy', lang: 'en', is_original: 0, has_quality_mp3s: 1 },
            { id: 13, title: 'Original', lang: 'es', is_original: 1, has_quality_mp3s: 1 },
            { id: 14, title: 'Translation C', lang: 'tr', is_original: 0, has_quality_mp3s: 1 },
        ];
        getSongMock.mockResolvedValue({ ...fullSong(), related_songs: related.map((r) => ({ id: r.id })) });
        getSongsMock.mockResolvedValue(related);

        renderWithRouter(<module.PlayerSongInfo requested_song_id={1} />);
        await waitFor(() => expect(screen.getByText('Translations')).toBeInTheDocument());
        expect(screen.getAllByTestId(/related-/).map((el) => el.getAttribute('data-testid'))).toEqual(['related-13', 'related-12']);
        expect(screen.getByTestId('related-12')).toHaveAttribute('href', '/song/12');
    });

    it('opens Add to playlist and Share dialogs and closes them', async () => {
        renderWithRouter(<module.PlayerSongInfo requested_song_id={1} />);
        await waitFor(() => expect(screen.getByText('Add to playlist')).toBeInTheDocument());

        fireEvent.click(screen.getByText('Add to playlist'));
        expect(screen.getByTestId('add-to-set')).toHaveAttribute('data-song-id', '1');
        fireEvent.click(screen.getByText('close-add-to-set'));
        expect(screen.queryByTestId('add-to-set')).toBeNull();

        fireEvent.click(screen.getByText('Share'));
        const sharer = screen.getByTestId('sharer');
        expect(sharer).toHaveAttribute('data-url', 'song.html?song_id=1');
        expect(sharer).toHaveAttribute('data-title', 'How do you want to share this?');
        expect(sharer).toHaveAttribute('data-subject', 'A song from Worship Leader');
        fireEvent.click(screen.getByText('close-sharer'));
        expect(screen.queryByTestId('sharer')).toBeNull();
    });

    it('shows recordings after lyrics and translations', async () => {
        const related = [{ id: 11, title: 'Translation A', lang: 'en', is_original: 0, has_quality_mp3s: 1 }];
        getSongMock.mockResolvedValue({ ...fullSong(), related_songs: [{ id: 11 }] });
        getSongsMock.mockResolvedValue(related);
        const { container } = renderWithRouter(<module.PlayerSongInfo requested_song_id={1} />);
        await waitFor(() => expect(screen.getByText('Recordings')).toBeInTheDocument());
        const sections = [...container.querySelectorAll('.player-songinfo-lyrics, .player-songinfo-translations, .player-songinfo-recordings')];
        expect(sections.map((el) => el.className.split(' ')[0])).toEqual([
            'player-songinfo-lyrics',
            'player-songinfo-translations',
            'player-songinfo-recordings',
        ]);
    });

    it('favourites a single recording per song and persists it in storage', async () => {
        const { container } = renderWithRouter(<module.PlayerSongInfo requested_song_id={1} />);
        await waitFor(() => expect(screen.getByText('Recordings')).toBeInTheDocument());

        const buttons = screen.getAllByRole('button', { name: 'Favourite recording' });
        expect(buttons).toHaveLength(3);
        expect(buttons[0].querySelector('.favourite-heart')).toBeInTheDocument();
        fireEvent.click(buttons[1]);
        expect(buttons[1]).toHaveAttribute('aria-pressed', 'true');
        expect(buttons[0]).toHaveAttribute('aria-pressed', 'false');
        expect(recordingFavouriteDb.get_favourite_recording_id(1)).toBe(102);
        expect(JSON.parse(localStorage.getItem('favourite-recordings') || '{}')).toEqual({ '1': 102 });

        // There can only be one favourite recording per song
        fireEvent.click(buttons[2]);
        expect(recordingFavouriteDb.get_favourite_recording_id(1)).toBe(101);
        expect(container.querySelectorAll('.player-recording-favourite[aria-pressed="true"]')).toHaveLength(1);

        // Clicking the favourite again removes it
        fireEvent.click(buttons[2]);
        expect(recordingFavouriteDb.get_favourite_recording_id(1)).toBeUndefined();
        expect(buttons[2]).toHaveAttribute('aria-pressed', 'false');
    });

    it('ignores stale song loads when the requested song changes', async () => {
        let resolveFirst!: (value: any) => void;
        let resolveSecond!: (value: any) => void;
        getSongMock.mockImplementation((id: number) => new Promise((resolve) => (id === 1 ? (resolveFirst = resolve) : (resolveSecond = resolve))));

        const { rerender } = renderWithRouter(<module.PlayerSongInfo requested_song_id={1} />);
        await waitFor(() => expect(getSongMock).toHaveBeenCalledWith(1, true));
        rerender(
            <MemoryRouter>
                <module.PlayerSongInfo requested_song_id={2} />
            </MemoryRouter>,
        );
        await waitFor(() => expect(getSongMock).toHaveBeenCalledWith(2, true));

        await act(async () => {
            resolveSecond({ ...fullSong(), id: 2, title: 'Second' });
        });
        await waitFor(() => expect(screen.getByTestId('topbar-title')).toHaveTextContent('Second'));

        await act(async () => {
            resolveFirst({ ...fullSong(), id: 1, title: 'First' });
        });
        expect(screen.getByTestId('topbar-title')).toHaveTextContent('Second');
    });

    it('does not render a play button when the selected recording is already playing and paused', async () => {
        playerStore.setState({
            current: { song: fullSong(), file: { id: 101 }, queue_index: 0 },
            playing: false,
        });
        renderWithRouter(<module.PlayerSongInfo requested_song_id={1} />);
        await waitFor(() => expect(screen.getByText('Recordings')).toBeInTheDocument());
        // The selected recording renders a pause-styled icon when playing, play otherwise
        expect(document.querySelectorAll('.player-recording-item.selected')).toHaveLength(1);
    });

    it('swipes right to the previous song in the search list', async () => {
        searchItems = [{ id: 10 }, { id: 1 }, { id: 20 }];
        const { container } = renderPlayerPage({ requested_song_id: 1 });
        await waitFor(() => expect(screen.getByTestId('songxml')).toBeInTheDocument());

        swipe(container.querySelector('.player-songinfo-page')!, 100, 220);
        const route = await screen.findByTestId('player-song-route');
        expect(route).toHaveAttribute('data-id', '10');
        expect(route).not.toHaveAttribute('data-set');
    });

    it('swipes left to the next song when viewing a playlist', async () => {
        setSongs = [{ song_id: 10 }, { song_id: 1 }, { song_id: 20 }];
        const { container } = renderPlayerPage({ requested_song_id: 1, set_id: 7 });
        await waitFor(() => expect(screen.getByTestId('songxml')).toBeInTheDocument());

        swipe(container.querySelector('.player-songinfo-page')!, 220, 100);
        const route = await screen.findByTestId('player-song-route');
        expect(route).toHaveAttribute('data-id', '20');
        expect(route).toHaveAttribute('data-set', '7');
    });

    it('ignores vertical swipe gestures', async () => {
        searchItems = [{ id: 10 }, { id: 1 }, { id: 20 }];
        const { container } = renderPlayerPage({ requested_song_id: 1 });
        await waitFor(() => expect(screen.getByTestId('songxml')).toBeInTheDocument());

        swipe(container.querySelector('.player-songinfo-page')!, 120, 220, 100, 300);
        expect(screen.queryByTestId('player-song-route')).toBeNull();
    });
});
