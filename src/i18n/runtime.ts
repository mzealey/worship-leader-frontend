import { setupI18n, type I18n } from '@lingui/core';
import { catalog_for, load_catalog } from './catalogs';
import { DEFAULT_LOCALE, is_locale, type Locale } from './locales';

/**
 * Shared Lingui runtime.
 *
 * Lingui macros compile to calls on the `i18n` exported from this module (see
 * `runtimeConfigModule` in lingui.config.ts). Keeping one instance means plain
 * modules and React components share the active locale.
 */
export const i18n: I18n = setupI18n();

export async function activate_locale(locale: string): Promise<Locale> {
    const resolved: Locale = is_locale(locale) ? locale : DEFAULT_LOCALE;
    const messages = await load_catalog(resolved);
    i18n.loadAndActivate({ locale: resolved, messages: messages ?? {} });
    return resolved;
}

// English is always bundled eagerly and available as the initial/source locale.
i18n.loadAndActivate({ locale: DEFAULT_LOCALE, messages: catalog_for(DEFAULT_LOCALE) ?? {} });
