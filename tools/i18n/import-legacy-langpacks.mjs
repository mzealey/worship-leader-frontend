#!/usr/bin/env node
/**
 * One-off migration helper: copy translations from the legacy
 * `langpack/*.json` files into the new Lingui PO catalogs.
 *
 * Existing entries in the PO files are replaced only when a legacy
 * translation exists for the corresponding English message. Missing
 * translations are left empty for the translation workflow.
 *
 * Usage: node tools/i18n/import-legacy-langpacks.mjs [locale ...]
 */
import { formatter } from '@lingui/format-po';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const CATALOG_DIR = join(ROOT, 'src/locales');
const SOURCE_LOCALE = 'en';
const po = formatter({ lineNumbers: false });

function flatten(value, prefix = '') {
    const out = {};
    for (const [key, child] of Object.entries(value)) {
        const full = prefix ? `${prefix}.${key}` : key;
        if (child && typeof child === 'object' && !Array.isArray(child)) {
            Object.assign(out, flatten(child, full));
        } else if (typeof child === 'string') {
            out[full] = child;
        }
    }
    return out;
}

const en = flatten(JSON.parse(readFileSync(join(ROOT, 'langpack/en.json'), 'utf8')));
const byEnglish = new Map();
for (const [key, value] of Object.entries(en)) {
    if (!value) continue;
    if (!byEnglish.has(value)) byEnglish.set(value, []);
    byEnglish.get(value).push(key);
}

// For English duplicates pick the key that matches the app usage best.
const preferredKey = {
    'Sheet Music': 'sheet_music',
    Key: 'songkey',
    'All Languages': 'filter_lang_all',
    None: 'none',
    Title: 'sort_title',
    Opensong: 'edit_opensong',
    'Choose Song Languages': 'db_langs_title',
    Language: 'language',
};

function oldKeysForMessage(message) {
    const preferred = preferredKey[message];
    const keys = byEnglish.get(message) ?? [];
    return preferred ? [preferred, ...keys.filter((key) => key !== preferred)] : keys;
}

function adaptTranslation(message, translation) {
    if (message === 'Displaying results {first} to {last} of {total}') {
        return translation.replaceAll('{0}', '{first}').replaceAll('{1}', '{last}').replaceAll('{2}', '{total}');
    }
    if (message === 'Show all {count} translations') {
        return translation.replaceAll('{0}', '{count}');
    }
    return translation;
}

function loadLegacy(locale) {
    const candidates = [join(ROOT, 'langpack', `${locale}.json`), join(ROOT, 'public/all/langpack', `${locale}.json`)];
    for (const file of candidates) {
        if (existsSync(file)) return flatten(JSON.parse(readFileSync(file, 'utf8')));
    }
    return {};
}

const sourceFile = join(CATALOG_DIR, SOURCE_LOCALE, 'messages.po');
const sourceCatalog = await po.parse(readFileSync(sourceFile, 'utf8'), {
    locale: SOURCE_LOCALE,
    sourceLocale: SOURCE_LOCALE,
    filename: sourceFile,
});

const onlyLocales = process.argv.slice(2);
const locales = readdirSync(CATALOG_DIR).filter(
    (name) => existsSync(join(CATALOG_DIR, name, 'messages.po')) && (onlyLocales.length === 0 || onlyLocales.includes(name)),
);
let totalFilled = 0;
let totalMissing = 0;

for (const locale of locales) {
    if (locale === SOURCE_LOCALE) continue;
    const file = join(CATALOG_DIR, locale, 'messages.po');
    const existing = readFileSync(file, 'utf8');
    const catalog = await po.parse(existing, { locale, sourceLocale: SOURCE_LOCALE, filename: file });
    const legacy = loadLegacy(locale);
    let filled = 0;
    let missing = 0;

    for (const [id, entry] of Object.entries(catalog)) {
        if (!entry.message) continue;
        const translated = oldKeysForMessage(entry.message)
            .map((key) => legacy[key])
            .find((value) => typeof value === 'string' && value.trim());
        if (typeof translated === 'string') {
            entry.translation = adaptTranslation(entry.message, translated);
            filled++;
        } else {
            entry.translation = '';
            missing++;
        }
    }

    writeFileSync(file, po.serialize(catalog, { locale, sourceLocale: SOURCE_LOCALE, filename: file, existing }));
    totalFilled += filled;
    totalMissing += missing;
    console.log(`${locale}: ${filled} copied, ${missing} missing`);
}

console.log(`Done: ${totalFilled} copied, ${totalMissing} missing`);
