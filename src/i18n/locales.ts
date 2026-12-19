import LANGPACK_INDEX from '../../langpack/index.json';

/**
 * UI locale registry.
 *
 * Adding a language:
 *   1. add the code to LOCALES
 *   2. add its UI endonym to langpack/index.json and add it to RTL_LOCALES if RTL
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

/** Endonyms shown in the language switcher, from the server-generated langpack index. */
const LANGPACK_LOCALE_NAMES = LANGPACK_INDEX as Record<string, string>;

export const LOCALE_NAMES = Object.fromEntries(LOCALES.map((locale) => [locale, LANGPACK_LOCALE_NAMES[locale] ?? locale])) as Record<Locale, string>;

/** Right-to-left UI locales (taken from the legacy langpack directions). */
const RTL_LOCALES = new Set<string>(['ar', 'kk-CN', 'kmr-AR', 'ky-CN', 'ug-CN']);

export function is_locale(value: string | null | undefined): value is Locale {
    return !!value && (LOCALES as readonly string[]).includes(value);
}

export function locale_dir(locale: string | null | undefined): 'ltr' | 'rtl' {
    return locale && RTL_LOCALES.has(locale) ? 'rtl' : 'ltr';
}
