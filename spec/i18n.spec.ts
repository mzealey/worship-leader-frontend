// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { DBLangCode } from '../src/lang-types';

vi.mock('../src/song-languages', () => ({
    song_language_translations: vi.fn(),
}));

vi.mock('../src/settings-store', () => ({
    updateSetting: vi.fn(),
}));

vi.mock('../src/component/notify', () => ({
    send_ui_notification: vi.fn(),
}));

describe('i18n', () => {
    let i18nMod: typeof import('../src/i18n');
    let runtimeMod: typeof import('../src/i18n/runtime');
    let songLanguagesMod: typeof import('../src/song-languages');
    let notifyMod: typeof import('../src/component/notify');
    let fetchMock: ReturnType<typeof vi.fn>;

    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        fetchMock = vi.fn();
        vi.stubGlobal('fetch', fetchMock);
        document.body.innerHTML = '';

        songLanguagesMod = await import('../src/song-languages');
        notifyMod = await import('../src/component/notify');
        i18nMod = await import('../src/i18n');
        runtimeMod = await import('../src/i18n/runtime');
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    describe('lang_setup', () => {
        it('activates a bundled locale without fetching langpack json', async () => {
            const loaded = await i18nMod.lang_setup('en');

            expect(loaded).toBe('en');
            expect(fetchMock).not.toHaveBeenCalled();
            expect(runtimeMod.i18n.locale).toBe('en');
            expect(document.documentElement.getAttribute('dir')).toBe('ltr');
            expect(document.documentElement.getAttribute('lang')).toBe('en');
        });

        it('sets rtl direction for right-to-left locales', async () => {
            await i18nMod.lang_setup('ar');

            expect(document.documentElement.getAttribute('dir')).toBe('rtl');
            expect(document.documentElement.getAttribute('lang')).toBe('ar');
        });

        it('activates the bundled Malagasy locale and catalog', async () => {
            const loaded = await i18nMod.lang_setup('mg');

            expect(loaded).toBe('mg');
            expect(i18nMod.LOCALE_NAMES.mg).toBe('Malagasy');
            expect(runtimeMod.i18n.locale).toBe('mg');
            expect(i18nMod.song_info_label('sref')).toBe("Andininy ao amin'ny Baiboly");
            const catalogs = await import('../src/i18n/catalogs');
            const mg_messages = Object.values((await catalogs.load_catalog('mg')) ?? {}).flat();
            expect(mg_messages).toContain('Mpitarika Fiderana');
            expect(mg_messages).toContain("Andiany avy ao amin'ny Mpitarika Fiderana");
            expect(document.documentElement.getAttribute('dir')).toBe('ltr');
            expect(document.documentElement.getAttribute('lang')).toBe('mg');
        });

        it('falls back to English and notifies for unknown locales', async () => {
            const loaded = await i18nMod.lang_setup('zz');

            expect(loaded).toBe('en');
            expect(i18nMod.useAppLang.getState().appLang).toBeUndefined();
            expect(notifyMod.send_ui_notification).toHaveBeenCalledWith({
                message: 'Could not change the language - perhaps you are not connected to the internet?',
            });
        });
    });

    describe('setLanguage', () => {
        it('activates the language, stores it and updates the setting', async () => {
            await i18nMod.useAppLang.getState().setLanguage('en');

            expect(i18nMod.useAppLang.getState().appLang).toBe('en');
            expect(runtimeMod.i18n.locale).toBe('en');
            const { updateSetting } = await import('../src/settings-store');
            expect(updateSetting).toHaveBeenCalledWith('lang', 'en');
        });
    });

    describe('sorted_language_codes', () => {
        it('sorts language codes by their localized names', async () => {
            vi.mocked(songLanguagesMod.song_language_translations).mockReturnValue({} as Record<DBLangCode, { name: Record<string, string>; count: number }>);
            await i18nMod.lang_setup('en');

            const codes = ['tr', 'en'];
            expect(i18nMod.sorted_language_codes(codes)).toBe(codes);
            expect(codes).toEqual(['en', 'tr']);
        });
    });

    describe('lang_name', () => {
        it('uses server-provided language names for the active locale first', async () => {
            vi.mocked(songLanguagesMod.song_language_translations).mockReturnValue({
                fr: { name: { en: 'French from server' }, count: 1 },
            } as Record<DBLangCode, { name: Record<string, string>; count: number }>);

            await i18nMod.lang_setup('en');

            expect(i18nMod.lang_name('fr')).toBe('French from server');
        });

        it('falls back to UI language names from the langpack index', async () => {
            vi.mocked(songLanguagesMod.song_language_translations).mockReturnValue({} as Record<DBLangCode, { name: Record<string, string>; count: number }>);

            await i18nMod.lang_setup('en');

            expect(i18nMod.lang_name('es')).toBe('español');
        });

        it('falls back to the language code for unknown languages', async () => {
            vi.mocked(songLanguagesMod.song_language_translations).mockReturnValue({} as Record<DBLangCode, { name: Record<string, string>; count: number }>);

            await i18nMod.lang_setup('en');

            expect(i18nMod.lang_name('zz')).toBe('zz');
        });
    });
});
