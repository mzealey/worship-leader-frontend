/**
 * Compiled Lingui catalogs bundled into the app.
 *
 * All registered locales are bundled eagerly so offline builds (www, phonegap
 * and the standalone songbook-viewer page) can switch language without any
 * network request.
 */
const CATALOG_MODULES = import.meta.glob('../locales/*/messages.po', {
    eager: true,
    import: 'messages',
}) as Record<string, Record<string, string>>;

const catalogs: Record<string, Record<string, string>> = {};

for (const [filePath, messages] of Object.entries(CATALOG_MODULES)) {
    const locale = filePath.split('/').slice(-2)[0];
    if (locale) catalogs[locale] = messages;
}

export function catalog_for(locale: string): Record<string, string> | undefined {
    return catalogs[locale];
}
