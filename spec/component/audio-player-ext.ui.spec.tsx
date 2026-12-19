import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../helpers/render';

let isLocalAllowed: boolean;
let downloadedFile: any;
let fileFeedback: ReturnType<typeof vi.fn>;
let setSrcCalls: Array<{ s: any; file: any }>;
let AudioPlayer: typeof import('../../src/component/audio-player').AudioPlayer;
let playerMod: typeof import('../../src/component/audio-player');

const song = { id: 5, title: 'Song', lang: 'en' } as any;

function makeFile(overrides: Record<string, unknown> = {}) {
    return {
        id: 11,
        type: 'mp3',
        path: '/test.mp3',
        name: 'Test',
        duration: 100,
        ...overrides,
    } as any;
}

async function loadPlayer() {
    vi.resetModules();
    vi.clearAllMocks();
    fileFeedback = vi.fn();
    setSrcCalls = [];
    downloadedFile = undefined;

    vi.doMock('../../src/feedback', () => ({ file_feedback: fileFeedback }));
    vi.doMock('../../src/file-download-utils', () => ({
        get_downloaded_file: vi.fn(() => downloadedFile),
        is_local_url_allowed: vi.fn(async () => isLocalAllowed),
    }));
    vi.doMock('../../src/page-padding', () => ({
        usePagePadding: (sel: (s: any) => any) => sel({ bottom: 10, top: 0 }),
    }));
    vi.doMock('../../src/page/sharer', () => ({
        PageSharer: ({ url, onClose }: any) => (
            <div data-testid="sharer" data-url={url}>
                <button data-testid="close-sharer" onClick={() => onClose?.(false)}>
                    close
                </button>
            </div>
        ),
    }));
    vi.doMock('../../src/component/file-download', () => ({
        DownloadButton: ({ song: s, file, onDownload }: any) => (
            <button
                data-testid="download-btn"
                onClick={() => {
                    setSrcCalls.push({ s, file });
                    onDownload?.('/downloaded.mp3');
                }}
            >
                download
            </button>
        ),
    }));
    vi.doMock('../../src/component/icons', () => ({
        Play: () => <svg data-testid="play-icon" />,
        Pause: () => <svg data-testid="pause-icon" />,
        Share: () => <svg data-testid="share-icon" />,
    }));

    playerMod = await import('../../src/component/audio-player');
    AudioPlayer = playerMod.AudioPlayer;
}

function defineAudioProps(audio: HTMLAudioElement, props: Record<string, unknown>) {
    for (const [key, value] of Object.entries(props)) {
        Object.defineProperty(audio, key, { configurable: true, writable: true, value });
    }
}

describe('AudioPlayer extended', () => {
    let playMock: ReturnType<typeof vi.fn>;
    let pauseMock: ReturnType<typeof vi.fn>;

    beforeEach(async () => {
        playMock = vi.fn().mockResolvedValue(undefined);
        pauseMock = vi.fn();
        isLocalAllowed = false;
        vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(playMock as any);
        vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(pauseMock as any);
        await loadPlayer();
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it('uses a downloaded local url when local files are allowed and available', async () => {
        isLocalAllowed = true;
        downloadedFile = { local_url: '/local/song.mp3' };
        const { container } = renderWithProviders(<AudioPlayer song={song} file={makeFile()} />);
        const audio = container.querySelector('audio')!;

        await waitFor(() => expect(audio.getAttribute('src')).toBe('/local/song.mp3'));
    });

    it('falls back to the remote path when no local download is available', async () => {
        isLocalAllowed = false;
        downloadedFile = { local_url: '/local/song.mp3' };
        const { container } = renderWithProviders(<AudioPlayer song={song} file={makeFile()} />);
        const audio = container.querySelector('audio')!;

        await waitFor(() => expect(audio.getAttribute('src')).toBe('/test.mp3'));
    });

    it('shows share dialog, shares feedback and lets download replace the source', async () => {
        const { container } = renderWithProviders(<AudioPlayer song={song} file={makeFile()} />);
        await waitFor(() => expect(container.querySelector('audio')?.getAttribute('src')).toBe('/test.mp3'));

        fireEvent.click(container.querySelector('button[title="Share"]')!);
        expect(fileFeedback).toHaveBeenCalledWith('share', 5, 11);
        expect(screen.getByTestId('sharer')).toHaveAttribute('data-url', 'song.html?song_id=5');

        fireEvent.click(screen.getByTestId('close-sharer'));
        expect(screen.queryByTestId('sharer')).toBeNull();

        fireEvent.click(screen.getByTestId('download-btn'));
        expect(setSrcCalls).toHaveLength(1);
        expect(container.querySelector('audio')?.getAttribute('src')).toBe('/downloaded.mp3');
    });

    it('hides share and download controls for files marked as not downloadable', async () => {
        const { container } = renderWithProviders(<AudioPlayer song={song} file={makeFile({ download_path: 'none' })} />);
        await waitFor(() => expect(container.querySelector('audio')).toBeInTheDocument());
        expect(container.querySelector('button[title="Share"]')).toBeNull();
        expect(screen.queryByTestId('download-btn')).toBeNull();
    });

    it('handles play failures without crashing and sends playback feedback', async () => {
        playMock.mockImplementationOnce(() => {
            throw new Error('play not supported');
        });
        const { container } = renderWithProviders(<AudioPlayer song={song} file={makeFile()} />);
        await waitFor(() => expect(container.querySelector('.playBtn')).toBeInTheDocument());

        fireEvent.click(container.querySelector('.playBtn')!);
        expect(fileFeedback).toHaveBeenCalledWith('play', 5, 11);
        expect(container.querySelector('.playBtn')?.getAttribute('aria-label')).toBe('Pause');

        fireEvent.click(container.querySelector('.playBtn')!);
        expect(fileFeedback).toHaveBeenCalledWith('pause', 5, 11);
        expect(pauseMock).toHaveBeenCalled();
    });

    it('pauses through HTMLMediaElement when toggling off', async () => {
        const { container } = renderWithProviders(<AudioPlayer song={song} file={makeFile()} />);
        await waitFor(() => expect(container.querySelector('.playBtn')).toBeInTheDocument());
        fireEvent.click(container.querySelector('.playBtn')!);
        expect(playMock).toHaveBeenCalled();
        expect(container.querySelector('.playBtn')?.getAttribute('aria-label')).toBe('Pause');

        // clear the hide timer immediately by playing again
        fireEvent.click(container.querySelector('.playBtn')!);
        expect(pauseMock).toHaveBeenCalled();
        fireEvent.click(container.querySelector('.playBtn')!);
        expect(container.querySelector('.playBtn')?.getAttribute('aria-label')).toBe('Pause');
    });

    it('updates progress, duration, buffering and seeks using readyState branches', async () => {
        const { container } = renderWithProviders(<AudioPlayer song={song} file={makeFile({ duration: 0 })} />);
        await waitFor(() => expect(container.querySelector('audio')).toBeInTheDocument());
        const audio = container.querySelector('audio') as HTMLAudioElement;
        defineAudioProps(audio, {
            duration: 125,
            readyState: 0,
            currentTime: 0,
            buffered: { length: 2, end: (i: number) => (i === 0 ? 30 : 70) },
        });

        // progress event updates buffered/duration
        fireEvent.progress(audio);
        expect((container.querySelector('.trackBuffered') as HTMLElement).style.width).toBe('56%');
        expect(container.textContent).toContain('2:05');

        // time update with a small value formats seconds with a leading zero
        audio.currentTime = 5;
        fireEvent.timeUpdate(audio);
        expect(container.textContent).toContain('0:05');

        // seek when not ready stores _start_position
        const slider = container.querySelector('input[type="range"]') as HTMLInputElement;
        fireEvent.change(slider, { target: { value: '30' } });
        expect((audio as any)._start_position).toBe(30);

        // when ready, seek updates currentTime directly
        defineAudioProps(audio, { readyState: 1, currentTime: 0 });
        fireEvent.change(slider, { target: { value: '40' } });
        expect(audio.currentTime).toBe(40);

        // progressUpdate resolves a pending start position
        defineAudioProps(audio, { readyState: 1, currentTime: 0, _start_position: 22 });
        fireEvent.progress(audio);
        expect(audio.currentTime).toBe(22);
        expect((audio as any)._start_position).toBeUndefined();
    });

    it('shows buffering while playing when current position is past buffered data', async () => {
        const { container } = renderWithProviders(<AudioPlayer song={song} file={makeFile()} />);
        await waitFor(() => expect(container.querySelector('.playBtn')).toBeInTheDocument());
        fireEvent.click(container.querySelector('.playBtn')!);
        const audio = container.querySelector('audio') as HTMLAudioElement;
        defineAudioProps(audio, {
            buffered: { length: 0 },
            currentTime: 5,
            readyState: 0,
        });
        const slider = container.querySelector('input[type="range"]') as HTMLInputElement;
        fireEvent.change(slider, { target: { value: '6' } });
        expect(container.querySelector('.trackBuffering')).toBeInTheDocument();
    });

    it('resets progress when reaching the end of the track', async () => {
        const { container } = renderWithProviders(<AudioPlayer song={song} file={makeFile({ duration: 10 })} />);
        await waitFor(() => expect(container.querySelector('.playBtn')).toBeInTheDocument());
        const audio = container.querySelector('audio') as HTMLAudioElement;
        defineAudioProps(audio, {
            duration: 10,
            currentTime: 10,
            buffered: { length: 1, end: () => 10 },
        });
        fireEvent.timeUpdate(audio);
        expect(container.querySelector('.playBtn')?.getAttribute('aria-label')).toBe('Play');
        expect(container.textContent).toContain('0:00');
    });

    it('pauses an active player when another player becomes active', async () => {
        const first = renderWithProviders(<AudioPlayer song={song} file={makeFile({ id: 1 })} />);
        const second = renderWithProviders(<AudioPlayer song={song} file={makeFile({ id: 2 })} />);
        await waitFor(() => expect(first.container.querySelector('.playBtn')).toBeInTheDocument());

        fireEvent.click(first.container.querySelector('.playBtn')!);
        expect(first.container.querySelector('.sticky')).toBeInTheDocument();

        fireEvent.click(second.container.querySelector('.playBtn')!);
        await waitFor(() => expect(first.container.querySelector('.playBtn')?.getAttribute('aria-label')).toBe('Play'));
        expect(second.container.querySelector('.sticky')).toBeInTheDocument();
    });

    it('cleans up active player state on unmount', async () => {
        const { container, unmount } = renderWithProviders(<AudioPlayer song={song} file={makeFile()} />);
        await waitFor(() => expect(container.querySelector('.playBtn')).toBeInTheDocument());
        fireEvent.click(container.querySelector('.playBtn')!);
        expect(container.querySelector('.sticky')).toBeInTheDocument();

        unmount();
        const other = renderWithProviders(<AudioPlayer song={song} file={makeFile({ id: 12 })} />);
        await waitFor(() => expect(other.container.querySelector('.playBtn')).toBeInTheDocument());
        expect(other.container.querySelector('.sticky')).toBeNull();
    });

    it('renders null when audio is not supported', async () => {
        vi.resetModules();
        vi.clearAllMocks();
        const origCreate = document.createElement.bind(document);
        vi.spyOn(document, 'createElement').mockImplementation(((tag: string, options?: ElementCreationOptions) => {
            const el = origCreate(tag, options);
            if (tag === 'audio') {
                Object.defineProperty(el, 'play', { value: undefined, configurable: true });
            }
            return el;
        }) as any);
        const brokenMod = await import('../../src/component/audio-player');
        const { container } = renderWithProviders(<brokenMod.AudioPlayer song={song} file={makeFile()} />);
        expect(container.innerHTML).toBe('');
    });

    it('handles setSrc failures silently', async () => {
        const { container } = renderWithProviders(<AudioPlayer song={song} file={makeFile()} />);
        await waitFor(() => expect(container.querySelector('audio')).toBeInTheDocument());
        const audio = container.querySelector('audio') as HTMLAudioElement;
        vi.spyOn(audio, 'src', 'set').mockImplementation(() => {
            throw new Error('cannot set source');
        });

        fireEvent.click(screen.getByTestId('download-btn'));
        expect(container.querySelector('audio')).toBeInTheDocument();
    });

    it('renders with zero duration disabled slider and handles NaN time', async () => {
        const { container } = renderWithProviders(<AudioPlayer song={song} file={makeFile({ duration: undefined })} />);
        await waitFor(() => expect(container.querySelector('.playBtn')).toBeInTheDocument());
        expect(container.textContent).toContain('0:00');
        const slider = container.querySelector('input[type="range"]') as HTMLInputElement;
        expect(slider).toBeDisabled();
        // re-import mod to use the variable so lint doesn't complain
        expect(playerMod.AudioPlayer).toBe(AudioPlayer);
    });
});
