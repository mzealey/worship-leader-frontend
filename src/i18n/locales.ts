/**
 * Supported UI locales.
 *
 * This is the source of truth for the UI language list. `name` is each
 * language's own non-translated endonym for the language chooser; it is not
 * part of the Lingui catalogs or server langpack data.
 *
 * Adding a language:
 *   1. add an entry here
 *   2. create/translate `src/locales/<code>/messages.po`
 */
const UI_LOCALES = [
    { code: 'ar', name: 'العربية', dir: 'rtl' },
    { code: 'ar-EN', name: 'ạlʿrbyẗ (nẓạm ạlktạbẗ: ạllạtynyẗ)', dir: 'ltr' },
    { code: 'az', name: 'azərbaycan', dir: 'ltr' },
    { code: 'az-RU', name: 'азəрбајҹан (Скрипт: кирил)', dir: 'ltr' },
    { code: 'bg', name: 'български', dir: 'ltr' },
    { code: 'cs', name: 'čeština', dir: 'ltr' },
    { code: 'de', name: 'Deutsch', dir: 'ltr' },
    { code: 'en', name: 'English', dir: 'ltr' },
    { code: 'es', name: 'español', dir: 'ltr' },
    { code: 'fr', name: 'Français', dir: 'ltr' },
    { code: 'hu', name: 'magyar', dir: 'ltr' },
    { code: 'hy', name: 'հայերեն', dir: 'ltr' },
    { code: 'kk', name: 'Қазақша (кириллица)', dir: 'ltr' },
    { code: 'kk-CN', name: 'قازاقشا', dir: 'rtl' },
    { code: 'kk-EN', name: 'Qazaq tili (latyn)', dir: 'ltr' },
    { code: 'kmr', name: 'Kurdî', dir: 'ltr' },
    { code: 'kmr-AR', name: 'كۇردي (نْڤیسین: أرَبي)', dir: 'rtl' },
    { code: 'ko', name: '한국어', dir: 'ltr' },
    { code: 'ky', name: 'кыргызча', dir: 'ltr' },
    { code: 'ky-CN', name: 'قىرعىزچا (جازۇۇسۇ: اراب)', dir: 'rtl' },
    { code: 'mg', name: 'Malagasy', dir: 'ltr' },
    { code: 'mn', name: 'Монгол', dir: 'ltr' },
    { code: 'pt', name: 'português', dir: 'ltr' },
    { code: 'ru', name: 'Русский', dir: 'ltr' },
    { code: 'sk', name: 'slovenčina', dir: 'ltr' },
    { code: 'tr', name: 'Türkçe', dir: 'ltr' },
    { code: 'tr-RU', name: 'Тюркче (Кирил Язълъшъ)', dir: 'ltr' },
    { code: 'ug-CN', name: 'ئۇيغۇرچە', dir: 'rtl' },
    { code: 'uz-EN', name: "O'zbekcha (Lotincha)", dir: 'ltr' },
] as const;

export type Locale = (typeof UI_LOCALES)[number]['code'];

export const LOCALES: readonly Locale[] = UI_LOCALES.map((locale) => locale.code);

export const LOCALE_NAMES = Object.fromEntries(UI_LOCALES.map(({ code, name }) => [code, name])) as Record<Locale, string>;

export const DEFAULT_LOCALE: Locale = 'en';

export function is_locale(value: string | null | undefined): value is Locale {
    return !!value && (LOCALES as readonly string[]).includes(value);
}

export function locale_dir(locale: string | null | undefined): 'ltr' | 'rtl' {
    return UI_LOCALES.find((entry) => entry.code === locale)?.dir ?? 'ltr';
}
