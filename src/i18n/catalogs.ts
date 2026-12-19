/**
 * Compiled Lingui catalogs bundled into the app.
 *
 * English is the source/initial locale and is bundled eagerly so startup can
 * render synchronously. Every other locale is loaded on demand when selected
 * and then cached for the lifetime of the page. The service worker precaches
 * all emitted chunks, so offline builds can still switch language without a
 * network request once the app has been installed.
 */
const EAGER_CATALOG_MODULES = import.meta.glob('../locales/en/messages.po', {
    eager: true,
    import: 'messages',
}) as Record<string, Record<string, string>>;

const LAZY_CATALOG_MODULES = import.meta.glob(['../locales/*/messages.po', '!../locales/en/messages.po'], {
    import: 'messages',
}) as Record<string, () => Promise<Record<string, string>>>;

const catalogs: Record<string, Record<string, string>> = {};
const catalog_loaders: Record<string, () => Promise<Record<string, string>>> = {};

const locale_from_path = (file_path: string) => file_path.split('/').slice(-2)[0];

for (const [filePath, messages] of Object.entries(EAGER_CATALOG_MODULES)) {
    const locale = locale_from_path(filePath);
    if (locale) catalogs[locale] = messages;
}

for (const [filePath, loader] of Object.entries(LAZY_CATALOG_MODULES)) {
    const locale = locale_from_path(filePath);
    if (locale) catalog_loaders[locale] = loader;
}

export function catalog_for(locale: string): Record<string, string> | undefined {
    return catalogs[locale];
}

export async function load_catalog(locale: string): Promise<Record<string, string> | undefined> {
    const cached = catalogs[locale];
    if (cached) return cached;

    const loader = catalog_loaders[locale];
    if (!loader) return undefined;

    const messages = await loader();
    catalogs[locale] = messages;
    return messages;
}
