import { act, fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18nMock } from '../helpers/mocks/i18n';
import { renderWithProviders } from '../helpers/render';

let PlayerBar: typeof import('../../src/component/player-bar').PlayerBar;
let playerStore: any;
let registerAudioMock: ReturnType<typeof vi.fn>;

const song = (overrides: Record<string, unknown> = {}) =>
    ({
        id: 1,
        title: 'Amazing Grace',
        alternative_titles: ['Grace Amazing'],
        lang: 'en',
        files: [],
        albums: [{ album: { id: 5, image_path: 'kapak/cover.jpg', title: 'Album' } }],
        ...overrides,
    }) as any;

function makeTrack(overrides: Record<string, unknown> = {}) {
    return {
        song: song(),
        file: { id: 11, type: 'mp3', path: '/song.mp3', quality: 'good', duration: 120 },
        queue_index: 0,
        ...overrides,
    };
}

describe('PlayerBar', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        localStorage.removeItem('favourites');
        localStorage.removeItem('favourite-recordings');
        vi.doMock('../../src/i18n', createI18nMock);
        vi.doMock('../../src/page/add-to-set', () => ({
            DialogAddToSet: ({ song_id, onClose }: any) => (
                <div data-testid="add-to-playlist" data-song-id={song_id}>
                    <button onClick={onClose}>close-add-to-playlist</button>
                </div>
            ),
        }));
        vi.doMock('../../src/page/sharer', () => ({
            PageSharer: ({ url, subject, title, onClose }: any) => (
                <div data-testid="sharer" data-url={url} data-subject={subject}>
                    {title}
                    <button onClick={onClose}>close-sharer</button>
                </div>
            ),
        }));
        registerAudioMock = vi.fn();
        vi.doMock('../../src/player-store', async () => {
            const { create } = await import('zustand');
            playerStore = create((set: any) => ({
                current: undefined,
                playing: false,
                loading: false,
                progress: 0,
                duration: 0,
                buffered: 0,
                buffering: false,
                shuffle: false,
                order_pos: 0,
                togglePlay: vi.fn(),
                playNext: vi.fn(),
                playPrev: vi.fn(),
                setShuffle: vi.fn((value: boolean) => set({ shuffle: value })),
                seekTo: vi.fn(),
                syncShuffle: vi.fn(),
            }));
            return { usePlayerStore: playerStore, register_player_audio: registerAudioMock };
        });
        const mod = await import('../../src/component/player-bar');
        PlayerBar = mod.PlayerBar;
    });

    it('shows an empty bar with disabled transport controls', () => {
        const { container } = renderWithProviders(<PlayerBar />);
        expect(screen.getByText('No song playing')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
        expect(screen.getByRole('button', { name: 'Play' })).toBeDisabled();
        expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
        expect(screen.getByRole('slider', { name: 'Seek' })).toBeDisabled();
        expect(container.querySelector('.player-bar-empty')).toBeTruthy();
        expect(container.querySelector('.player-bar-art-placeholder')).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'My Favourite' })).toBeNull();
        expect(screen.queryByRole('button', { name: 'Add to playlist' })).toBeNull();
        expect(screen.queryByRole('button', { name: 'Share' })).toBeNull();
        expect(playerStore.getState().syncShuffle).toHaveBeenCalledTimes(1);
    });

    it('renders the current track, album art, times and active shuffle', () => {
        playerStore.setState({
            current: makeTrack(),
            playing: true,
            duration: 125,
            progress: 5,
            buffered: 62.5,
            shuffle: true,
            order_pos: 1,
        });
        const { container } = renderWithProviders(<PlayerBar />);

        expect(screen.getByText('Amazing Grace')).toBeInTheDocument();
        expect(screen.getByText('Grace Amazing')).toBeInTheDocument();
        expect(container.querySelector('.player-bar-art')).toHaveAttribute('src', 'kapak/large/cover.jpg');
        expect(screen.getByText('0:05')).toBeInTheDocument();
        expect(screen.getByText('2:05')).toBeInTheDocument();
        expect(container.querySelector('.player-bar-shuffle.active')).toBeTruthy();
        expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Previous' })).not.toBeDisabled();
        expect(screen.getByRole('button', { name: 'Next' })).not.toBeDisabled();
        expect(container.querySelector<HTMLElement>('.player-bar-slider-buffered')!.style.width).toBe('50%');
    });

    it('applies favourite, add to playlist and share actions to the active song', async () => {
        playerStore.setState({ current: makeTrack() });
        renderWithProviders(<PlayerBar />);

        const favouriteButton = screen.getByRole('button', { name: 'My Favourite' });
        const addToPlaylistButton = screen.getByRole('button', { name: 'Add to playlist' });
        const shareButton = screen.getByRole('button', { name: 'Share' });
        for (const button of [favouriteButton, addToPlaylistButton, shareButton]) {
            expect(button).toHaveClass('MuiIconButton-sizeSmall');
            expect(button.textContent).toBe('');
        }

        const fav = await import('../../src/favourite-db');
        fireEvent.click(favouriteButton);
        expect(fav.FAVOURITE_DB.get_favourite(1)).toBe(true);

        fireEvent.click(addToPlaylistButton);
        expect(screen.getByTestId('add-to-playlist')).toHaveAttribute('data-song-id', '1');
        fireEvent.click(screen.getByText('close-add-to-playlist'));
        expect(screen.queryByTestId('add-to-playlist')).toBeNull();

        fireEvent.click(shareButton);
        expect(screen.getByTestId('sharer')).toHaveAttribute('data-url', 'song.html?song_id=1');
        expect(screen.getByTestId('sharer')).toHaveAttribute('data-subject', 'A song from Worship Leader');
        fireEvent.click(screen.getByText('close-sharer'));
        expect(screen.queryByTestId('sharer')).toBeNull();
    });

    it('falls back to the file duration when the audio duration is not loaded yet', () => {
        playerStore.setState({ current: makeTrack(), duration: 0, progress: 4 });
        renderWithProviders(<PlayerBar />);
        expect(screen.getByText('2:00')).toBeInTheDocument();
        expect(screen.queryByText('NaN:NaN')).toBeNull();
    });

    it('handles transport and shuffle button clicks', () => {
        const state = playerStore.getState();
        playerStore.setState({ current: makeTrack(), playing: false, shuffle: false, order_pos: 0 });
        renderWithProviders(<PlayerBar />);

        fireEvent.click(screen.getByRole('button', { name: 'Play' }));
        expect(playerStore.getState().togglePlay).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByRole('button', { name: 'Next' }));
        expect(playerStore.getState().playNext).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
        expect(playerStore.getState().playPrev).not.toHaveBeenCalled(); // disabled at start

        fireEvent.click(screen.getByRole('button', { name: 'Shuffle' }));
        expect(playerStore.getState().shuffle).toBe(true);
        expect(playerStore.getState().shuffle).toBe(true);
        expect(state.setShuffle).toHaveBeenCalledWith(true);
    });

    it('enables previous when not at the start and disables controls while loading', () => {
        playerStore.setState({ current: makeTrack(), order_pos: 2 });
        const { rerender } = renderWithProviders(<PlayerBar />);
        fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
        expect(playerStore.getState().playPrev).toHaveBeenCalledTimes(1);

        playerStore.setState({ loading: true });
        rerender(<PlayerBar />);
        expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
        expect(screen.getByRole('button', { name: 'Play' })).toBeDisabled();
        expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    });

    it('registers the audio element and seeks through the slider', () => {
        playerStore.setState({ current: makeTrack(), duration: 100, progress: 0 });
        const { container, unmount } = renderWithProviders(<PlayerBar />);
        const audio = container.querySelector('audio')!;
        expect(registerAudioMock).toHaveBeenCalledWith(audio);

        const slider = screen.getByRole('slider', { name: 'Seek' });
        fireEvent.keyDown(slider, { key: 'ArrowRight' });
        expect(playerStore.getState().seekTo).toHaveBeenCalledWith(0.1);

        unmount();
        expect(registerAudioMock).toHaveBeenLastCalledWith(null);
    });

    it('updates progress, duration, buffered and buffering from audio events', () => {
        playerStore.setState({ current: makeTrack(), playing: false, buffering: false, progress: 0, duration: 0 });
        const { container } = renderWithProviders(<PlayerBar />);
        const audio = container.querySelector('audio')!;
        Object.defineProperty(audio, 'currentTime', { configurable: true, writable: true, value: 0 });
        Object.defineProperty(audio, 'duration', { configurable: true, writable: true, value: 80 });
        const buffered = { length: 2, end: (i: number) => (i === 0 ? 20 : 55) };
        Object.defineProperty(audio, 'buffered', { configurable: true, value: buffered });

        act(() => {
            audio.currentTime = 12;
            fireEvent.timeUpdate(audio);
        });
        expect(playerStore.getState().progress).toBe(12);
        expect(playerStore.getState().duration).toBe(80);
        expect(playerStore.getState().buffering).toBe(false);

        act(() => {
            Object.defineProperty(audio, 'duration', { configurable: true, writable: true, value: 90 });
            fireEvent.progress(audio);
        });
        expect(playerStore.getState().buffered).toBe(55);
        expect(playerStore.getState().duration).toBe(90);

        act(() => {
            fireEvent.waiting(audio);
        });
        expect(playerStore.getState().buffering).toBe(true);
        expect(container.querySelector('.player-bar-slider-buffering')).toBeTruthy();

        act(() => {
            fireEvent.playing(audio);
        });
        expect(playerStore.getState().playing).toBe(true);
        expect(playerStore.getState().buffering).toBe(false);

        act(() => {
            fireEvent.pause(audio);
        });
        expect(playerStore.getState().playing).toBe(false);
    });

    it('advances on ended and resets state on error', () => {
        playerStore.setState({ current: makeTrack(), progress: 30, playing: true, loading: true, buffering: true });
        const { container } = renderWithProviders(<PlayerBar />);
        const audio = container.querySelector('audio')!;

        act(() => {
            fireEvent.ended(audio);
        });
        expect(playerStore.getState().progress).toBe(0);
        expect(playerStore.getState().playing).toBe(false);
        expect(playerStore.getState().playNext).toHaveBeenCalledTimes(1);

        act(() => {
            fireEvent.error(audio);
        });
        expect(playerStore.getState().buffering).toBe(false);
        expect(playerStore.getState().playing).toBe(false);
        expect(playerStore.getState().loading).toBe(false);
    });

    it('handles time updates without a loaded duration and progress events without duration', () => {
        playerStore.setState({ current: makeTrack(), duration: 45 });
        const { container } = renderWithProviders(<PlayerBar />);
        const audio = container.querySelector('audio')!;
        Object.defineProperty(audio, 'currentTime', { configurable: true, writable: true, value: 0 });
        Object.defineProperty(audio, 'duration', { configurable: true, writable: true, value: Number.NaN });
        Object.defineProperty(audio, 'buffered', { configurable: true, value: { length: 0 } });

        act(() => {
            audio.currentTime = 5;
            fireEvent.timeUpdate(audio);
        });
        expect(playerStore.getState().duration).toBe(45);
        expect(playerStore.getState().progress).toBe(5);

        act(() => {
            Object.defineProperty(audio, 'duration', { configurable: true, writable: true, value: 70 });
            fireEvent.progress(audio);
        });
        expect(playerStore.getState().buffered).toBe(0);
        expect(playerStore.getState().duration).toBe(70);
    });

    it('renders a placeholder title when the song has no title and no alt titles', () => {
        playerStore.setState({ current: makeTrack({ song: song({ title: '', alternative_titles: [] }) }) });
        renderWithProviders(<PlayerBar />);
        expect(screen.getByText('No song playing')).toBeInTheDocument();
        expect(screen.queryByText('Grace Amazing')).toBeNull();
    });
});
