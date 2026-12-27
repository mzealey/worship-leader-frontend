import { describe, expect, it } from 'vitest';
import { BIBLE_VERSIONS, grouped_bible_versions } from '../src/bible-versions';

describe('bible-versions', () => {
    it('assigns a language to every version and groups all versions exactly once', () => {
        expect(BIBLE_VERSIONS.length).toBe(223);
        expect(BIBLE_VERSIONS.every((version) => version.language.trim().length > 0)).toBe(true);

        const all_groups = grouped_bible_versions();
        expect(all_groups.reduce((count, group) => count + group.versions.length, 0)).toBe(BIBLE_VERSIONS.length);
        expect(new Set(all_groups.map((group) => group.language)).size).toBe(all_groups.length);
        const languages = all_groups.map((group) => group.language);
        expect(languages).toEqual([...languages].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' })));
        expect(languages[0]).toBe('Albanian');
        expect(all_groups.find((group) => group.language === 'English')?.versions.length).toBe(60);
        expect(all_groups.find((group) => group.language === 'Spanish')?.versions.some((version) => version.code === 'NVI')).toBe(true);
    });

    it('filters versions and groups by search across code, name and language', () => {
        expect(grouped_bible_versions('ESVUK')).toEqual([{ language: 'English', versions: [expect.objectContaining({ code: 'ESVUK' })] }]);
        expect(grouped_bible_versions('korean').map((group) => group.language)).toEqual(['Korean']);
        const spanish = grouped_bible_versions('Reina-Valera');
        expect(spanish).toHaveLength(1);
        expect(spanish[0].language).toBe('Spanish');
        expect(spanish[0].versions.map((version) => version.code)).toContain('RVR1960');
        expect(grouped_bible_versions('zzzz-no-version')).toEqual([]);
    });
});
