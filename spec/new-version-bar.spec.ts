// @vitest-environment jsdom
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('new version bar', () => {
    it('replaces the bottom help bars with a highlighted link to /new', () => {
        const html = readFileSync('index.html', 'utf-8');
        expect(html).not.toContain('class="helptext"');
        expect(html).toContain('class="new-version-bar"');
        expect(html).toContain('href="/new" data-ajax="false" data-role="none"');
        expect(html).toContain('data-localize="new_version_available"');
    });

    it('translates the bar label in every UI language', () => {
        const dir = 'langpack';
        const locales = readdirSync(dir).filter((file) => file.endsWith('.json') && file !== 'index.json');
        expect(locales.length).toBeGreaterThan(20);
        for (const file of locales) {
            const data = JSON.parse(readFileSync(join(dir, file), 'utf-8'));
            const translation = data.new_version_available;
            expect(translation, file).toBeTruthy();
            if (file !== 'en.json') expect(translation, file).not.toBe('New Worship Leader version available →');
        }
        const en = JSON.parse(readFileSync(join(dir, 'en.json'), 'utf-8'));
        expect(en.new_version_available).toBe('New Worship Leader version available →');
    });
});
