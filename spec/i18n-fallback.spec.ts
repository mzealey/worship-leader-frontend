// @vitest-environment jsdom
import { transform } from '@lingui/native-tools';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MACRO_TRANSFORM_OPTIONS } from '../lingui.config';

vi.mock('../src/song-languages', () => ({
    song_language_translations: vi.fn(),
}));
vi.mock('../src/settings-store', () => ({
    updateSetting: vi.fn(),
}));
vi.mock('../src/component/notify', () => ({
    send_ui_notification: vi.fn(),
}));

describe('i18n catalog load failure', () => {
    beforeEach(() => {
        vi.resetModules();
        vi.clearAllMocks();
        vi.doMock('../src/i18n/catalogs', () => ({
            catalog_for: vi.fn(() => ({})),
            load_catalog: vi.fn(async (locale: string) => {
                if (locale === 'ar') throw new Error('offline');
                return {};
            }),
        }));
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it('falls back to English when a lazily loaded locale catalog cannot be fetched', async () => {
        const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const i18nMod = await import('../src/i18n');
        const runtimeMod = await import('../src/i18n/runtime');
        const notifyMod = await import('../src/component/notify');

        await expect(i18nMod.lang_setup('ar')).resolves.toBe('en');
        expect(runtimeMod.i18n.locale).toBe('en');
        expect(notifyMod.send_ui_notification).toHaveBeenCalledWith({
            message: 'Could not change the language - perhaps you are not connected to the internet?',
        });
        expect(warnSpy).toHaveBeenCalled();
    });

    it('keeps the English source message in production descriptors so missing catalog entries are readable', async () => {
        const result = await transform(
            "import { t } from '@lingui/core/macro';\nexport const label = t`Your email address`;",
            'test.tsx',
            MACRO_TRANSFORM_OPTIONS,
        );

        // Without the message field the runtime renders the generated id (e.g. "JJ-Bhk").
        expect(result.code).toContain('message: "Your email address"');
    });
});
