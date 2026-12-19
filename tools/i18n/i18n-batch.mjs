#!/usr/bin/env node
/**
 * Print a slice of a locale catalog as JSON for a translation subagent.
 *
 * Usage:
 *   node tools/i18n/i18n-batch.mjs de                     # all untranslated entries
 *   node tools/i18n/i18n-batch.mjs de --from 0 --count 80 # first 80 untranslated
 *   node tools/i18n/i18n-batch.mjs de --all
 */
import { formatter } from '@lingui/format-po';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const [locale, ...args] = process.argv.slice(2);
if (!locale) {
    console.error('Usage: node tools/i18n/i18n-batch.mjs <locale> [--all] [--from N] [--count M]');
    process.exit(1);
}

const file = join('src/locales', locale, 'messages.po');
const content = readFileSync(file, 'utf8');
const po = formatter({ lineNumbers: false });
const catalog = await po.parse(content, { locale, sourceLocale: 'en', filename: file });

const entries = Object.values(catalog).filter((entry) => !entry.obsolete);
const all = args.includes('--all');
const fromIndex = Number(args[args.indexOf('--from') + 1]) || 0;
const limitArg = args.includes('--count') ? Number(args[args.indexOf('--count') + 1]) : Infinity;

const output = [];
for (let index = 0; index < entries.length; index++) {
    const entry = entries[index];
    if (!all && entry.translation?.trim()) continue;
    output.push({
        index,
        message: entry.message,
        context: entry.context ?? null,
        translation: entry.translation ?? '',
        origin: entry.origin?.map(([filename, line]) => (line ? `${filename}:${line}` : filename)) ?? [],
    });
}

output.sort((a, b) => String(a.origin[0] ?? '').localeCompare(String(b.origin[0] ?? '')) || a.index - b.index);

const selected = output.slice(fromIndex, Number.isFinite(limitArg) ? fromIndex + limitArg : undefined);

console.error(`${selected.length} entr${selected.length === 1 ? 'y' : 'ies'} (${output.length} pending, ${entries.length} total) from ${file}`);
process.stdout.write(`${JSON.stringify(selected, null, 2)}\n`);
