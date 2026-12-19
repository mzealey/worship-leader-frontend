/**
 * UI locale registry.
 *
 * Adding a language:
 *   1. add the code to LOCALES
 *   2. fill in LOCALE_NAMES and RTL_LOCALES below
 *   3. run `yarn i18n:extract` to create the catalog
 *   4. translate `src/locales/<code>/messages.po`
 */
export const LOCALES = [
    'ar',
    'ar-EN',
    'az',
    'az-RU',
    'bg',
    'cs',
    'de',
    'en',
    'es',
    'fr',
    'hu',
    'hy',
    'kk',
    'kk-CN',
    'kk-EN',
    'kmr',
    'kmr-AR',
    'ko',
    'ky',
    'ky-CN',
    'mn',
    'pt',
    'ru',
    'sk',
    'tr',
    'tr-RU',
    'ug-CN',
    'uz-EN',
] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'en';

/** Endonyms shown in the language switcher. */
export const LOCALE_NAMES: Record<Locale, string> = {
    ar: 'العربية',
    'ar-EN': 'ạlʿrbyẗ (nẓạm ạlktạbẗ: ạllạtynyẗ)',
    az: 'azərbaycan',
    'az-RU': 'азəрбајҹан (Скрипт: кирил)',
    bg: 'български',
    cs: 'čeština',
    de: 'Deutsch',
    en: 'English',
    es: 'español',
    fr: 'Français',
    hu: 'magyar',
    hy: 'Հայերեն',
    kk: 'Қазақша (кириллица)',
    'kk-CN': 'قازاقشا',
    'kk-EN': 'Qazaq tili (latyn)',
    kmr: 'Kurdî',
    'kmr-AR': 'كۇردي (نْڤیسین: أرَبي)',
    ko: '한국어',
    ky: 'кыргызча',
    'ky-CN': 'قىرعىزچا (جازۇۇسۇ: اراب)',
    mn: 'Монгол',
    pt: 'português',
    ru: 'Русский',
    sk: 'slovenčina',
    tr: 'Türkçe',
    'tr-RU': 'Тюркче (Кирил Язълъшъ)',
    'ug-CN': 'ئۇيغۇرچە',
    'uz-EN': "O'zbekcha (Lotincha)",
};

/** Right-to-left UI locales (taken from the legacy langpack directions). */
const RTL_LOCALES = new Set<string>(['ar', 'kk-CN', 'kmr-AR', 'ky-CN', 'ug-CN']);

export function is_locale(value: string | null | undefined): value is Locale {
    return !!value && (LOCALES as readonly string[]).includes(value);
}

export function locale_dir(locale: string | null | undefined): 'ltr' | 'rtl' {
    return locale && RTL_LOCALES.has(locale) ? 'rtl' : 'ltr';
}
