// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('fake audio setup', () => {
    beforeEach(() => {
        vi.resetModules();
        vi.useFakeTimers();
        document.body.innerHTML = '';
        Object.defineProperty(navigator, 'userAgent', { configurable: true, value: 'Safari Version 17' });
        vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
        vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it('creates, plays and cleans up the Safari audio hack', async () => {
        vi.doMock('../src/globals', () => ({ BUILD_TYPE: 'www' }));
        const mod = await import('../src/fake-audio');

        mod.setup_fake_audio();
        const audio = document.querySelector('audio');
        expect(audio).not.toBeNull();
        expect(audio!.getAttribute('src')).toBe('silence.mp3');

        mod.play_fake_audio();
        mod.play_fake_audio();
        expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();

        vi.runAllTimers();
        expect(document.querySelector('audio')).toBeNull();
        expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
    });

    it('is a no-op on browsers without the Safari hack', async () => {
        Object.defineProperty(navigator, 'userAgent', { configurable: true, value: 'Mozilla/5.0 Chrome' });
        vi.doMock('../src/globals', () => ({ BUILD_TYPE: 'www' }));
        const mod = await import('../src/fake-audio');

        mod.setup_fake_audio();
        mod.play_fake_audio();

        expect(document.querySelector('audio')).toBeNull();
    });
});
