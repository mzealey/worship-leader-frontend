import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const originalTop = Object.getOwnPropertyDescriptor(window, 'top');
const originalParent = Object.getOwnPropertyDescriptor(window, 'parent');
const originalOpener = Object.getOwnPropertyDescriptor(window, 'opener');

function restoreWindowProps() {
    if (originalTop) Object.defineProperty(window, 'top', originalTop);
    if (originalParent) Object.defineProperty(window, 'parent', originalParent);
    if (originalOpener) Object.defineProperty(window, 'opener', originalOpener);
    const nav = navigator as any;
    delete nav.presentation;
}

describe('presentor screen', () => {
    let buildType = 'www';
    let docListeners: { type: string; listener: any; options: any }[] = [];
    let winListeners: { type: string; listener: any; options: any }[] = [];

    beforeEach(() => {
        vi.resetModules();
        vi.clearAllMocks();
        buildType = 'www';
        document.body.innerHTML = '<div id="songxml"></div>';
        document.documentElement.className = '';
        restoreWindowProps();

        docListeners = [];
        winListeners = [];
        const origDocAdd = document.addEventListener.bind(document);
        const origWinAdd = window.addEventListener.bind(window);
        vi.spyOn(document, 'addEventListener').mockImplementation((type, listener, options) => {
            docListeners.push({ type, listener, options });
            origDocAdd(type, listener, options as any);
        });
        vi.spyOn(window, 'addEventListener').mockImplementation((type, listener, options) => {
            winListeners.push({ type, listener, options });
            origWinAdd(type, listener, options as any);
        });
    });

    afterEach(() => {
        vi.clearAllTimers();
        vi.useRealTimers();
        restoreWindowProps();
        vi.restoreAllMocks();
        for (const { type, listener, options } of docListeners) document.removeEventListener(type, listener, options);
        for (const { type, listener, options } of winListeners) window.removeEventListener(type, listener, options);
    });

    async function loadPresentor() {
        vi.doMock('../src/globals', () => ({ BUILD_TYPE: buildType }));
        await import('../src/presentor/presentor');
        document.dispatchEvent(new Event('DOMContentLoaded'));
    }

    it('handles common messages in an iframe and posts size updates', async () => {
        vi.useFakeTimers();
        const postMessage = vi.fn();
        Object.defineProperty(window, 'top', { configurable: true, value: {} });
        Object.defineProperty(window, 'parent', { configurable: true, value: { postMessage } });
        Object.defineProperty(document.documentElement, 'offsetHeight', { configurable: true, value: 500 });
        Object.defineProperty(document.documentElement, 'offsetWidth', { configurable: true, value: 800 });
        Object.defineProperty(document.documentElement, 'scrollWidth', { configurable: true, value: 1400 });
        const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});

        await loadPresentor();
        expect(document.documentElement.classList.contains('presentation-iframe')).toBe(true);

        window.dispatchEvent(new MessageEvent('message', { data: { not: 'a string' } as any }));
        expect(postMessage).not.toHaveBeenCalled();

        vi.advanceTimersByTime(100);
        expect(postMessage).toHaveBeenCalledWith(JSON.stringify({ width: 800, height: 500 }), '*');
        postMessage.mockClear();

        window.dispatchEvent(
            new MessageEvent('message', {
                data: JSON.stringify({
                    vertical: true,
                    html: '<p>song</p>',
                    fontSize: 150,
                    viewportWidth: 1200,
                    viewportHeight: 900,
                    zoom: 2,
                    scrollX: 10,
                    scrollY: 20,
                }),
            }),
        );
        const songxml = document.getElementById('songxml')!;
        expect(document.documentElement.classList.contains('vertical')).toBe(true);
        expect(songxml.classList.contains('vertical-lr')).toBe(true);
        expect(songxml.innerHTML).toBe('<p>song</p>');
        expect(songxml.className).toContain('zoom-2');
        expect(document.documentElement.style.getPropertyValue('--presentation-font-scale')).toBe('1.5');
        expect(document.documentElement.style.getPropertyValue('--presentation-viewport-width')).toBe('1200px');
        expect(document.documentElement.style.getPropertyValue('--presentation-viewport-height')).toBe('900px');
        expect(scrollTo).not.toHaveBeenCalled();

        window.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ showChords: true }) }));
        expect(songxml.classList.contains('showchords')).toBe(true);
        expect(document.documentElement.classList.contains('presentation-show-chords')).toBe(true);

        window.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ showChords: false }) }));
        expect(songxml.classList.contains('showchords')).toBe(false);
        expect(document.documentElement.classList.contains('presentation-show-chords')).toBe(false);

        vi.advanceTimersByTime(100);
        expect(postMessage).toHaveBeenCalledWith(JSON.stringify({ width: 1400, height: 500 }), '*');
    });

    it('marks chord sections for presentation line spacing and updates vertical position', async () => {
        vi.useFakeTimers();
        Object.defineProperty(window, 'top', { configurable: true, value: {} });
        Object.defineProperty(window, 'parent', { configurable: true, value: { postMessage: vi.fn() } });
        await loadPresentor();

        window.dispatchEvent(
            new MessageEvent('message', {
                data: JSON.stringify({
                    html: '<div class="verse"><span class="chord"></span>Words</div><div class="chorus">No chords</div><div class="bridge"><span class="chord"></span></div>',
                    position: 'top',
                }),
            }),
        );

        expect(document.querySelector('.verse')!.classList.contains('has-chords')).toBe(true);
        expect(document.querySelector('.chorus')!.classList.contains('has-chords')).toBe(false);
        expect(document.querySelector('.bridge')!.classList.contains('has-chords')).toBe(true);
        expect(document.documentElement.classList.contains('presentation-position-top')).toBe(true);
        expect(document.documentElement.classList.contains('presentation-position-middle')).toBe(false);
    });

    it('uses window.opener messaging when opened as a presentation window', async () => {
        vi.useFakeTimers();
        const opener = { postMessage: vi.fn() };
        Object.defineProperty(window, 'top', { configurable: true, value: window });
        Object.defineProperty(window, 'opener', { configurable: true, value: opener });
        await loadPresentor();

        vi.advanceTimersByTime(0);
        expect(opener.postMessage).toHaveBeenCalledWith(expect.stringContaining('"width":'), '*');

        window.dispatchEvent(new MessageEvent('message', { data: 123 as any }));
        window.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ html: '<b>hi</b>' }) }));
        expect(document.getElementById('songxml')!.innerHTML).toBe('<b>hi</b>');
        expect(document.documentElement.classList.contains('presentation-cast')).toBe(true);
    });

    it('applies presentation styling, chord boxes and synchronized scrolling in an external window', async () => {
        vi.useFakeTimers();
        const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
        const opener = { postMessage: vi.fn() };
        Object.defineProperty(window, 'top', { configurable: true, value: window });
        Object.defineProperty(window, 'opener', { configurable: true, value: opener });
        await loadPresentor();

        window.dispatchEvent(
            new MessageEvent('message', {
                data: JSON.stringify({
                    html: '<div class="verse"><span class="chord-inner">C</span>Hello</div>',
                    showChords: true,
                    showChordBoxes: true,
                    backgroundColor: '#102030',
                    backgroundImage: 'https://example.com/bg.jpg',
                    backgroundImageBrightness: 20,
                    backgroundImageBlur: 3,
                    textColor: '#f0f0f0',
                    textShadow: 2,
                    scrollX: 5,
                    scrollY: 120,
                }),
            }),
        );

        const songxml = document.getElementById('songxml')!;
        expect(songxml.classList.contains('showchords')).toBe(true);
        expect(songxml.classList.contains('chord-boxes')).toBe(true);
        expect(document.documentElement.classList.contains('presentation-chord-boxes')).toBe(true);
        expect(document.documentElement.style.getPropertyValue('--presentation-background-color')).toBe('#102030');
        expect(document.documentElement.style.getPropertyValue('--presentation-background-image')).toContain('https://example.com/bg.jpg');
        expect(document.documentElement.style.getPropertyValue('--presentation-background-image-brightness')).toBe('1.2');
        expect(document.documentElement.style.getPropertyValue('--presentation-background-image-blur')).toBe('3px');
        expect(document.documentElement.style.getPropertyValue('--presentation-text-color')).toBe('#f0f0f0');
        expect(document.documentElement.style.getPropertyValue('--presentation-text-shadow')).toContain('2px');
        expect(scrollTo).toHaveBeenCalledWith(5, 120);

        scrollTo.mockClear();
        window.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ showChordBoxes: false, scrollX: 0, scrollY: 240 }) }));
        expect(songxml.classList.contains('chord-boxes')).toBe(false);
        expect(document.documentElement.classList.contains('presentation-chord-boxes')).toBe(false);
        expect(scrollTo).toHaveBeenCalledWith(0, 240);
    });

    it('connects W3C presentation receivers, handles messages and disconnects', async () => {
        const conn1 = new EventTarget() as EventTarget & { send: ReturnType<typeof vi.fn> };
        conn1.send = vi.fn();
        const conn2 = new EventTarget() as EventTarget & { send: ReturnType<typeof vi.fn> };
        conn2.send = vi.fn(() => {
            throw new Error('closed');
        });
        let connectionAvailable: ((event: any) => void) | undefined;
        const list = {
            connections: [conn1],
            addEventListener: vi.fn((_type: string, cb: (event: any) => void) => {
                connectionAvailable = cb;
            }),
        };
        const receiver = { connectionList: Promise.resolve(list) };
        Object.defineProperty(window, 'top', { configurable: true, value: window });
        Object.defineProperty(window, 'opener', { configurable: true, value: null });
        Object.defineProperty(navigator, 'presentation', { configurable: true, value: { receiver } });

        await loadPresentor();
        await Promise.resolve();
        await Promise.resolve();
        expect(conn1.send).toHaveBeenCalledWith(expect.stringContaining('"width":'));
        expect(connectionAvailable).toBeDefined();

        connectionAvailable!({ connection: conn2 });
        expect(conn2.send).toHaveBeenCalled();

        const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
        conn1.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ html: '<u>one</u>', zoom: 4, scrollX: 1, scrollY: 2 }) }));
        expect(document.getElementById('songxml')!.innerHTML).toBe('<u>one</u>');
        expect(document.getElementById('songxml')!.className).toContain('zoom-4');
        expect(scrollTo).toHaveBeenCalledWith(1, 2);

        window.dispatchEvent(new Event('resize'));
        expect(conn1.send).toHaveBeenCalledTimes(2);

        conn1.dispatchEvent(new Event('close'));
        expect(document.getElementById('songxml')!.innerHTML).toBe('<u>one</u>');
        conn2.dispatchEvent(new Event('terminate'));
        expect(document.getElementById('songxml')!.innerHTML).toBe('');
    });

    it('connects Cordova presentation sessions and blanks on disconnect', async () => {
        vi.useFakeTimers();
        buildType = 'phonegap';
        const postMessage = vi.fn();
        const presentation: any = {};
        Object.defineProperty(window, 'top', { configurable: true, value: window });
        Object.defineProperty(window, 'opener', { configurable: true, value: null });
        Object.defineProperty(navigator, 'presentation', { configurable: true, value: presentation });

        vi.doMock('../src/globals', () => ({ BUILD_TYPE: buildType }));
        await import('../src/presentor/presentor');
        document.dispatchEvent(new Event('deviceready'));
        expect(presentation.onpresent).toBeTypeOf('function');

        const session: any = { state: 'connected', postMessage };
        presentation.onpresent({ session });
        vi.advanceTimersByTime(0);
        expect(postMessage).toHaveBeenCalledWith(expect.stringContaining('"height":'));

        const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
        session.onmessage(JSON.stringify({ html: '<i>cordova</i>', scrollX: 0, scrollY: 0 }));
        expect(document.getElementById('songxml')!.innerHTML).toBe('<i>cordova</i>');
        expect(scrollTo).toHaveBeenCalledWith(0, 0);

        session.state = 'disconnected';
        session.onstatechange();
        expect(document.getElementById('songxml')!.innerHTML).toBe('');
    });

    it('ignores deviceready without a presentation plugin and handles missing receiver', async () => {
        buildType = 'phonegap';
        Object.defineProperty(navigator, 'presentation', { configurable: true, value: undefined });
        vi.doMock('../src/globals', () => ({ BUILD_TYPE: buildType }));
        await import('../src/presentor/presentor');
        document.dispatchEvent(new Event('deviceready'));
        document.dispatchEvent(new Event('DOMContentLoaded'));
        expect(document.documentElement.classList.contains('presentation-cast')).toBe(false);
    });

    it('handles iframe checks throwing', async () => {
        // IFrameWindow polls document size with setInterval, so use fake timers
        // here to stop it firing after the jsdom environment is torn down.
        vi.useFakeTimers();
        const getter = vi.fn(() => {
            throw new Error('cross origin');
        });
        Object.defineProperty(window, 'top', { configurable: true, get: getter });
        await loadPresentor();
        expect(document.documentElement.classList.contains('presentation-iframe')).toBe(true);
    });
});
