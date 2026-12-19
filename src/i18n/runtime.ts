import { setupI18n, type I18n } from '@lingui/core';
import { catalog_for } from './catalogs';
import { DEFAULT_LOCALE, is_locale, type Locale } from './locales';

/**
 * Shared Lingui runtime.
 *
 * Lingui macros compile to calls on the `i18n` exported from this module (see
 * `runtimeConfigModule` in lingui.config.ts). Keeping one instance means plain
 * modules and React components share the active locale.
 */
export const i18n: I18n = setupI18n();

export function activate_locale(locale: string): Locale {
    const resolved: Locale = is_locale(locale) ? locale : DEFAULT_LOCALE;
    i18n.loadAndActivate({ locale: resolved, messages: catalog_for(resolved) ?? {} });
    return resolved;
}

// English is always available as the initial/source locale.
activate_locale(DEFAULT_LOCALE);
