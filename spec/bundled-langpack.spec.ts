import { describe, expect, it } from 'vitest';
import { bundled_langpack, load_bundled_langpack } from '../src/bundled-langpack';

describe('bundled minimal langpack dictionaries', () => {
    it('ships language names, tag groups and tags for each UI locale', async () => {
        const dict = await load_bundled_langpack('tr');
        expect(dict.language_names.en).toBe('İngilizce');
        expect(dict.language_names.mg).toBeTruthy();
        expect(dict.tag_groups.theme).toBe('Tema');
        expect(dict.tags.worship).toBe('İbadet');
        expect(Object.keys(dict)).toEqual(['language_names', 'tag_groups', 'tags']);
    });

    it('loads non-UI song languages in the embedded fallback', () => {
        expect(bundled_langpack('en').language_names.mg).toBe('Malagasy');
        expect(bundled_langpack('en').language_names.sl).toBe('Slovenian');
    });

    it('falls back to English for an unknown or unavailable locale', async () => {
        const dict = await load_bundled_langpack('zz');
        expect(dict).toBe(bundled_langpack('en'));
    });
});
