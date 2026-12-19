import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const storage = new Map<string, string>();

describe('platform utilities', () => {
    let mod: typeof import('../src/platform-utils');
    let now = 1_000_000;

    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        storage.clear();
        now = 1_000_000;

        vi.doMock('../src/persistent-storage.es5', () => ({
            persistentStorage: {
                getObj: vi.fn((key: string, fallback: unknown) => (storage.has(key) ? JSON.parse(storage.get(key)!) : fallback)),
                setObj: vi.fn((key: string, value: unknown) => storage.set(key, JSON.stringify(value))),
            },
        }));
        vi.spyOn(Date, 'now').mockImplementation(() => now);
        mod = await import('../src/platform-utils');
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
        delete (window as any).chrome;
    });

    it.each([
        ['IEMobile iPhone', undefined],
        ['Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', 'https://itunes.apple.com/us/app/worship-leader-world-language/id574971903'],
        ['Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)', 'https://itunes.apple.com/us/app/worship-leader-world-language/id574971903'],
        ['Mozilla/5.0 (Linux; Android 14)', 'https://play.google.com/store/apps/details?id=com.mzealey.worship.leader'],
        ['Mozilla/5.0 (X11; Linux x86_64) Firefox', undefined],
    ])('gets app download link for %s', (userAgent, expected) => {
        Object.defineProperty(window.navigator, 'userAgent', { configurable: true, value: userAgent });
        expect(mod.get_app_dl_link()?.href).toBe(expected);
    });

    it('gets chrome extension download link when chrome runtime messaging exists', () => {
        Object.defineProperty(window.navigator, 'userAgent', { configurable: true, value: 'Mozilla/5.0 Chrome' });
        vi.stubGlobal('chrome', { runtime: { sendMessage: vi.fn() } });
        expect(mod.get_app_dl_link()).toEqual({
            href: 'https://chrome.google.com/webstore/detail/worship-leader/mjklaaodihaohclhbebonimanionolac',
            target: '_blank',
        });
    });

    it('decides when to show the app prompt based on use count and frequency', () => {
        expect(mod.should_show_prompt()).toBe(false);

        storage.set('uses', '5');
        expect(mod.should_show_prompt()).toBe(true);
        expect(JSON.parse(storage.get('last-app-prompt')!)).toBe(now);

        now += 24 * 60 * 60 * 1000;
        expect(mod.should_show_prompt()).toBe(false);

        now += 25 * 24 * 60 * 60 * 1000;
        expect(mod.should_show_prompt()).toBe(true);
        expect(JSON.parse(storage.get('last-app-prompt')!)).toBe(now);
    });
});
