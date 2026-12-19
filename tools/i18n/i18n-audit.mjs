#!/usr/bin/env node
/**
 * Heuristic translation audit. Complements check-i18n.mjs (which enforces
 * completeness and placeholder parity) and gives the review agent a short list
 * of entries that deserve a human look.
 *
 * Usage: node tools/i18n/i18n-audit.mjs <locale> [--limit N]
 */
import { formatter } from '@lingui/format-po';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const [locale, ...args] = process.argv.slice(2);
if (!locale) {
    console.error('Usage: node tools/i18n/i18n-audit.mjs <locale> [--limit N]');
    process.exit(1);
}

const limit = args.includes('--limit') ? Number(args[args.indexOf('--limit') + 1]) : 40;
const sourceFile = join('src/locales', 'en', 'messages.po');
const file = join('src/locales', locale, 'messages.po');
const po = formatter({ lineNumbers: false });

const source = await po.parse(readFileSync(sourceFile, 'utf8'), { locale: 'en', sourceLocale: 'en', filename: sourceFile });
const catalog = await po.parse(readFileSync(file, 'utf8'), { locale, sourceLocale: 'en', filename: file });

const englishWords =
    /\b(the|and|your|with|from|this|that|please|click|select|choose|error|song|songs|settings|share|continue|cancel|download|language|languages|search|title|delete|rename|print)\b/i;
const allowedSame =
    /^(Worship Leader|WhatsApp|Facebook|VK|SMS|Email|OK|English|A4|A5|ID|MP3|Youtube|El Vanto|Elvanto|Opensong|OpenSong|Hamburger|online|offline|online:|offline:)$/i;

const findings = [];
for (const [id, sourceEntry] of Object.entries(source)) {
    const entry = catalog[id];
    if (!entry) continue;
    const message = sourceEntry.message ?? '';
    const translation = entry.translation ?? '';
    if (!translation.trim()) continue;

    const reasons = [];
    if (translation === message && message.length > 1 && locale !== 'en' && !allowedSame.test(message)) {
        reasons.push('identical to English');
    }
    if (locale !== 'en' && englishWords.test(translation) && translation !== message) {
        reasons.push('contains common English words');
    }
    if (reasons.length > 0) findings.push({ id, message, translation, reasons });
}

console.log(`${locale}: ${findings.length} finding(s)`);
for (const finding of findings.slice(0, limit)) {
    console.log(`\n- ${finding.reasons.join('; ')}`);
    console.log(`  en: ${JSON.stringify(finding.message.slice(0, 240))}`);
    console.log(`  ${locale}: ${JSON.stringify(finding.translation.slice(0, 240))}`);
}
if (findings.length > limit) console.log(`\n... and ${findings.length - limit} more`);
