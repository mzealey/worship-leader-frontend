import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('splash screen', () => {
    const html = readFileSync('index.html', 'utf-8');
    const splash = html.match(/<div id="load-splash-screen">[\s\S]*?<!-- play-1\.js/)?.[0] ?? '';

    it('shows only the logo on the splash screen', () => {
        expect(splash).toContain('<svg');
        expect(splash).not.toContain('splash-text');
        expect(splash).not.toContain('Worship Leader');
    });

    it('does not load the localized splash text script', () => {
        expect(html).not.toContain('splash.es5');
    });

    it('adds layered motion and a sound-wave accent while respecting reduced motion', () => {
        expect(splash).toContain('splash-aurora');
        expect(splash).not.toContain('splash-staff');
        expect(splash).toContain('splash-eq');
        expect(html).toContain('@keyframes splash-eq');
        expect(html).toContain('@keyframes splash-aurora');
        expect(html).toMatch(/prefers-reduced-motion: reduce[\s\S]*splash-eq span\s*\{\s*animation:\s*none;/);
    });

    it('bursts musical symbols outward from the logo and hides the loading percentage until a database reload reports progress', () => {
        expect(splash).toContain('splash-symbols');
        expect(splash).toContain('♪');
        expect(splash).toContain('♫');
        expect(splash).toContain('♭');
        expect(splash).toContain('♯');
        expect(html).toContain('@keyframes splash-symbol-burst');
        expect(html).toContain('--splash-symbol-angle');
        expect(splash).toContain('splash-progress-wrap');
        expect(splash).toContain('splash-progress');
        expect(splash).toContain('splash-percent');
        expect(splash).not.toContain('0%');
        expect(html).toMatch(/\.splash-progress-wrap\s*\{[^}]*visibility:\s*hidden/);
        expect(html).toMatch(/\.splash-progress-wrap\.active\s*\{[^}]*visibility:\s*visible/);
        expect(html).toMatch(/prefers-reduced-motion: reduce[\s\S]*splash-symbols span[\s\S]*animation:\s*none;/);
    });
});
