import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { is_online, useOnlineStatus } from '../src/online-status';

function set_online(online: boolean | undefined) {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: online });
}

describe('online status', () => {
    afterEach(() => {
        set_online(true);
    });

    it('reads navigator.onLine and reacts to online and offline events', () => {
        set_online(false);
        expect(is_online()).toBe(false);

        const { result, unmount } = renderHook(() => useOnlineStatus());
        expect(result.current).toBe(false);

        act(() => {
            set_online(true);
            window.dispatchEvent(new Event('online'));
        });
        expect(result.current).toBe(true);

        act(() => {
            set_online(false);
            window.dispatchEvent(new Event('offline'));
        });
        expect(result.current).toBe(false);
        unmount();
    });

    it('treats an unavailable navigator.onLine value as online', () => {
        set_online(undefined);
        expect(is_online()).toBe(true);
    });
});
