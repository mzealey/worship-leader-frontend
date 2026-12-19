#!/usr/bin/env node
/**
 * Lighthouse performance gate. Fails if the mobile performance score or a
 * core metric regresses past the configured thresholds.
 */
import { readFileSync } from 'node:fs';

const report_path = process.argv[2] ?? 'lighthouse-report.json';
const report = JSON.parse(readFileSync(report_path, 'utf8'));

const thresholds = {
    minScore: Number(process.env.LIGHTHOUSE_MIN_SCORE ?? 0.75),
    maxFcp: Number(process.env.LIGHTHOUSE_MAX_FCP ?? 3000),
    maxLcp: Number(process.env.LIGHTHOUSE_MAX_LCP ?? 4500),
    maxTbt: Number(process.env.LIGHTHOUSE_MAX_TBT ?? 500),
    maxCls: Number(process.env.LIGHTHOUSE_MAX_CLS ?? 0.1),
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
console.log(`Lighthouse report: ${report_path}`);
for (const [label, value, limit, passed, format] of checks) {
    if (!passed) failed = true;
    const actual = value === undefined || value === null || Number.isNaN(value) ? 'missing' : format(value);
    console.log(`${passed ? 'PASS' : 'FAIL'}  ${label}: ${actual} (target ${limit})`);
}

if (failed) process.exit(1);
