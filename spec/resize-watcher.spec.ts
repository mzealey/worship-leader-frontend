import { afterEach, describe, expect, it, vi } from 'vitest';
import * as resizeWatcherMod from '../src/resize-watcher';

describe('resize-watcher', function () {
    const originalWidth = Object.getOwnPropertyDescriptor(window, 'innerWidth');

    afterEach(() => {
        vi.useRealTimers();
        if (originalWidth) Object.defineProperty(window, 'innerWidth', originalWidth);
    });

    function set_width(width: number) {
        Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: width });
    }

    it('exports send_fake_resize function', function () {
        expect(typeof resizeWatcherMod.send_fake_resize).toBe('function');
    });

    it('exports on_resize function', function () {
        expect(typeof resizeWatcherMod.on_resize).toBe('function');
    });

    it('on_resize returns a Subscription with unsubscribe method', function () {
        const callback = vi.fn();
        const result = resizeWatcherMod.on_resize(callback);

        expect(typeof result.unsubscribe).toBe('function');
        result.unsubscribe();
    });

    it('send_fake_resize triggers event', function () {
        expect(() => resizeWatcherMod.send_fake_resize()).not.toThrow();
    });

    it('emits width changes immediately and a trailing change after the wait', () => {
        vi.useFakeTimers();
        const callback = vi.fn();
        set_width(800);
        const subscription = resizeWatcherMod.on_resize(callback, 200);

        window.dispatchEvent(new Event('resize'));
        expect(callback).toHaveBeenLastCalledWith(800);

        set_width(900);
        window.dispatchEvent(new Event('resize'));
        expect(callback).toHaveBeenCalledTimes(1);

        vi.advanceTimersByTime(200);
        expect(callback).toHaveBeenLastCalledWith(900);
        expect(callback).toHaveBeenCalledTimes(2);

        // Height-only resizes with unchanged width are ignored.
        window.dispatchEvent(new Event('resize'));
        expect(callback).toHaveBeenCalledTimes(2);

        subscription.unsubscribe();
        set_width(1000);
        window.dispatchEvent(new Event('resize'));
        vi.advanceTimersByTime(200);
        expect(callback).toHaveBeenCalledTimes(2);
    });

    it('send_fake_resize notifies active subscribers', () => {
        const callback = vi.fn();
        const subscription = resizeWatcherMod.on_resize(callback);
        resizeWatcherMod.send_fake_resize();
        expect(callback).toHaveBeenCalledWith(0);
        subscription.unsubscribe();
    });
});
