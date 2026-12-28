import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let isCordova = false;
let isChromeExtension = false;
let sendAvailable: ReturnType<typeof vi.fn>;
let sendActive: ReturnType<typeof vi.fn>;

async function loadModule() {
    vi.resetModules();
    vi.clearAllMocks();
    sendAvailable = vi.fn();
    sendActive = vi.fn();

    vi.doMock('../src/event-socket', () => ({
        eventSocket: {
            add_queue: vi.fn((name: string) => (name === 'cast-available' ? sendAvailable : sendActive)),
        },
    }));
    vi.doMock('../src/util', () => ({
        is_cordova: vi.fn(() => isCordova),
        is_chrome_extension: vi.fn(() => isChromeExtension),
    }));
    vi.doMock('../src/globals', () => ({ DEBUG: false }));

    return import('../src/dual-present');
}

class FakeSession extends EventTarget {
    state = 'connected';
    terminate = vi.fn();
    close = vi.fn();
    send = vi.fn();
    postMessage = vi.fn();
}

function fireWindowMessage(data: unknown, source: unknown) {
    const event = new Event('message');
    Object.defineProperty(event, 'data', { value: data });
    Object.defineProperty(event, 'source', { value: source });
    window.dispatchEvent(event);
}

async function flushMicrotasks() {
    await Promise.resolve();
    await Promise.resolve();
}

describe('dual-present extended', () => {
    beforeEach(() => {
        vi.resetModules();
        vi.clearAllMocks();
        isCordova = false;
        isChromeExtension = false;
        delete (window as any).PresentationRequest;
        delete (window as any).presentation;
        delete (navigator as any).presentation;
        vi.restoreAllMocks();
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
        delete (window as any).PresentationRequest;
        delete (navigator as any).presentation;
    });

    describe('PresentationCommon helpers', () => {
        it('handles connection messages and cast size state transitions', async () => {
            const mod = await loadModule();
            class TestCommon extends mod.PresentationCommon {
                _close = vi.fn();
                _send_msg = vi.fn();
                enter_cast_mode = vi.fn();
            }
            const presentation = new TestCommon();
            const states: unknown[] = [];
            presentation.subject.subscribe((state) => states.push(state));

            // Without a connection, no songxml_request is emitted
            presentation.handle_message('{"width": 800, "height": 600}');
            expect(states).toEqual([{ cast_size: { width: 800, height: 600 } }]);
            expect(presentation.cast_size).toEqual({ width: 800, height: 600 });

            // Invalid JSON and missing dimensions are ignored
            presentation.handle_message('not json');
            presentation.handle_message('null');
            presentation.handle_message('{"width": 100}');
            expect(states).toHaveLength(1);

            // With a connection, the first message requests songxml once
            presentation._connection = { state: 'connected' } as any;
            expect(presentation.is_casting()).toBe(true);
            presentation.handle_message('{"width": 10, "height": 20}');
            presentation.handle_message('{"width": 30, "height": 40}');
            expect(states.filter((s: any) => s.songxml_request)).toHaveLength(1);
            expect(presentation.cast_size).toEqual({ width: 30, height: 40 });
        });

        it('opens an external presenter window, syncs messages and scroll and closes cleanly', async () => {
            vi.useFakeTimers();
            const popup = { closed: false, state: '', close: vi.fn(), postMessage: vi.fn() };
            const openSpy = vi.fn(() => popup);
            vi.stubGlobal('open', openSpy);
            const mod = await loadModule();
            class TestCommon extends mod.PresentationCommon {
                _close = vi.fn();
                _send_msg = vi.fn();
                enter_cast_mode = vi.fn();
            }
            const presentation = new TestCommon();
            const states: any[] = [];
            presentation.subject.subscribe((state) => states.push(state));

            presentation.enter_external_window_mode();
            expect(openSpy).toHaveBeenCalledWith('presentor.html', 'presentor', 'scrollbars=no,status=no,location=no,toolbar=no,menubar=no');
            expect(presentation.is_casting()).toBe(true);
            expect(mod.useCast.getState().active).toBe(true);
            expect(states.some((s) => s.cast_active)).toBe(true);

            presentation.send_msg({ scrollX: 0, scrollY: 120 });
            expect(popup.postMessage).toHaveBeenCalledWith('{"scrollX":0,"scrollY":120}', '*');

            fireWindowMessage(JSON.stringify({ width: 100, height: 200 }), popup);
            expect(presentation.cast_size).toEqual({ width: 100, height: 200 });
            expect(states.some((s) => s.songxml_request)).toBe(true);
            fireWindowMessage('ignored', {});
            expect(states.filter((s) => s.songxml_request)).toHaveLength(1);

            presentation.exit_cast_mode();
            expect(popup.postMessage).toHaveBeenLastCalledWith('{"close":1,"html":""}', '*');
            expect(popup.close).toHaveBeenCalledTimes(1);
            expect(presentation.is_casting()).toBe(false);
            expect(mod.useCast.getState().active).toBe(false);
        });

        it('closes an external presenter window when the popup is closed by the user', async () => {
            vi.useFakeTimers();
            const popup = { closed: false, state: '', close: vi.fn(), postMessage: vi.fn() };
            vi.stubGlobal(
                'open',
                vi.fn(() => popup),
            );
            const mod = await loadModule();
            class TestCommon extends mod.PresentationCommon {
                _close = vi.fn();
                _send_msg = vi.fn();
                enter_cast_mode = vi.fn();
            }
            const presentation = new TestCommon();
            presentation.enter_external_window_mode();
            expect(presentation.is_casting()).toBe(true);

            popup.closed = true;
            vi.advanceTimersByTime(500);
            expect(presentation.is_casting()).toBe(false);
            expect(mod.useCast.getState().active).toBe(false);
        });

        it('does nothing when the external presenter window is blocked', async () => {
            vi.stubGlobal(
                'open',
                vi.fn(() => null),
            );
            const mod = await loadModule();
            class TestCommon extends mod.PresentationCommon {
                _close = vi.fn();
                _send_msg = vi.fn();
                enter_cast_mode = vi.fn();
            }
            const presentation = new TestCommon();
            presentation.enter_external_window_mode();
            expect(presentation.is_casting()).toBe(false);
            expect(mod.useCast.getState().active).toBe(false);
        });

        it('updates cast store and event queues on availability/connect/close', async () => {
            const mod = await loadModule();
            class TestCommon extends mod.PresentationCommon {
                _close = vi.fn();
                _send_msg = vi.fn();
                enter_cast_mode = vi.fn();
            }
            const presentation = new TestCommon();
            const states: unknown[] = [];
            presentation.subject.subscribe((state) => states.push(state));

            presentation.set_cast_availability(true);
            expect(mod.useCast.getState()).toMatchObject({ supported: true, available: true });
            expect(sendAvailable).toHaveBeenCalledWith(1);
            presentation.set_cast_availability(false);
            expect(sendAvailable).toHaveBeenLastCalledWith(0);

            presentation.handle_connect();
            expect(mod.useCast.getState().active).toBe(true);
            expect(sendActive).toHaveBeenLastCalledWith(1);
            presentation.handle_close();
            expect(mod.useCast.getState().active).toBe(false);
            expect(sendActive).toHaveBeenLastCalledWith(0);
            expect(states).toContainEqual({ cast_available: true });
            expect(states).toContainEqual({ cast_active: true });
            expect(states).toContainEqual({ cast_active: false });
        });

        it('only sends messages when the connection state is connected', async () => {
            const mod = await loadModule();
            class TestCommon extends mod.PresentationCommon {
                _close = vi.fn();
                _send_msg = vi.fn();
                enter_cast_mode = vi.fn();
            }
            const presentation = new TestCommon();
            const connection = { state: 'connecting' } as any;

            // No connection is a no-op
            presentation.send_msg({ a: 1 });
            presentation.close();
            presentation.exit_cast_mode();
            expect(presentation._send_msg).not.toHaveBeenCalled();
            expect(presentation._close).not.toHaveBeenCalled();

            presentation._connection = connection;
            presentation.send_msg({ a: 1 });
            expect(presentation._send_msg).not.toHaveBeenCalled();

            connection.state = 'connected';
            presentation.send_msg({ a: 1 });
            expect(presentation._send_msg).toHaveBeenCalledWith('{"a":1}');

            // A Window connection has no state property and is treated as connected
            const windowConnection = {} as any;
            presentation._connection = windowConnection;
            presentation.send_msg({ b: 2 });
            expect(presentation._send_msg).toHaveBeenLastCalledWith('{"b":2}');

            presentation.exit_cast_mode();
            expect(presentation._send_msg).toHaveBeenLastCalledWith('{"close":1,"html":""}');
            expect(presentation._close).toHaveBeenCalledTimes(1);
            expect(presentation.is_casting()).toBe(false);
        });
    });

    describe('PresentationW3C', () => {
        function setupRequest(availability: { value: boolean; onchange: (() => void) | null } | Promise<any> = { value: false, onchange: null }) {
            const requestListeners: Record<string, (event: any) => void> = {};
            const request = {
                getAvailability: vi.fn(() => (availability instanceof Promise ? availability : Promise.resolve(availability))),
                addEventListener: vi.fn((type: string, listener: (event: any) => void) => {
                    requestListeners[type] = listener;
                }),
                start: vi.fn(),
            };
            Object.defineProperty(window, 'PresentationRequest', {
                configurable: true,
                value: vi.fn(function () {
                    return request;
                }),
            });
            Object.defineProperty(navigator, 'presentation', { configurable: true, value: {} });
            return { request, requestListeners };
        }

        it('creates a W3C presentation, tracks availability and handles connection events', async () => {
            const availability = { value: false, onchange: null as (() => void) | null };
            const { request, requestListeners } = setupRequest(availability);
            const mod = await loadModule();

            const presentation = await mod.get_presentation();
            await flushMicrotasks();

            expect(window.PresentationRequest).toHaveBeenCalledWith(['presentor.html']);
            expect((navigator as any).presentation.defaultRequest).toBe(request);
            expect(mod.useCast.getState().available).toBe(false);

            availability.value = true;
            availability.onchange!();
            expect(mod.useCast.getState().available).toBe(true);

            const states: any[] = [];
            presentation.subject.subscribe((state) => states.push(state));

            const session = new FakeSession();
            requestListeners.connectionavailable({ connection: session });
            expect(presentation.is_casting()).toBe(true);

            session.dispatchEvent(new Event('connect'));
            expect(presentation.cast_active).toBe(true);

            const message = new MessageEvent('message', { data: '{"width": 640, "height": 480}' });
            session.dispatchEvent(message);
            expect(presentation.cast_size).toEqual({ width: 640, height: 480 });
            expect(states.some((s) => s.songxml_request)).toBe(true);

            presentation.send_msg({ test: 1 });
            expect(session.send).toHaveBeenCalledWith('{"test":1}');

            session.dispatchEvent(new Event('terminate'));
            expect(presentation.is_casting()).toBe(false);
            expect(presentation.cast_active).toBe(false);
        });

        it('handles close event and explicit close via terminate', async () => {
            const { requestListeners } = setupRequest();
            const mod = await loadModule();
            const presentation = await mod.get_presentation();
            await flushMicrotasks();

            const first = new FakeSession();
            requestListeners.connectionavailable({ connection: first });
            first.dispatchEvent(new Event('close'));
            expect(presentation.is_casting()).toBe(false);

            const second = new FakeSession();
            requestListeners.connectionavailable({ connection: second });
            presentation.close();
            expect(second.terminate).toHaveBeenCalledTimes(1);
            expect(presentation.is_casting()).toBe(false);
        });

        it('clears a pending connection when the cast request is rejected and allows retrying', async () => {
            const { request, requestListeners } = setupRequest();
            const mod = await loadModule();
            const presentation = await mod.get_presentation();
            await flushMicrotasks();

            const pending = new FakeSession();
            pending.state = 'connecting';
            request.start.mockImplementationOnce(() => {
                requestListeners.connectionavailable({ connection: pending });
                return Promise.reject(new Error('cancelled'));
            });

            presentation.enter_cast_mode();
            await flushMicrotasks();
            expect(presentation.is_casting()).toBe(false);
            expect(presentation.cast_active).toBe(false);
            expect(mod.useCast.getState().active).toBe(false);

            request.start.mockResolvedValueOnce(pending);
            presentation.enter_cast_mode();
            await flushMicrotasks();
            expect(presentation.is_casting()).toBe(true);
            presentation.close();
            expect(presentation.is_casting()).toBe(false);
        });

        it('detects a closed connection through state polling when no close event fires', async () => {
            vi.useFakeTimers();
            const { requestListeners } = setupRequest();
            const mod = await loadModule();
            const presentation = await mod.get_presentation();
            await flushMicrotasks();

            const session = new FakeSession();
            requestListeners.connectionavailable({ connection: session });
            expect(presentation.cast_active).toBe(true);

            session.state = 'closed';
            vi.advanceTimersByTime(500);
            expect(presentation.is_casting()).toBe(false);
            expect(presentation.cast_active).toBe(false);
            expect(mod.useCast.getState().active).toBe(false);
        });

        it('ignores close events from an old connection after a new connection starts', async () => {
            const { requestListeners } = setupRequest();
            const mod = await loadModule();
            const presentation = await mod.get_presentation();
            await flushMicrotasks();

            const first = new FakeSession();
            const second = new FakeSession();
            requestListeners.connectionavailable({ connection: first });
            requestListeners.connectionavailable({ connection: second });
            expect(presentation.cast_active).toBe(true);

            first.dispatchEvent(new Event('close'));
            expect(presentation.is_casting()).toBe(true);
            expect(presentation.cast_active).toBe(true);

            second.dispatchEvent(new Event('close'));
            expect(presentation.is_casting()).toBe(false);
            expect(presentation.cast_active).toBe(false);
        });

        it('recovers when terminating an already closed connection throws', async () => {
            const { requestListeners } = setupRequest();
            const mod = await loadModule();
            const presentation = await mod.get_presentation();
            await flushMicrotasks();

            const session = new FakeSession();
            session.terminate.mockImplementation(() => {
                throw new Error('closed');
            });
            requestListeners.connectionavailable({ connection: session });
            expect(presentation.is_casting()).toBe(true);

            presentation.close();
            expect(session.terminate).toHaveBeenCalled();
            expect(session.close).toHaveBeenCalled();
            expect(presentation.is_casting()).toBe(false);
            expect(presentation.cast_active).toBe(false);
            expect(mod.useCast.getState().active).toBe(false);
        });

        it('assumes availability when getAvailability rejects', async () => {
            setupRequest(Promise.reject(new Error('not supported')));
            const mod = await loadModule();
            const presentation = await mod.get_presentation();
            await flushMicrotasks();

            expect(presentation.cast_available).toBe(true);
            expect(mod.useCast.getState().available).toBe(true);
        });

        it('requests a presentation session on enter_cast_mode and ignores start failures', async () => {
            const { request } = setupRequest();
            const mod = await loadModule();
            const presentation = await mod.get_presentation();
            await flushMicrotasks();

            request.start.mockResolvedValueOnce({});
            presentation.enter_cast_mode();
            await flushMicrotasks();
            expect(request.start).toHaveBeenCalledTimes(1);

            request.start.mockRejectedValueOnce(new Error('cancelled'));
            presentation.enter_cast_mode();
            await flushMicrotasks();
            expect(request.start).toHaveBeenCalledTimes(2);
        });

        it('uses the full extension URL in Chrome extensions', async () => {
            isChromeExtension = true;
            setupRequest();
            const mod = await loadModule();
            await mod.get_presentation();
            await flushMicrotasks();

            expect(window.PresentationRequest).toHaveBeenCalledWith(['https://songs.worshipleaderapp.com/presentor.html']);
        });

        it('accepts a true availability result without an onchange callback', async () => {
            const availability = { value: true, onchange: null };
            setupRequest(availability);
            const mod = await loadModule();
            const presentation = await mod.get_presentation();
            await flushMicrotasks();

            expect(presentation.cast_available).toBe(true);
            expect(typeof availability.onchange).toBe('function');
        });
    });

    describe('PresentationWindow', () => {
        it('falls back to a popup window when PresentationRequest is unavailable', async () => {
            const mod = await loadModule();
            const presentation = await mod.get_presentation();
            expect(presentation).toBeInstanceOf(mod.PresentationCommon);
            expect(presentation.cast_available).toBe(true);
        });

        it('opens a popup, sends messages, receives messages and closes on unload', async () => {
            const popup = {
                closed: false,
                state: '',
                close: vi.fn(),
                postMessage: vi.fn(),
            };
            const openSpy = vi.fn(() => popup);
            vi.stubGlobal('open', openSpy);
            const mod = await loadModule();
            const presentation = await mod.get_presentation();
            const states: any[] = [];
            presentation.subject.subscribe((state) => states.push(state));

            presentation.enter_cast_mode();
            expect(openSpy).toHaveBeenCalledWith('presentor.html', 'presentor', 'scrollbars=no,status=no,location=no,toolbar=no,menubar=no');
            expect((popup as any).state).toBe('connected');
            expect(mod.useCast.getState().active).toBe(true);
            expect(presentation.is_casting()).toBe(true);

            presentation.send_msg({ hello: 'world' });
            expect(popup.postMessage).toHaveBeenCalledWith('{"hello":"world"}', '*');

            // Non-string data and messages from other sources are ignored
            fireWindowMessage(123, popup);
            fireWindowMessage('{"width": 100, "height": 200}', {});
            expect(presentation.cast_size).toBeUndefined();

            fireWindowMessage('{"width": 100, "height": 200}', popup);
            expect(presentation.cast_size).toEqual({ width: 100, height: 200 });
            expect(states.some((s) => s.songxml_request)).toBe(true);

            window.dispatchEvent(new Event('unload'));
            expect(popup.close).toHaveBeenCalledTimes(1);
            expect(presentation.is_casting()).toBe(false);
        });

        it('ignores messages when there is no active connection', async () => {
            const mod = await loadModule();
            const presentation = await mod.get_presentation();
            fireWindowMessage('{"width": 10, "height": 20}', null);
            expect(presentation.cast_size).toBeUndefined();
        });

        it('does nothing when window.open is blocked', async () => {
            vi.stubGlobal(
                'open',
                vi.fn(() => null),
            );
            const mod = await loadModule();
            const presentation = await mod.get_presentation();

            presentation.enter_cast_mode();
            expect(presentation.is_casting()).toBe(false);
            expect(mod.useCast.getState().active).toBe(false);
        });

        it('detects a closed popup through the interval watcher', async () => {
            vi.useFakeTimers();
            const popup = {
                closed: false,
                state: '',
                close: vi.fn(),
                postMessage: vi.fn(),
            };
            vi.stubGlobal(
                'open',
                vi.fn(() => popup),
            );
            const mod = await loadModule();
            const presentation = await mod.get_presentation();

            presentation.enter_cast_mode();
            expect(presentation.is_casting()).toBe(true);

            popup.closed = true;
            vi.advanceTimersByTime(500);
            expect(presentation.is_casting()).toBe(false);
            expect(mod.useCast.getState().active).toBe(false);
        });
    });

    describe('PresentationCordova and browser detection', () => {
        it('falls through to a window when PresentationRequest throws', async () => {
            Object.defineProperty(window, 'PresentationRequest', {
                configurable: true,
                value: function () {
                    throw new Error('old chrome');
                },
            });
            const mod = await loadModule();
            const presentation = await mod.get_presentation();
            expect(presentation.cast_available).toBe(true);
            expect(presentation.is_casting()).toBe(false);
        });

        it('falls through when getAvailability is unavailable', async () => {
            Object.defineProperty(window, 'PresentationRequest', {
                configurable: true,
                value: vi.fn(function () {
                    return {};
                }),
            });
            Object.defineProperty(navigator, 'presentation', { configurable: true, value: {} });
            const mod = await loadModule();
            const presentation = await mod.get_presentation();
            expect(presentation.cast_available).toBe(true);
        });

        it('waits for deviceready and wires up a cordova presentation session', async () => {
            isCordova = true;
            const session = {
                state: 'connecting',
                close: vi.fn(),
                postMessage: vi.fn(),
                onmessage: null as any,
                onstatechange: null as any,
            };
            const presentationApi: any = {
                onavailablechange: null,
                requestSession: vi.fn(() => session),
            };
            Object.defineProperty(navigator, 'presentation', { configurable: true, value: presentationApi });
            const mod = await loadModule();
            const states: any[] = [];
            const promise = mod.get_presentation();

            document.dispatchEvent(new Event('deviceready'));
            const presentation = await promise;
            presentation.subject.subscribe((state) => states.push(state));

            presentationApi.onavailablechange({ available: true });
            expect(presentation.cast_available).toBe(true);
            expect(mod.useCast.getState().available).toBe(true);

            presentation.enter_cast_mode();
            expect(presentationApi.requestSession).toHaveBeenCalledWith('presentor.html');
            expect(presentation.is_casting()).toBe(true);

            session.onmessage('{"width": 1280, "height": 720}');
            expect(presentation.cast_size).toEqual({ width: 1280, height: 720 });

            session.state = 'connected';
            session.onstatechange();
            expect(presentation.cast_active).toBe(true);

            presentation.send_msg({ sync: 1 });
            expect(session.postMessage).toHaveBeenCalledWith('{"sync":1}');

            session.state = 'disconnected';
            session.onstatechange();
            expect(presentation.cast_active).toBe(false);
            expect(presentation.is_casting()).toBe(false);

            // Closing another active session calls close on the session
            const secondSession = { close: vi.fn(), postMessage: vi.fn(), onmessage: null as any, onstatechange: null as any };
            presentationApi.requestSession.mockReturnValueOnce(secondSession);
            presentation.enter_cast_mode();
            presentation.close();
            expect(secondSession.close).toHaveBeenCalledTimes(1);
        });

        it('rejects when cordova deviceready fires without a presentation API', async () => {
            isCordova = true;
            const mod = await loadModule();
            const promise = mod.get_presentation();
            document.dispatchEvent(new Event('deviceready'));
            await expect(promise).rejects.toBeUndefined();
        });
    });

    describe('get_presentation', () => {
        it('returns the same cached promise', async () => {
            const mod = await loadModule();
            const p1 = mod.get_presentation();
            const p2 = mod.get_presentation();
            expect(p1).toBe(p2);
            await p1;
        });
    });
});
