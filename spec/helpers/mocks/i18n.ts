import { vi } from 'vitest';
import { is_locale, locale_dir, LOCALE_NAMES, LOCALES } from '../../../src/i18n/locales';
import { solfege_label, song_info_label, song_section_label, song_slide_title } from '../../../src/i18n/messages';

function buildI18nMock(lang: string) {
    const appLangStore = {
        appLang: lang,
        setLanguage: vi.fn(),
    };

    return {
        useAppLang: Object.assign((selector?: (state: typeof appLangStore) => unknown) => (selector ? selector(appLangStore) : appLangStore), {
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

export function createI18nMock() {
    return buildI18nMock('en');
}

export function createI18nMockForLang(lang: string) {
    return buildI18nMock(lang);
}
