import { vi } from 'vitest';
import { is_locale, locale_dir, LOCALE_NAMES, LOCALES } from '../../../src/i18n/locales';
import {
    button_title,
    chord_selector_title,
    language_name,
    notification_message,
    section_title,
    setting_label,
    solfege_label,
    song_info_label,
    spinner_message,
} from '../../../src/i18n/messages';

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
        button_title,
        chord_selector_title,
        language_name,
        notification_message,
        section_title,
        setting_label,
        solfege_label,
        song_info_label,
        spinner_message,
    };
}
