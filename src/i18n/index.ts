import { t } from '@lingui/core/macro';
import { create } from 'zustand';
import { bundled_langpack, load_bundled_langpack } from '../bundled-langpack';
import { send_ui_notification } from '../component/notify';
import type { DBLangCode } from '../lang-types';
import { updateSetting } from '../settings-store';
import { song_language_translations } from '../song-languages';
import { LOCALE_SORT } from '../sort-helpers';
import { DEFAULT_LOCALE, is_locale, locale_dir, LOCALE_NAMES, type Locale } from './locales';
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

// Activate a bundled locale, falling back to English for unknown or unavailable locales.
export async function lang_setup(lang: string = DEFAULT_LOCALE): Promise<Locale> {
    const requested = lang || DEFAULT_LOCALE;
    let resolved = is_locale(requested) ? requested : DEFAULT_LOCALE;
    let notified = false;
    if (resolved !== requested) {
        notified = true;
        send_ui_notification({ message: t`Could not change the language - perhaps you are not connected to the internet?` });
    }
    try {
        await Promise.all([activate_locale(resolved), load_bundled_langpack(resolved)]);
    } catch (e) {
        // The locale catalog is loaded lazily, so it may not be available if the
        // chunk could not be fetched. Fall back to the eagerly bundled English
        // catalog rather than failing startup.
        resolved = DEFAULT_LOCALE;
        await Promise.all([activate_locale(resolved), load_bundled_langpack(resolved)]);
        if (!notified) {
            send_ui_notification({ message: t`Could not change the language - perhaps you are not connected to the internet?` });
        }
        if (import.meta.env.DEV) console.warn('Failed to load locale catalog', e);
    }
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
    // Prefer the language names loaded from the server database index.
    const langs = song_language_translations();
    const app_lang = i18n.locale || useAppLang.getState().appLang;

    if (app_lang && langs?.[lang_id as DBLangCode]?.name?.[app_lang]) return langs[lang_id as DBLangCode]!.name![app_lang]!;

    // Fall back to UI locale endonyms, then the embedded minimal langpack
    // dictionary so new song languages are named even before (or without)
    // server metadata.
    return (LOCALE_NAMES as Record<string, string>)[lang_id] ?? bundled_langpack(app_lang ?? DEFAULT_LOCALE).language_names[lang_id] ?? lang_id;
}

export function sorted_language_codes(languages: string[]) {
    languages.sort((a, b) => LOCALE_SORT(lang_name(a), lang_name(b)));

    return languages;
}

export { DEFAULT_LOCALE, is_locale, locale_dir, LOCALE_NAMES, LOCALES, type Locale } from './locales';
export { solfege_label, song_info_label, song_section_label, song_slide_title } from './messages';
export { i18n } from './runtime';
