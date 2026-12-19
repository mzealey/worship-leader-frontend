import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('dual presentation state', () => {
    beforeEach(() => {
        vi.resetModules();
        vi.clearAllMocks();
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('mirrors availability/connect/close state into the cast store', async () => {
        vi.doMock('../src/event-socket', () => ({
            eventSocket: { add_queue: vi.fn(() => vi.fn()) },
        }));
        vi.doMock('../src/util', () => ({
            is_chrome_extension: () => false,
            is_cordova: () => false,
        }));
        vi.doMock('../src/globals', () => ({ DEBUG: false }));

        const { PresentationCommon, useCast } = await import('../src/dual-present');
        class TestPresentation extends PresentationCommon {
            _close() {}
            _send_msg() {}
            enter_cast_mode() {}
        }

        expect(useCast.getState()).toMatchObject({ supported: false, available: false, active: false });
        const presentation = new TestPresentation();
        expect(useCast.getState().supported).toBe(true);

        presentation.set_cast_availability(true);
        expect(presentation.cast_available).toBe(true);
        expect(useCast.getState().available).toBe(true);

        presentation.handle_connect();
        expect(presentation.cast_active).toBe(true);
        expect(useCast.getState().active).toBe(true);

        presentation.handle_close();
        expect(presentation.cast_active).toBe(false);
        expect(useCast.getState().active).toBe(false);

        presentation.set_cast_availability(false);
        expect(useCast.getState().available).toBe(false);
    });

    it('passes Cordova messages directly to handle_message instead of reading msg.data', async () => {
        vi.doMock('../src/event-socket', () => ({
            eventSocket: { add_queue: vi.fn(() => vi.fn()) },
        }));
        vi.doMock('../src/util', () => ({
            is_chrome_extension: () => false,
            is_cordova: () => true,
        }));
        vi.doMock('../src/globals', () => ({ DEBUG: false }));

        const session: any = { state: 'connecting', postMessage: vi.fn(), close: vi.fn() };
        const presentationApi = {
            onavailablechange: undefined as ((ev: { available: boolean }) => void) | undefined,
            requestSession: vi.fn(() => session),
        };
        vi.stubGlobal('navigator', { presentation: presentationApi });

        const { get_presentation } = await import('../src/dual-present');
        const promise = get_presentation();
        document.dispatchEvent(new Event('deviceready'));
        const presentation = await promise;

        const states: any[] = [];
        presentation.subject.subscribe((state) => states.push(state));
        presentation.enter_cast_mode();

        session.onmessage('{"width": 1280, "height": 720}');
        expect(states).toContainEqual({ cast_size: { width: 1280, height: 720 } });
    });
});
