import { useEffect } from 'react';

interface WakeLockSentinelLike {
    release: () => Promise<void>;
    addEventListener?: (type: 'release', listener: () => void) => void;
}

interface WakeLockLike {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
}

interface InsomniaPlugin {
    keepAwake: () => void;
    allowSleepAgain: () => void;
}

let lock_holders = 0;
let always_on = false;
let sentinel: WakeLockSentinelLike | null = null;
let pending_request: Promise<WakeLockSentinelLike> | null = null;
let native_awake = false;
let visibility_listener_added = false;

function get_wake_lock(): WakeLockLike | undefined {
    if (typeof navigator === 'undefined') return undefined;
    return (navigator as Navigator & { wakeLock?: WakeLockLike }).wakeLock;
}

function get_insomnia(): InsomniaPlugin | undefined {
    if (typeof window === 'undefined') return undefined;
    return (window as unknown as { plugins?: { insomnia?: InsomniaPlugin } }).plugins?.insomnia;
}

function is_visible(): boolean {
    return typeof document === 'undefined' || document.visibilityState !== 'hidden';
}

function should_hold(): boolean {
    return always_on || lock_holders > 0;
}

async function request_screen_wake_lock(): Promise<void> {
    if (!should_hold() || sentinel || pending_request || !is_visible()) return;

    const wake_lock = get_wake_lock();
    if (!wake_lock) return;

    let request: Promise<WakeLockSentinelLike>;
    try {
        request = wake_lock.request('screen');
    } catch {
        // Some browsers throw synchronously when the page is not focused.
        return;
    }

    pending_request = request;
    try {
        const new_sentinel = await request;
        if (!should_hold() || !is_visible()) {
            try {
                await new_sentinel.release();
            } catch {
                // Already released
            }
            return;
        }

        sentinel = new_sentinel;
        new_sentinel.addEventListener?.('release', () => {
            if (sentinel === new_sentinel) sentinel = null;
        });
    } catch {
        // Wake lock requests can be rejected (eg if the document is not focused).
        // It will be retried the next time a page becomes visible again.
    } finally {
        if (pending_request === request) pending_request = null;
    }
}

function release_screen_wake_lock(): void {
    const current = sentinel;
    sentinel = null;
    if (!current) return;

    try {
        const result = current.release();
        if (result && typeof result.catch === 'function') result.catch(() => {});
    } catch {
        // Already released
    }
}

function update_native_wake_lock(): void {
    const insomnia = get_insomnia();
    if (!insomnia) return;

    const should_be_awake = always_on || (lock_holders > 0 && is_visible());
    try {
        if (should_be_awake && !native_awake) {
            insomnia.keepAwake();
            native_awake = true;
        } else if (!should_be_awake && native_awake) {
            insomnia.allowSleepAgain();
            native_awake = false;
        }
    } catch {
        // Native plugin failed; nothing more we can do.
    }
}

function on_visibility_change(): void {
    if (!should_hold()) return;

    update_native_wake_lock();
    if (is_visible()) void request_screen_wake_lock();
    else release_screen_wake_lock();
}

function add_visibility_listener(): void {
    if (visibility_listener_added || typeof document === 'undefined') return;
    document.addEventListener('visibilitychange', on_visibility_change);
    visibility_listener_added = true;
}

function remove_visibility_listener(): void {
    if (!visibility_listener_added || typeof document === 'undefined') return;
    document.removeEventListener('visibilitychange', on_visibility_change);
    visibility_listener_added = false;
}

function update_wake_lock(): void {
    if (should_hold()) {
        add_visibility_listener();
        update_native_wake_lock();
        if (is_visible()) void request_screen_wake_lock();
        else release_screen_wake_lock();
    } else {
        remove_visibility_listener();
        update_native_wake_lock();
        release_screen_wake_lock();
    }
}

/**
 * Keep the screen awake until the returned release function is called.
 * Multiple holders share one wake lock; releasing one holder only releases
 * the lock once the last holder has gone.
 */
export function hold_wake_lock(): () => void {
    lock_holders++;
    update_wake_lock();

    let released = false;
    return () => {
        if (released) return;
        released = true;
        lock_holders = Math.max(0, lock_holders - 1);
        update_wake_lock();
    };
}

/** Keep the screen awake across the whole app while enabled. */
export function set_wake_lock_always_on(enabled: boolean): void {
    if (always_on === enabled) return;
    always_on = enabled;
    update_wake_lock();
}

/** Hold a wake lock while `active` is true (eg while viewing a song page). */
export function useWakeLock(active: boolean): void {
    useEffect(() => {
        if (!active) return;
        return hold_wake_lock();
    }, [active]);
}
