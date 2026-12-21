import { act, fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18nMock } from '../helpers/mocks/i18n';
import { renderWithProviders } from '../helpers/render';

const YOUTUBE_ORIGIN = 'https://www.youtube.com';

let YouTubeMiniPlayer: typeof import('../../src/component/youtube-player').YouTubeMiniPlayer;
let open_youtube_video: typeof import('../../src/component/youtube-player').open_youtube_video;
let useYouTubePlayer: typeof import('../../src/component/youtube-player').useYouTubePlayer;
let useActivePlayer: typeof import('../../src/active-player').useActivePlayer;
let fileFeedback: ReturnType<typeof vi.fn>;
let tryWindowOpen: ReturnType<typeof vi.fn>;

const song = { id: 1, title: 'My Song' } as any;
const file = { id: 30, type: 'video', path: 'https://youtu.be/yt123' } as any;

function fakeIframeWindow(iframe: HTMLIFrameElement) {
    const postMessage = vi.fn();
    const win = { postMessage };
    Object.defineProperty(iframe, 'contentWindow', { configurable: true, value: win });
    return win;
}

function getIframe(container: HTMLElement) {
    return container.querySelector('iframe') as HTMLIFrameElement;
}

function dispatchYouTubeMessage(data: unknown, source: unknown, origin = YOUTUBE_ORIGIN) {
    window.dispatchEvent(new MessageEvent('message', { data: JSON.stringify(data), origin, source: source as any }));
}

describe('YouTubeMiniPlayer', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        fileFeedback = vi.fn();
        tryWindowOpen = vi.fn().mockResolvedValue('opened');

        vi.doMock('../../src/i18n', createI18nMock);
        vi.doMock('../../src/feedback', () => ({ file_feedback: fileFeedback }));
        vi.doMock('../../src/file-download-utils', () => ({ try_window_open_download: tryWindowOpen }));
        vi.doMock('../../src/page-padding', () => ({
            usePagePadding: (selector: (state: { bottom: number; top: number }) => unknown) => selector({ bottom: 50, top: 0 }),
        }));
        vi.doMock('../../src/component/icons', () => ({
            Close: () => <svg data-testid="close-icon" />,
            Video: () => <svg data-testid="video-icon" />,
        }));

        const mod = await import('../../src/component/youtube-player');
        YouTubeMiniPlayer = mod.YouTubeMiniPlayer;
        open_youtube_video = mod.open_youtube_video;
        useYouTubePlayer = mod.useYouTubePlayer;
        ({ useActivePlayer } = await import('../../src/active-player'));
    });

    it('renders nothing until a video is opened', () => {
        const { container } = renderWithProviders(<YouTubeMiniPlayer />);
        expect(container.querySelector('.youtube-mini-player')).toBeNull();
    });

    it('opens an inline YouTube embed in the floating mini player', () => {
        const { container } = renderWithProviders(<YouTubeMiniPlayer />);

        act(() => open_youtube_video(song, file, 'yt123'));

        const player = container.querySelector('.youtube-mini-player') as HTMLElement;
        expect(player).toBeInTheDocument();
        expect(player.style.bottom).toBe('62px');
        expect(screen.getByText('My Song')).toBeInTheDocument();

        const iframe = getIframe(container);
        const url = new URL(iframe.src);
        expect(url.origin + url.pathname).toBe(`${YOUTUBE_ORIGIN}/embed/yt123`);
        expect(url.searchParams.get('enablejsapi')).toBe('1');
        expect(url.searchParams.get('playsinline')).toBe('1');
        expect(url.searchParams.get('autoplay')).toBe('1');
        expect(url.searchParams.get('origin')).toBe(window.location.origin);
        expect(iframe.getAttribute('allow')).toContain('picture-in-picture');
        expect(iframe.allowFullscreen).toBe(true);
    });

    it('starts playback on ready and tracks playback feedback and state', () => {
        const { container } = renderWithProviders(<YouTubeMiniPlayer />);
        act(() => open_youtube_video(song, file, 'yt123'));
        const iframe = getIframe(container);
        const iframeWindow = fakeIframeWindow(iframe);

        act(() => {
            dispatchYouTubeMessage({ event: 'onReady' }, iframeWindow);
        });
        const [payload, targetOrigin] = iframeWindow.postMessage.mock.calls[0];
        expect(JSON.parse(payload)).toMatchObject({ event: 'command', func: 'playVideo' });
        expect(targetOrigin).toBe(YOUTUBE_ORIGIN);

        act(() => {
            useActivePlayer.setState({ activeFileId: 55 });
        });
        act(() => {
            dispatchYouTubeMessage({ event: 'onStateChange', info: 1 }, iframeWindow);
        });
        expect(useYouTubePlayer.getState().playing).toBe(true);
        expect(useActivePlayer.getState().activeFileId).toBeUndefined();
        expect(fileFeedback).toHaveBeenCalledTimes(1);
        expect(fileFeedback).toHaveBeenCalledWith('watch', 1, 30);

        // Repeated playing notifications do not duplicate watch feedback.
        act(() => {
            dispatchYouTubeMessage({ event: 'onStateChange', info: 1 }, iframeWindow);
        });
        expect(fileFeedback).toHaveBeenCalledTimes(1);

        act(() => {
            dispatchYouTubeMessage({ event: 'onStateChange', info: 2 }, iframeWindow);
        });
        expect(useYouTubePlayer.getState().playing).toBe(false);
    });

    it('handles infoDelivery messages and ignores unrelated ones', () => {
        const { container } = renderWithProviders(<YouTubeMiniPlayer />);
        act(() => open_youtube_video(song, file, 'yt123'));
        const iframe = getIframe(container);
        const iframeWindow = fakeIframeWindow(iframe);
        const otherWindow = { postMessage: vi.fn() };

        act(() => {
            dispatchYouTubeMessage({ event: 'onStateChange', info: 1 }, iframeWindow, 'https://evil.example');
            dispatchYouTubeMessage({ event: 'onStateChange', info: 1 }, otherWindow);
            window.dispatchEvent(new MessageEvent('message', { data: '{not json', origin: YOUTUBE_ORIGIN, source: iframeWindow as any }));
        });
        expect(fileFeedback).not.toHaveBeenCalled();
        expect(useYouTubePlayer.getState().playing).toBe(false);

        act(() => {
            dispatchYouTubeMessage({ event: 'infoDelivery', info: { playerState: 1 } }, iframeWindow);
        });
        expect(useYouTubePlayer.getState().playing).toBe(true);
        expect(fileFeedback).toHaveBeenCalledWith('watch', 1, 30);
    });

    it('pauses audio when a video opens and pauses the video when audio starts', () => {
        const { container } = renderWithProviders(<YouTubeMiniPlayer />);
        useActivePlayer.setState({ activeFileId: 99 });

        act(() => open_youtube_video(song, file, 'yt123'));
        expect(useActivePlayer.getState().activeFileId).toBeUndefined();

        const iframe = getIframe(container);
        const iframeWindow = fakeIframeWindow(iframe);
        act(() => {
            dispatchYouTubeMessage({ event: 'onStateChange', info: 1 }, iframeWindow);
        });
        iframeWindow.postMessage.mockClear();

        act(() => {
            useActivePlayer.setState({ activeFileId: 42 });
        });
        expect(iframeWindow.postMessage).toHaveBeenCalledTimes(1);
        const [payload, targetOrigin] = iframeWindow.postMessage.mock.calls[0];
        expect(JSON.parse(payload)).toMatchObject({ event: 'command', func: 'pauseVideo' });
        expect(targetOrigin).toBe(YOUTUBE_ORIGIN);
        expect(useYouTubePlayer.getState().playing).toBe(false);
    });

    it('opens the video externally and closes the mini player', () => {
        const { container } = renderWithProviders(<YouTubeMiniPlayer />);
        act(() => open_youtube_video(song, file, 'yt123'));

        fireEvent.click(screen.getByTitle('Youtube'));
        expect(tryWindowOpen).toHaveBeenCalledWith('https://youtube.com/watch?v=yt123');
        expect(fileFeedback).toHaveBeenCalledWith('watch', 1, 30);

        fireEvent.click(screen.getByTitle('Close'));
        expect(container.querySelector('.youtube-mini-player')).toBeNull();
        expect(useYouTubePlayer.getState().item).toBeNull();
    });

    it('does not reload the same video when opened again', () => {
        const { container } = renderWithProviders(<YouTubeMiniPlayer />);
        act(() => open_youtube_video(song, file, 'yt123'));
        const firstItem = useYouTubePlayer.getState().item;
        const firstIframe = getIframe(container);

        act(() => open_youtube_video(song, file, 'yt123'));
        expect(useYouTubePlayer.getState().item).toBe(firstItem);
        expect(getIframe(container)).toBe(firstIframe);

        act(() => open_youtube_video(song, { ...file }, 'different'));
        expect(getIframe(container).src).toContain('/embed/different');
        expect(useYouTubePlayer.getState().playing).toBe(false);
    });
});
