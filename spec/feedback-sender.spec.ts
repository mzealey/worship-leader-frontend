import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const storage = new Map<string, string>();
const ensureQueue = vi.fn();
const sendUsageTime = vi.fn();
const sendInitialData = vi.fn();

describe('feedback sender setup', () => {
    let setup_feedback_sender: typeof import('../src/feedback-sender').setup_feedback_sender;
    let now = 10_000_000;

    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        vi.useFakeTimers();
        storage.clear();
        now = 10_000_000;

        ensureQueue.mockImplementation((name: string) => (name === 'usage' ? sendUsageTime : sendInitialData));
        vi.spyOn(Date, 'now').mockImplementation(() => now);

        vi.doMock('../src/db', () => ({ DB_AVAILABLE: Promise.resolve({ type: () => 'offline' }) }));
        vi.doMock('../src/event-socket', () => ({ eventSocket: { ensure_queue: ensureQueue } }));
        vi.doMock('../src/globals', () => ({ APP_VERSION: '1.2.3', get_client_type: () => 'www' }));
        vi.doMock('../src/i18n', () => ({ useAppLang: { getState: () => ({ appLang: 'de' }) } }));
        vi.doMock('../src/persistent-storage.es5', () => ({
            persistentStorage: {
                getObj: vi.fn((key: string, fallback: unknown) => (storage.has(key) ? JSON.parse(storage.get(key)!) : fallback)),
                setObj: vi.fn((key: string, value: unknown) => storage.set(key, JSON.stringify(value))),
            },
        }));
        ({ setup_feedback_sender } = await import('../src/feedback-sender'));
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it('tracks usage time and sends initial app information', async () => {
        storage.set('usage-time', '10');
        storage.set('uses', '3');
        setup_feedback_sender();
        expect(ensureQueue).toHaveBeenCalledWith('usage', 1, 0);

        await Promise.resolve();
        await Promise.resolve();
        expect(ensureQueue).toHaveBeenCalledWith('initial', 1, 0);
        expect(sendInitialData).toHaveBeenCalledWith({
            ui: 'de',
            db: 'offline',
            w: window.innerWidth,
            h: window.innerHeight,
            u: 3,
            v: '1.2.3',
            t: 10,
            c: 'www',
        });

        now += 5000;
        vi.advanceTimersByTime(5000);
        expect(JSON.parse(storage.get('usage-time')!)).toBe(15);

        Object.defineProperty(document, 'hidden', { configurable: true, value: true });
        now += 5000;
        vi.advanceTimersByTime(5000);
        expect(JSON.parse(storage.get('usage-time')!)).toBe(15);
        Object.defineProperty(document, 'hidden', { configurable: true, value: false });

        vi.advanceTimersByTime(300000);
        expect(sendUsageTime).toHaveBeenCalledWith(15);
    });
});
