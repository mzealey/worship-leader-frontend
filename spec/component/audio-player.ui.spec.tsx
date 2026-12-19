import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createLangpackMock } from '../helpers/mocks/langpack';
import { renderWithProviders } from '../helpers/render';

vi.doMock('../../src/langpack', createLangpackMock);

let AudioPlayer: typeof import('../../src/component/audio-player').AudioPlayer;
const playMock = vi.fn().mockResolvedValue(undefined);
const pauseMock = vi.fn();

describe('AudioPlayer', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        playMock.mockClear();
        pauseMock.mockClear();
        vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(playMock);
        vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(pauseMock);

        vi.doMock('../../src/feedback', () => ({
            file_feedback: vi.fn(),
            song_feedback: vi.fn(),
        }));
        vi.doMock('../../src/file-download-utils', () => ({
            get_downloaded_file: vi.fn(),
            is_local_url_allowed: vi.fn(() => false),
        }));
        vi.doMock('../../src/page-padding', () => ({
            usePagePadding: vi.fn((sel: (s: any) => any) => sel({ top: 0, bottom: 0 })),
        }));
        vi.doMock('../../src/page/sharer', () => ({
            PageSharer: () => <div />,
        }));
        vi.doMock('../../src/component/file-download', () => ({
            DownloadButton: ({ file }: any) => <button data-testid="download-btn">{file?.id}</button>,
        }));
        vi.doMock('../../src/component/icons', () => ({
            PlaySong: () => <svg data-testid="icon-play" />,
            PauseSong: () => <svg data-testid="icon-pause" />,
            Download: () => <svg data-testid="icon-download" />,
            Sharer: () => <svg data-testid="icon-share" />,
            Share: () => <svg data-testid="icon-share" />,
            Play: () => <svg data-testid="icon-play" />,
            Pause: () => <svg data-testid="icon-pause" />,
            ReloadSong: () => <svg data-testid="icon-reload" />,
        }));

        const mod = await import('../../src/component/audio-player');
        AudioPlayer = mod.AudioPlayer;
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it('renders an audio player element', () => {
        const song = { id: 1, title: 'Test', lang: 'en' } as any;
        const file = { id: 10, type: 'mp3', path: '/test.mp3', name: 'Test' } as any;

        const { container } = renderWithProviders(<AudioPlayer song={song} file={file} />);
        expect(container).toBeTruthy();
    });

    it('shows download button', () => {
        const song = { id: 1, title: 'Test', lang: 'en' } as any;
        const file = { id: 10, type: 'mp3', path: '/test.mp3', name: 'Test' } as any;

        renderWithProviders(<AudioPlayer song={song} file={file} />);
        expect(screen.getByTestId('download-btn')).toBeInTheDocument();
    });

    it('renders with promo file type', () => {
        const song = { id: 1, title: 'Test', lang: 'en' } as any;
        const file = { id: 10, type: 'promomp3', path: '/test.mp3', name: 'Test' } as any;

        renderWithProviders(<AudioPlayer song={song} file={file} />);
        expect(screen.getByTestId('download-btn')).toBeInTheDocument();
    });

    it('clears the active player after pausing for two seconds', () => {
        vi.useFakeTimers();
        const song = { id: 1, title: 'Test', lang: 'en' } as any;
        const file = { id: 10, type: 'mp3', path: '/test.mp3', name: 'Test' } as any;
        const { container } = renderWithProviders(<AudioPlayer song={song} file={file} />);

        const playButton = container.querySelector('.playBtn')!;
        fireEvent.click(playButton);
        expect(container.querySelector('.sticky')).toBeInTheDocument();

        fireEvent.click(playButton);
        act(() => {
            vi.advanceTimersByTime(2000);
        });
        expect(container.querySelector('.sticky')).toBeNull();
    });

    it('updates the buffered bar on progress events', () => {
        const song = { id: 1, title: 'Test', lang: 'en' } as any;
        const file = { id: 10, type: 'mp3', path: '/test.mp3', name: 'Test', duration: 100 } as any;
        const { container } = renderWithProviders(<AudioPlayer song={song} file={file} />);
        const audio = container.querySelector('audio')!;
        Object.defineProperty(audio, 'duration', { configurable: true, value: 100 });
        Object.defineProperty(audio, 'buffered', { configurable: true, value: { length: 1, end: () => 50 } });

        fireEvent.progress(audio);

        const buffered = container.querySelector('.trackBuffered') as HTMLElement;
        expect(buffered.style.width).toBe('50%');
    });
});
