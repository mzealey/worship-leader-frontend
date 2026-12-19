#!/usr/bin/env node
/**
 * Apply translations produced by a translator agent.
 *
 * Usage:
 *   node tools/i18n/i18n-apply.mjs de /tmp/translations-de.json
 *
 * The JSON file is an array of { "index": <from i18n-batch>, "translation":
 * "<translated text>" } or an object keyed by index. Only the entries in the
 * file are changed; everything else is preserved.
 *
 * Safety checks (the whole file is rejected, nothing is written):
 *  - index out of range or entry missing
 *  - any ICU placeholder lost compared with the English message
 *  - empty translation
 */
import { formatter } from '@lingui/format-po';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [locale, jsonPath] = process.argv.slice(2);
if (!locale || !jsonPath) {
    console.error('Usage: node tools/i18n/i18n-apply.mjs <locale> <translations.json>');
    process.exit(1);
}

const file = join('src/locales', locale, 'messages.po');
const content = readFileSync(file, 'utf8');
const po = formatter({ lineNumbers: false });
const catalog = await po.parse(content, { locale, sourceLocale: 'en', filename: file });
const entries = Object.values(catalog).filter((entry) => !entry.obsolete);

const input = JSON.parse(readFileSync(jsonPath, 'utf8'));
const updates = Array.isArray(input) ? input : Object.entries(input).map(([index, translation]) => ({ index: Number(index), translation }));

const errors = [];
const applied = [];

function structure(message) {
    return {
        placeholders: [...String(message).matchAll(/\{\s*([a-zA-Z0-9_][a-zA-Z0-9_]*)\s*(?=[},])/g)].map((m) => m[1]).sort(),
        icu: /\{\s*[a-zA-Z_][a-zA-Z0-9_]*\s*,\s*(plural|select|selectordinal)\s*,/.test(String(message)),
    };
}

for (const update of updates) {
    const index = Number(update.index);
    const translation = typeof update.translation === 'string' ? update.translation.trim() : '';

    if (!Number.isInteger(index) || index < 0 || index >= entries.length) {
        errors.push(`index ${update.index}: out of range (catalog has ${entries.length} entries)`);
        continue;
    }
    if (!translation) {
        errors.push(`index ${index}: empty translation`);
        continue;
    }

    const entry = entries[index];
    const source = structure(entry.message);
    const target = structure(translation);
    if (source.placeholders.join(',') !== target.placeholders.join(',')) {
        errors.push(
            `index ${index}: placeholders ${JSON.stringify(source.placeholders)} -> ${JSON.stringify(target.placeholders)} (${JSON.stringify(entry.message.slice(0, 80))})`,
        );
        continue;
    }
    if (source.icu !== target.icu) {
        errors.push(`index ${index}: plural/select structure changed (${JSON.stringify(entry.message.slice(0, 80))})`);
        continue;
    }

    entry.translation = translation;
    applied.push(index);
}

if (errors.length > 0) {
    console.error(`Rejected ${errors.length} entr${errors.length === 1 ? 'y' : 'ies'}, nothing written:`);
    for (const error of errors.slice(0, 40)) console.error(`  - ${error}`);
    process.exit(1);
}

const output = po.serialize(catalog, { locale, sourceLocale: 'en', filename: file, existing: content });
writeFileSync(file, output);
console.log(`Applied ${applied.length} translation(s) to ${file}`);
