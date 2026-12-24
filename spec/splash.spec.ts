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
});
