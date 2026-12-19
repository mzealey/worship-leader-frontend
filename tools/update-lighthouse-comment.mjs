#!/usr/bin/env node
/**
 * Update a PR comment with the latest Lighthouse score overview. The comment
 * keeps a small history table so score changes are visible over time.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const report_path = process.argv[2] ?? 'lighthouse-report.json';
const pr_number = process.argv[3];
const dry_run = process.argv.includes('--dry-run');
const marker = '<!-- lighthouse-scores -->';
const history_pattern = /<!-- lighthouse-history:(\[[\s\S]*?\]) -->/;

const report = JSON.parse(readFileSync(report_path, 'utf8'));

const repo = process.env.GITHUB_REPOSITORY ?? '';
const server = process.env.GITHUB_SERVER_URL ?? 'https://github.com';
const full_sha = process.env.GITHUB_SHA ?? '';
const short_sha = full_sha.slice(0, 7) || 'unknown';
const run_url = process.env.GITHUB_RUN_ID && repo ? `${server}/${repo}/actions/runs/${process.env.GITHUB_RUN_ID}` : '';
const fetch_time = report.fetchTime ? new Date(report.fetchTime) : new Date();
const date = Number.isNaN(fetch_time.getTime()) ? new Date().toISOString().slice(0, 16).replace('T', ' ') : fetch_time.toISOString().slice(0, 16).replace('T', ' ');

function category_score(key) {
    const score = report.categories?.[key]?.score;
    return typeof score === 'number' ? Math.round(score * 100) : null;
}

function metric(key) {
    const value = report.audits?.[key]?.numericValue;
    return typeof value === 'number' ? value : null;
}

const entry = {
    date,
    sha: short_sha,
    run_url,
    perf: category_score('performance'),
    a11y: category_score('accessibility'),
    bp: category_score('best-practices'),
    seo: category_score('seo'),
    fcp: metric('first-contentful-paint'),
    lcp: metric('largest-contentful-paint'),
    tbt: metric('total-blocking-time'),
    cls: metric('cumulative-layout-shift'),
};

function gh(args, input) {
    return execFileSync('gh', args, { encoding: 'utf8', input, maxBuffer: 20 * 1024 * 1024 }).trim();
}

function find_existing_comment() {
    if (!pr_number || dry_run) return undefined;
    const output = gh(['api', '--paginate', '--slurp', `repos/${repo}/issues/${pr_number}/comments`]);
    const pages = JSON.parse(output || '[]');
    return pages.flat().find((comment) => typeof comment.body === 'string' && comment.body.includes(marker));
}

function parse_history(comment) {
    if (!comment || typeof comment.body !== 'string') return [];
    const match = history_match(comment.body);
    if (!match) return [];
    try {
        const history = JSON.parse(match[1]);
        return Array.isArray(history) ? history : [];
    } catch {
        return [];
    }
}

function history_match(body) {
    // The history JSON is hidden in an HTML comment at the end of the body.
    return history_pattern.exec(body);
}

function format_score(value) {
    return value === null || value === undefined ? 'n/a' : String(value);
}

function format_s(value) {
    return typeof value === 'number' ? `${(value / 1000).toFixed(2)} s` : 'n/a';
}

function format_ms(value) {
    return typeof value === 'number' ? `${Math.round(value)} ms` : 'n/a';
}

function format_cls(value) {
    return typeof value === 'number' ? value.toFixed(3) : 'n/a';
}

function render(history) {
    const rows = history.map((row) => {
        const date_cell = row.run_url ? `[${row.date}](${row.run_url})` : row.date;
        const commit_cell = repo && row.sha ? `[\`${row.sha}\`](${server}/${repo}/commit/${row.sha})` : row.sha;
        return `| ${date_cell} | ${commit_cell} | ${format_score(row.perf)} | ${format_score(row.a11y)} | ${format_score(row.bp)} | ${format_score(row.seo)} | ${format_s(row.fcp)} | ${format_s(row.lcp)} | ${format_ms(row.tbt)} | ${format_cls(row.cls)} |`;
    });
    const hidden_history = JSON.stringify(history).replace(/--/g, '\\u002d\\u002d');
    return [
        marker,
        '## Lighthouse scores',
        '',
        'Mobile preset (CI gate profile). Latest run per commit:',
        '',
        '| When (UTC) | Commit | Perf | A11y | Best Practices | SEO | FCP | LCP | TBT | CLS |',
        '| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
        ...rows,
        '',
        `<!-- lighthouse-history:${hidden_history} -->`,
    ].join('\n');
}

const existing = find_existing_comment();
const history = parse_history(existing).filter((row) => row && row.sha !== entry.sha);
history.push(entry);
const body = render(history.slice(-50));

if (dry_run) {
    console.log(body);
    process.exit(0);
}

if (!pr_number || !repo) {
    console.error('Usage: update-lighthouse-comment.mjs <report.json> <pr-number> (requires GITHUB_REPOSITORY)');
    process.exit(1);
}

if (existing) {
    gh(['api', '--method', 'PATCH', `repos/${repo}/issues/comments/${existing.id}`, '--input', '-'], JSON.stringify({ body }));
    console.log(`Updated Lighthouse comment ${existing.id} on PR #${pr_number}`);
} else {
    gh(['api', '--method', 'POST', `repos/${repo}/issues/${pr_number}/comments`, '--input', '-'], JSON.stringify({ body }));
    console.log(`Created Lighthouse comment on PR #${pr_number}`);
}
