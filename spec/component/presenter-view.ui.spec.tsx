import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Subject } from '../../src/observable';

let PresenterView: typeof import('../../src/component/presenter-view').PresenterView;
let presentation: any;
let presentationSubject: Subject<any>;
let castState: { supported: boolean; available: boolean; active: boolean };
let resizeCallback: (() => void) | undefined;
let initialZoom: number;

describe('PresenterView', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        presentationSubject = new Subject();
        presentation = {
            send_msg: vi.fn(),
            exit_cast_mode: vi.fn(),
            is_casting: () => true,
            enter_cast_mode: vi.fn(),
            subject: presentationSubject,
            is_dual: false,
        };
        castState = { supported: true, available: true, active: true };
        resizeCallback = undefined;
        initialZoom = 0;

        vi.doMock('../../src/dual-present', () => ({
            get_presentation: vi.fn().mockResolvedValue(presentation),
            useCast: vi.fn((selector: (s: any) => any) => selector(castState)),
        }));
        vi.doMock('../../src/persistent-storage.es5', () => ({
            persistentStorage: {
                get: vi.fn(),
                set: vi.fn(),
                getObj: vi.fn(() => initialZoom),
                setObj: vi.fn(),
            },
        }));
        vi.doMock('../../src/resize-watcher', () => ({
            on_resize: vi.fn((fn: () => void) => {
                resizeCallback = fn;
                return { unsubscribe: vi.fn() };
            }),
        }));
        vi.doMock('../../src/songxml-util', () => ({
            songxml_to_divs: vi.fn().mockReturnValue('<div>songxml content</div>'),
            format_html_chords: vi.fn(),
        }));
        vi.doMock('../../src/util', () => ({
            is_rtl: () => false,
            is_vertical_lang: (lang: string) => lang === 'mn-TR',
        }));
        vi.doMock('../../src/component/icons', () => ({
            ZoomIn: () => <svg data-testid="icon-zoom-in" />,
            ZoomOut: () => <svg data-testid="icon-zoom-out" />,
            BlankScreen: () => <svg data-testid="icon-blank" />,
            UnblankScreen: () => <svg data-testid="icon-unblank" />,
            ExitPresent: () => <svg data-testid="icon-exit" />,
            ScrollUp: () => <svg data-testid="icon-scroll-up" />,
            ScrollDown: () => <svg data-testid="icon-scroll-down" />,
            ScrollLeft: () => <svg data-testid="icon-scroll-left" />,
            ScrollRight: () => <svg data-testid="icon-scroll-right" />,
            PresentFullScreen: () => <svg data-testid="icon-fullscreen" />,
            PresentZoomIn: () => <svg data-testid="icon-zoom-in" />,
            PresentZoomOut: () => <svg data-testid="icon-zoom-out" />,
            PresentBlank: () => <svg data-testid="icon-blank" />,
            PresentUnBlank: () => <svg data-testid="icon-unblank" />,
        }));

        const mod = await import('../../src/component/presenter-view');
        PresenterView = mod.PresenterView;
    });

    it('returns null when cast not active', async () => {
        castState.active = false;
        const song = { id: 1, title: 'Test', lang: 'en', songxml: '<song/>' } as any;
        const { container } = render(<PresenterView song={song} />);
        await waitFor(() => expect(presentation).toBeDefined());
        expect(container.textContent).toBe('');
    });

    it('updates presentation size, responds to messages and controls, and cleans up', async () => {
        const song = { id: 1, title: 'Test', lang: 'en', songxml: '<song/>' } as any;
        const { unmount } = render(<PresenterView song={song} />);

        const iframe = await waitFor(() => {
            const el = document.querySelector('iframe') as HTMLIFrameElement;
            expect(el).not.toBeNull();
            return el;
        });
        // Ensure the mount effect has run and registered its resize callback.
        await waitFor(() => expect(resizeCallback).toBeTypeOf('function'));
        const container = document.querySelector('.iframe-container') as HTMLDivElement;
        Object.defineProperty(container, 'clientWidth', { configurable: true, value: 600 });
        Object.defineProperty(container, 'clientHeight', { configurable: true, value: 400 });
        Object.defineProperty(container, 'offsetHeight', { configurable: true, value: 420 });

        const fakeContentWindow = { postMessage: vi.fn() };
        Object.defineProperty(iframe, 'contentWindow', { configurable: true, value: fakeContentWindow });

        act(() => {
            resizeCallback?.();
        });
        expect(container.style.height).toBe('400px');

        act(() => {
            presentationSubject.next({ cast_size: { width: 800, height: 600 } });
        });
        expect(container.style.height).toBe('450px');
        expect(presentation.send_msg).toHaveBeenCalledWith(expect.objectContaining({ html: expect.stringContaining('songxml content') }));

        act(() => {
            fireEvent.load(iframe);
        });
        expect(fakeContentWindow.postMessage).toHaveBeenCalled();

        act(() => {
            window.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ height: 111 }), source: fakeContentWindow as any }));
        });
        expect(iframe.style.height).toBe('111px');

        act(() => {
            window.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ zoom: 2 }), source: fakeContentWindow as any }));
        });
        expect(presentation.send_msg).toHaveBeenCalledWith({ zoom: 2 });

        const sendCount = presentation.send_msg.mock.calls.length;
        act(() => {
            window.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ zoom: 3 }), source: window }));
        });
        expect(presentation.send_msg.mock.calls.length).toBe(sendCount);

        fireEvent.click(screen.getByTestId('icon-scroll-down').closest('button')!);
        fireEvent.click(screen.getByTestId('icon-scroll-up').closest('button')!);
        fireEvent.click(screen.getByTestId('icon-zoom-in').closest('button')!);
        fireEvent.click(screen.getByTestId('icon-zoom-out').closest('button')!);
        expect(presentation.send_msg).toHaveBeenCalledWith({ zoom: 1 });
        fireEvent.click(screen.getByTestId('icon-blank').closest('button')!);
        expect(presentation.send_msg).toHaveBeenCalledWith(expect.objectContaining({ html: '' }));

        act(() => {
            fireEvent.mouseDown(container, { clientX: 100, clientY: 100 });
            fireEvent.mouseMove(document.body, { clientX: 90, clientY: 80 });
            fireEvent.mouseUp(document.body);
            fireEvent.scroll(container);
        });
        expect(presentation.send_msg).toHaveBeenCalled();

        act(() => {
            presentationSubject.next({ songxml_request: true });
        });
        expect(presentation.send_msg).toHaveBeenCalled();

        fireEvent.click(screen.getByTestId('icon-exit').closest('button')!);
        expect(presentation.exit_cast_mode).toHaveBeenCalled();

        unmount();
    });

    it('supports vertical languages and zoom bounds', async () => {
        initialZoom = 5;
        const song = { id: 2, title: 'Vertical', lang: 'mn-TR', songxml: '<song/>' } as any;
        const { unmount } = render(<PresenterView song={song} />);
        await screen.findByTestId('icon-scroll-left');
        expect((screen.getByTestId('icon-zoom-in').closest('button') as HTMLButtonElement).disabled).toBe(true);
        fireEvent.click(screen.getByTestId('icon-scroll-left').closest('button')!);
        fireEvent.click(screen.getByTestId('icon-scroll-right').closest('button')!);

        unmount();
        initialZoom = -2;
        render(<PresenterView song={{ ...song, id: 3 }} />);
        await screen.findByTestId('icon-scroll-left');
        expect((screen.getByTestId('icon-zoom-out').closest('button') as HTMLButtonElement).disabled).toBe(true);

        // Blanking twice restores the song content
        const blankButton = screen.getByTestId('icon-blank').closest('button')!;
        fireEvent.click(blankButton);
        fireEvent.click(screen.getByTestId('icon-unblank').closest('button')!);
        expect(presentation.send_msg).toHaveBeenCalledWith(expect.objectContaining({ html: expect.stringContaining('songxml content') }));
        unmount();
    });
});
