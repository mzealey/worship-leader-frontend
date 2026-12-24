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

    it('turns the splash circles into bass speaker sound-wave ripples from the logo', () => {
        expect(html).toContain('--splash-ripple');
        expect(html).not.toContain('#load-splash-screen::after');
        expect(html).toContain('@keyframes splash-bass-ripple');
        expect(html).toMatch(
            /\.splash-mark::before,\s*#load-splash-screen \.splash-mark::after\s*\{[^}]*background:\s*repeating-radial-gradient[^}]*animation:\s*splash-bass-ripple/,
        );
        expect(html).toMatch(/#load-splash-screen \.splash-mark::after\s*\{[^}]*animation-delay:\s*-2\.2s[^}]*repeating-radial-gradient/);
        expect(html).not.toContain('splash-ring-bright');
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

    describe('theme matching', () => {
        const theme_script = html.match(/<script>\s*(\(function \(\) \{[\s\S]*?data-splash-theme[\s\S]*?\}\)\(\);)\s*<\/script>/)?.[1] ?? '';

        function run_theme_script(options: { storage?: Record<string, string>; cookie?: string } = {}) {
            const attributes: Record<string, string> = {};
            const storage = options.storage ?? {};
            const window = {
                localStorage: {
                    getItem: (key: string) => (key in storage ? storage[key] : null),
                },
            };
            const document = {
                documentElement: {
                    setAttribute: (name: string, value: string) => {
                        attributes[name] = value;
                    },
                },
                cookie: options.cookie ?? '',
            };
            new Function('window', 'document', theme_script)(window, document);
            return attributes['data-splash-theme'];
        }

        it('applies the persisted app theme to the splash before the app loads', () => {
            expect(theme_script).toBeTruthy();

            for (const theme of ['light', 'paper', 'legacy', 'dark', 'dusk']) {
                const storage = { 'settings-storage': JSON.stringify({ state: { settings: { theme } }, version: 7 }) };
                expect(run_theme_script({ storage })).toBe(theme);
            }

            expect(run_theme_script()).toBe('auto');
            expect(run_theme_script({ storage: { 'settings-storage': JSON.stringify({ state: { settings: { theme: '' } } }) } })).toBe('auto');
            expect(run_theme_script({ storage: { 'settings-storage': JSON.stringify({ state: { settings: { theme: 'unknown' } } }) } })).toBe('auto');
            expect(run_theme_script({ storage: { 'setting-theme': 'dusk' } })).toBe('dusk');
            const cookie = `settings-storage=${encodeURIComponent(JSON.stringify({ state: { settings: { theme: 'paper' } } }))}`;
            expect(run_theme_script({ cookie })).toBe('paper');
        });

        it('styles the splash screen with each named app palette', () => {
            expect(html).toMatch(/html\[data-splash-theme='paper'\] #load-splash-screen\s*\{[^}]*--splash-bg:\s*#f3eee3/);
            expect(html).toMatch(/html\[data-splash-theme='legacy'\] #load-splash-screen\s*\{[^}]*--splash-bg:\s*#f9f9f9/);
            expect(html).toMatch(/html\[data-splash-theme='dark'\] #load-splash-screen[\s\S]*?--splash-bg:\s*#0b0f17/);
            expect(html).toMatch(/html\[data-splash-theme='dusk'\] #load-splash-screen\s*\{[^}]*--splash-bg:\s*#120e18/);
            expect(html).toMatch(
                /prefers-color-scheme: dark[\s\S]*html:not\(\[data-splash-theme\]\) #load-splash-screen,\s*html\[data-splash-theme='auto'\] #load-splash-screen/,
            );
        });
    });
});
