#!/usr/bin/env node
/**
 * Translation gate.
 *
 * 1. Every locale declared in src/i18n/locales.ts must have a catalog, and
 *    every catalog must be declared there.
 * 2. Every message in the English source catalog must have a non-empty
 *    translation in every other locale, with matching ICU placeholders.
 *
 * Run with `--create` to run `lingui extract --clean` first.
 */
import { getConfig } from '@lingui/conf';
import { getCatalogs } from '@lingui/cli/api';
import { formatter } from '@lingui/format-po';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const LOCALES_FILE = join(ROOT, 'src/i18n/locales.ts');
const CATALOG_DIR = join(ROOT, 'src/locales');
const SOURCE_LOCALE = 'en';

if (process.argv.includes('--create')) {
    execFileSync('yarn', ['lingui', 'extract', '--clean'], { cwd: ROOT, stdio: 'inherit' });
}

function declaredLocales() {
    const registry = readFileSync(LOCALES_FILE, 'utf8');
    const codes = [...registry.matchAll(/\{\s*code:\s*'([^']+)'/g)].map((m) => m[1]);
    if (codes.length === 0) {
        console.error(`Could not read UI locales from ${LOCALES_FILE}`);
        process.exit(1);
    }
    return codes;
}

const po = formatter({ lineNumbers: false });

async function readCatalog(locale) {
    const file = join(CATALOG_DIR, locale, 'messages.po');
    if (!existsSync(file)) return null;
    const content = readFileSync(file, 'utf8');
    return po.parse(content, { locale, sourceLocale: SOURCE_LOCALE, filename: file });
}

const locales = declaredLocales();
let failed = false;

const catalogDirs = readdirSync(CATALOG_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(CATALOG_DIR, entry.name, 'messages.po')))
    .map((entry) => entry.name);
for (const locale of catalogDirs) {
    if (!locales.includes(locale)) {
        console.error(`${locale}: catalog exists but locale is not declared in src/i18n/locales.ts`);
        failed = true;
    }
}

const source = await readCatalog(SOURCE_LOCALE);
if (!source) {
    console.error(`Missing source catalog src/locales/${SOURCE_LOCALE}/messages.po`);
    process.exit(1);
}

const sourceIds = new Set(Object.keys(source));

// Make sure the source catalog matches the strings currently in the source
// tree. Otherwise a build could ship stale catalogs and fall back to message
// ids or English text for newly added/changed strings.
const linguiConfig = getConfig({ cwd: ROOT });
const [catalog] = await getCatalogs(linguiConfig);
const extracted = (await catalog?.collect()) ?? {};
const extractedIds = new Set(Object.keys(extracted));
const missingFromCatalog = [...extractedIds].filter((id) => !sourceIds.has(id));
const staleInCatalog = [...sourceIds].filter((id) => !extractedIds.has(id) && !source[id].obsolete);
if (missingFromCatalog.length > 0 || staleInCatalog.length > 0) {
    failed = true;
    if (missingFromCatalog.length > 0) {
        console.error(`${SOURCE_LOCALE}: ${missingFromCatalog.length} new message(s) not in catalog (run yarn i18n:extract)`);
        for (const id of missingFromCatalog.slice(0, 20)) console.error(`  - ${JSON.stringify((extracted[id]?.message ?? '').slice(0, 120))}`);
        if (missingFromCatalog.length > 20) console.error(`  ... and ${missingFromCatalog.length - 20} more`);
    }
    if (staleInCatalog.length > 0) {
        console.error(`${SOURCE_LOCALE}: ${staleInCatalog.length} obsolete message(s) still in catalog (run yarn i18n:extract)`);
        for (const id of staleInCatalog.slice(0, 20)) console.error(`  - ${JSON.stringify((source[id]?.message ?? '').slice(0, 120))}`);
        if (staleInCatalog.length > 20) console.error(`  ... and ${staleInCatalog.length - 20} more`);
    }
}

/** Extract ICU variables (not plural/select keywords) for a rough parity check. */
function placeholders(message) {
    return new Set([...String(message ?? '').matchAll(/\{\s*([a-zA-Z0-9_][a-zA-Z0-9_]*)\s*(?=[},])/g)].map((m) => m[1]));
}

for (const locale of locales) {
    if (locale === SOURCE_LOCALE) continue;

    const catalog = await readCatalog(locale);
    if (!catalog) {
        console.error(`${locale}: missing catalog src/locales/${locale}/messages.po`);
        failed = true;
        continue;
    }

    const missing = [];
    const stale = [];
    const broken = [];
    for (const id of sourceIds) {
        if (!(id in catalog)) {
            missing.push(id);
            continue;
        }
        const sourceMessage = source[id]?.message ?? '';
        const translation = catalog[id]?.translation ?? '';
        if (!translation.trim()) {
            missing.push(id);
            continue;
        }
        const expected = placeholders(sourceMessage);
        const actual = placeholders(translation);
        for (const name of expected) {
            if (!actual.has(name)) broken.push({ id, message: sourceMessage, detail: `missing placeholder {${name}}` });
        }
        for (const name of actual) {
            if (!expected.has(name)) broken.push({ id, message: sourceMessage, detail: `unexpected placeholder {${name}}` });
        }
    }
    for (const id of Object.keys(catalog)) {
        if (!sourceIds.has(id)) stale.push(id);
    }

    if (missing.length > 0) {
        failed = true;
        console.error(`${locale}: ${missing.length} untranslated message(s)`);
        for (const id of missing.slice(0, 20)) console.error(`  - ${JSON.stringify((source[id]?.message ?? id).slice(0, 120))}`);
        if (missing.length > 20) console.error(`  ... and ${missing.length - 20} more`);
    }
    if (stale.length > 0) {
        console.warn(`${locale}: ${stale.length} obsolete message(s) (run yarn i18n:extract)`);
    }
    if (broken.length > 0) {
        failed = true;
        console.error(`${locale}: ${broken.length} message(s) with broken placeholders`);
        for (const { message, detail } of broken.slice(0, 20)) {
            console.error(`  - ${detail}: ${JSON.stringify(message.slice(0, 100))}`);
        }
    }
    if (missing.length === 0 && broken.length === 0) {
        console.log(`${locale}: ${sourceIds.size} messages translated`);
    }
}

if (failed) process.exit(1);
console.log(`All ${locales.length - 1} translations complete.`);
