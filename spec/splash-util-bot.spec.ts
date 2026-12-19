// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('bot detection', () => {
    beforeEach(() => {
        vi.resetModules();
        vi.clearAllMocks();
        vi.doMock('../src/globals', () => ({ BUILD_TYPE: 'www' }));
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it('treats webdriver/headless user agents as bots without loading botd', async () => {
        Object.defineProperty(window, 'navigator', {
            configurable: true,
            value: { userAgent: 'Mozilla/5.0 Chrome/136.0.0.0 Mobile Safari/537.36', webdriver: true },
        });
        const load = vi.fn();
        vi.doMock('@fingerprintjs/botd', () => ({ load }));

        const mod = await import('../src/splash-util.es5');

        expect(mod.is_bot()).toBe(true);
        await expect(mod.detect_bot()).resolves.toBe(true);
        expect(load).not.toHaveBeenCalled();
    });

    it('uses botd for normal browsers and caches the result', async () => {
        Object.defineProperty(window, 'navigator', {
            configurable: true,
            value: { userAgent: 'Mozilla/5.0 Chrome/136.0.0.0 Safari/537.36', webdriver: false },
        });
        const detect = vi.fn(async () => ({ bot: true }));
        const load = vi.fn(async () => ({ detect }));
        vi.doMock('@fingerprintjs/botd', () => ({ load }));

        const mod = await import('../src/splash-util.es5');

        expect(mod.is_bot()).toBe(false);
        await expect(mod.detect_bot()).resolves.toBe(true);
        await expect(mod.detect_bot()).resolves.toBe(true);
        expect(load).toHaveBeenCalledTimes(1);
        expect(detect).toHaveBeenCalledTimes(1);
        expect(mod.is_bot()).toBe(true);
    });

    it('returns false if loading or running botd fails', async () => {
        Object.defineProperty(window, 'navigator', {
            configurable: true,
            value: { userAgent: 'Mozilla/5.0 Chrome/136.0.0.0 Safari/537.36', webdriver: false },
        });
        vi.doMock('@fingerprintjs/botd', () => ({
            load: vi.fn(async () => {
                throw new Error('chunk unavailable');
            }),
        }));

        const mod = await import('../src/splash-util.es5');

        await expect(mod.detect_bot()).resolves.toBe(false);
        expect(mod.is_bot()).toBe(false);
    });
});
