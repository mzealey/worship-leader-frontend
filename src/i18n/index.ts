import { create } from 'zustand';
import { send_ui_notification } from '../component/notify';
import type { DBLangCode } from '../lang-types';
import { updateSetting } from '../settings-store';
import { song_language_translations } from '../song-languages';
import { LOCALE_SORT } from '../sort-helpers';
import { DEFAULT_LOCALE, is_locale, locale_dir, type Locale } from './locales';
import { language_name } from './messages';
import { activate_locale, i18n } from './runtime';

function set_document_lang(lang: string) {
    if (typeof document === 'undefined') return;
    const direction = locale_dir(lang);
    [document.documentElement, document.body].forEach((e) => {
        if (!e) return;
        e.setAttribute('dir', direction);
        e.setAttribute('lang', lang);
    });
}

// Activate a bundled locale, falling back to English for unknown locales.
export async function lang_setup(lang: string = DEFAULT_LOCALE): Promise<Locale> {
    const requested = lang || DEFAULT_LOCALE;
    const resolved = is_locale(requested) ? requested : DEFAULT_LOCALE;
    if (resolved !== requested) {
        send_ui_notification({ message_code: 'langpack-not-loaded' });
    }
    activate_locale(resolved);
    set_document_lang(resolved);
    return resolved;
}

interface AppLangState {
    appLang: string | undefined;
    setLanguage: (lang: string) => Promise<void>;
}

export const useAppLang = create<AppLangState>((set) => ({
    appLang: undefined,
    setLanguage: async (lang) => {
        const loaded_lang = await lang_setup(lang);
        set({ appLang: loaded_lang });
        updateSetting('lang', loaded_lang);
    },
}));

// Return the localized name of a language code
export function lang_name(lang_id: string) {
    // The data fetched from the server should always be up to date and more
    // correct than the language names bundled with this app build.
    const langs = song_language_translations();
    const app_lang = i18n.locale || useAppLang.getState().appLang;

    if (app_lang && langs?.[lang_id as DBLangCode]?.name?.[app_lang]) return langs[lang_id as DBLangCode]!.name![app_lang]!;

    // Fallback to our inbuilt translation or just the language id by itself
    return language_name(lang_id);
}

export function sorted_language_codes(languages: string[]) {
    languages.sort((a, b) => LOCALE_SORT(lang_name(a), lang_name(b)));

    return languages;
}

export { DEFAULT_LOCALE, is_locale, locale_dir, LOCALE_NAMES, LOCALES, type Locale } from './locales';
export {
    button_title,
    chord_selector_title,
    language_name,
    notification_message,
    section_title,
    setting_label,
    solfege_label,
    song_info_label,
    spinner_message,
} from './messages';
export { i18n } from './runtime';
