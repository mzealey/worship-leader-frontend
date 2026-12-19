#!/usr/bin/env node
/**
 * Translation gate.
 *
 * 1. Every locale declared in src/i18n/locales.ts must have a catalog, and
 *    every catalog must be declared there.
 * 2. Every message in the English source catalog must have a non-empty
 *    translation in every other locale, with matching ICU placeholders.
 * 3. Source files must use the Lingui `t` macro, not the legacy
 *    `t('key')` / `get_translation()` / `useTranslation()` APIs.
 *
 * Run with `--create` to run `lingui extract --clean` first.
 */
import { formatter } from '@lingui/format-po';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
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

function sourceFiles(directory) {
    const found = [];
    for (const entry of readdirSync(directory)) {
        const path = join(directory, entry);
        const stat = statSync(path);
        if (stat.isDirectory()) {
            if (entry === 'node_modules' || entry === 'locales') continue;
            found.push(...sourceFiles(path));
        } else if (/\.(tsx|ts|jsx|js|mjs)$/.test(entry) && !/\.(test|spec)\./.test(entry)) {
            found.push(path);
        }
    }
    return found;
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

// Reject the legacy dictionary API: Lingui cannot extract strings that are
// not written inline.
const legacyT = /(?<![\w.])t\(\s*['"`][^'"`]+['"`]\s*\)/;
const legacyHook = /useTranslation\s*\(/;
const legacyLookup = /get_translation\s*\(/;
for (const file of sourceFiles(join(ROOT, 'src'))) {
    const content = readFileSync(file, 'utf8');
    if (legacyHook.test(content) || legacyT.test(content) || legacyLookup.test(content)) {
        failed = true;
        console.error(`${file}: uses the legacy t('key')/get_translation/useTranslation API; write t\`English text\` inline instead`);
    }
}

if (failed) process.exit(1);
console.log(`All ${locales.length - 1} translations complete.`);
