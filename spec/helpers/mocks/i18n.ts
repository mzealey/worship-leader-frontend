import { vi } from 'vitest';
import { is_locale, locale_dir, LOCALE_NAMES, LOCALES } from '../../../src/i18n/locales';
import { solfege_label, song_info_label, song_section_label, song_slide_title } from '../../../src/i18n/messages';

export function createI18nMock() {
    const appLangStore = {
        appLang: 'en',
        setLanguage: vi.fn(),
    };

    return {
        useAppLang: Object.assign(() => appLangStore, {
            getState: () => appLangStore,
        }),
        lang_name: (code: string) => code,
        sorted_language_codes: (codes: string[]) => codes,
        lang_setup: vi.fn().mockResolvedValue('en'),
        is_locale,
        LOCALES,
        LOCALE_NAMES,
        locale_dir,
        solfege_label,
        song_info_label,
        song_section_label,
        song_slide_title,
    };
}
