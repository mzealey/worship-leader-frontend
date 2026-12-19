#!/usr/bin/env node
/**
 * Lighthouse performance gate. Fails if the mobile performance score or a
 * core metric regresses past the configured thresholds.
 *
 * Local runs use the stricter `local` profile. CI uses `--ci`, which allows
 * slightly lower scores because shared CI runners are slower/more variable.
 */
import { readFileSync } from 'node:fs';

const PROFILES = {
    local: {
        minScore: 0.75,
        maxFcp: 3000,
        maxLcp: 4500,
        maxTbt: 500,
        maxCls: 0.1,
    },
    ci: {
        minScore: 0.65,
        maxFcp: 3500,
        maxLcp: 5000,
        maxTbt: 800,
        maxCls: 0.1,
    },
};

const args = process.argv.slice(2);
const report_path = args.find((arg) => !arg.startsWith('--')) ?? 'lighthouse-report.json';
const profile = args.includes('--ci') || process.env.LIGHTHOUSE_PROFILE === 'ci' ? 'ci' : 'local';
const defaults = PROFILES[profile];
const report = JSON.parse(readFileSync(report_path, 'utf8'));

const thresholds = {
    minScore: Number(process.env.LIGHTHOUSE_MIN_SCORE ?? defaults.minScore),
    maxFcp: Number(process.env.LIGHTHOUSE_MAX_FCP ?? defaults.maxFcp),
    maxLcp: Number(process.env.LIGHTHOUSE_MAX_LCP ?? defaults.maxLcp),
    maxTbt: Number(process.env.LIGHTHOUSE_MAX_TBT ?? defaults.maxTbt),
    maxCls: Number(process.env.LIGHTHOUSE_MAX_CLS ?? defaults.maxCls),
};

const score = report.categories?.performance?.score;
const metric = (audit) => report.audits?.[audit]?.numericValue;
const checks = [
    ['performance score', score, `>= ${thresholds.minScore}`, score !== undefined && score >= thresholds.minScore, (v) => `${Math.round(v * 100)}`],
    ['first contentful paint', metric('first-contentful-paint'), `<= ${thresholds.maxFcp} ms`, metric('first-contentful-paint') <= thresholds.maxFcp, (v) => `${Math.round(v)} ms`],
    ['largest contentful paint', metric('largest-contentful-paint'), `<= ${thresholds.maxLcp} ms`, metric('largest-contentful-paint') <= thresholds.maxLcp, (v) => `${Math.round(v)} ms`],
    ['total blocking time', metric('total-blocking-time'), `<= ${thresholds.maxTbt} ms`, metric('total-blocking-time') <= thresholds.maxTbt, (v) => `${Math.round(v)} ms`],
    ['cumulative layout shift', metric('cumulative-layout-shift'), `<= ${thresholds.maxCls}`, metric('cumulative-layout-shift') <= thresholds.maxCls, (v) => v.toFixed(3)],
];

let failed = false;
console.log(`Lighthouse performance gate (${profile} profile)`);
console.log(`Lighthouse report: ${report_path}`);
for (const [label, value, limit, passed, format] of checks) {
    if (!passed) failed = true;
    const actual = value === undefined || value === null || Number.isNaN(value) ? 'missing' : format(value);
    console.log(`${passed ? 'PASS' : 'FAIL'}  ${label}: ${actual} (target ${limit})`);
}

if (failed) process.exit(1);
