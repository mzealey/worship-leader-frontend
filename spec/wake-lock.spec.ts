import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

interface MockSentinel {
    release: ReturnType<typeof vi.fn>;
    addEventListener: ReturnType<typeof vi.fn>;
    triggerRelease: () => void;
}

function createWakeLockMock() {
    const sentinels: MockSentinel[] = [];
    const request = vi.fn(async () => {
        const releaseListeners: Array<() => void> = [];
        const sentinel: MockSentinel = {
            triggerRelease: () => releaseListeners.forEach((listener) => listener()),
            release: vi.fn(async () => {
                releaseListeners.forEach((listener) => listener());
            }),
            addEventListener: vi.fn((type: string, listener: () => void) => {
                if (type === 'release') releaseListeners.push(listener);
            }),
        };
        sentinels.push(sentinel);
        return sentinel;
    });
    return { request, sentinels };
}

let visibility: DocumentVisibilityState = 'visible';
let wakeLock: ReturnType<typeof createWakeLockMock> | undefined;
const originalVisibility = Object.getOwnPropertyDescriptor(document, 'visibilityState');
const originalWakeLock = Object.getOwnPropertyDescriptor(navigator, 'wakeLock');

function installWakeLock(mock?: ReturnType<typeof createWakeLockMock>) {
    wakeLock = mock;
    Object.defineProperty(navigator, 'wakeLock', {
        configurable: true,
        value: mock,
    });
}

function setVisibility(next: DocumentVisibilityState) {
    visibility = next;
    document.dispatchEvent(new Event('visibilitychange'));
}

describe('wake lock', () => {
    let wakeLockMod: typeof import('../src/wake-lock');

    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        visibility = 'visible';
        Object.defineProperty(document, 'visibilityState', {
            configurable: true,
            get: () => visibility,
        });
        installWakeLock(createWakeLockMock());
        delete (window as any).plugins;
        wakeLockMod = await import('../src/wake-lock');
    });

    afterEach(() => {
        delete (window as any).plugins;
        if (originalVisibility) Object.defineProperty(document, 'visibilityState', originalVisibility);
        else delete (document as any).visibilityState;
        if (originalWakeLock) Object.defineProperty(navigator, 'wakeLock', originalWakeLock);
        else delete (navigator as any).wakeLock;
    });

    it('holds a single screen wake lock while one or more holders are active', async () => {
        const release_first = wakeLockMod.hold_wake_lock();
        await vi.waitFor(() => expect(wakeLock!.request).toHaveBeenCalledTimes(1));
        expect(wakeLock!.sentinels).toHaveLength(1);

        const release_second = wakeLockMod.hold_wake_lock();
        await Promise.resolve();
        expect(wakeLock!.request).toHaveBeenCalledTimes(1);

        release_first();
        expect(wakeLock!.sentinels[0].release).not.toHaveBeenCalled();

        release_second();
        expect(wakeLock!.sentinels[0].release).toHaveBeenCalledTimes(1);
    });

    it('is idempotent when a release function is called twice', async () => {
        const release_first = wakeLockMod.hold_wake_lock();
        const release_second = wakeLockMod.hold_wake_lock();
        await vi.waitFor(() => expect(wakeLock!.request).toHaveBeenCalledTimes(1));

        release_first();
        release_first();
        expect(wakeLock!.sentinels[0].release).not.toHaveBeenCalled();

        release_second();
        release_second();
        expect(wakeLock!.sentinels[0].release).toHaveBeenCalledTimes(1);
    });

    it('releases while the page is hidden and re-acquires when visible again', async () => {
        const release = wakeLockMod.hold_wake_lock();
        await vi.waitFor(() => expect(wakeLock!.request).toHaveBeenCalledTimes(1));

        setVisibility('hidden');
        expect(wakeLock!.sentinels[0].release).toHaveBeenCalledTimes(1);

        setVisibility('visible');
        await vi.waitFor(() => expect(wakeLock!.request).toHaveBeenCalledTimes(2));
        expect(wakeLock!.sentinels).toHaveLength(2);

        release();
        expect(wakeLock!.sentinels[1].release).toHaveBeenCalledTimes(1);
    });

    it('is a no-op when the Screen Wake Lock API is unavailable', () => {
        installWakeLock(undefined);
        const release = wakeLockMod.hold_wake_lock();
        expect(() => release()).not.toThrow();
    });

    it('survives a rejected wake lock request and retries later', async () => {
        const request = vi
            .fn()
            .mockRejectedValueOnce(new Error('denied'))
            .mockResolvedValueOnce({
                release: vi.fn(async () => {}),
                addEventListener: vi.fn(),
            });
        installWakeLock({ request, sentinels: [] });
        const release = wakeLockMod.hold_wake_lock();
        await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(1));

        wakeLockMod.set_wake_lock_always_on(true);
        await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(2));

        wakeLockMod.set_wake_lock_always_on(false);
        release();
    });

    it('keeps the Cordova insomnia plugin in sync with holds and visibility', async () => {
        const keepAwake = vi.fn();
        const allowSleepAgain = vi.fn();
        (window as any).plugins = { insomnia: { keepAwake, allowSleepAgain } };

        const release = wakeLockMod.hold_wake_lock();
        expect(keepAwake).toHaveBeenCalledTimes(1);

        setVisibility('hidden');
        expect(allowSleepAgain).toHaveBeenCalledTimes(1);

        setVisibility('visible');
        expect(keepAwake).toHaveBeenCalledTimes(2);

        release();
        expect(allowSleepAgain).toHaveBeenCalledTimes(2);
    });

    it('supports always-on mode independent of song page holders', async () => {
        wakeLockMod.set_wake_lock_always_on(true);
        await vi.waitFor(() => expect(wakeLock!.request).toHaveBeenCalledTimes(1));

        setVisibility('hidden');
        expect(wakeLock!.sentinels[0].release).toHaveBeenCalledTimes(1);
        setVisibility('visible');
        await vi.waitFor(() => expect(wakeLock!.request).toHaveBeenCalledTimes(2));

        wakeLockMod.set_wake_lock_always_on(false);
        expect(wakeLock!.sentinels[1].release).toHaveBeenCalledTimes(1);
        expect(wakeLock!.request).toHaveBeenCalledTimes(2);
    });
});
