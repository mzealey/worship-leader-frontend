import { describe, expect, it } from 'vitest';
import { parse_scripture_references, scripture_reference_url } from '../src/scripture-util';

describe('scripture util', () => {
    it('parses single, ranged and multiple references', () => {
        expect(parse_scripture_references('John 3:16')).toEqual(['John 3:16']);
        expect(parse_scripture_references('Psalm 23:1-6; John 3:16\nRomans 5:8')).toEqual(['Psalm 23:1-6', 'John 3:16', 'Romans 5:8']);
        expect(parse_scripture_references('John 3:16, Romans 5:8')).toEqual(['John 3:16', 'Romans 5:8']);
        expect(parse_scripture_references('John 3:16, 18')).toEqual(['John 3:16, 18']);
        expect(parse_scripture_references('')).toEqual([]);
        expect(parse_scripture_references('  ;  ')).toEqual([]);
        expect(parse_scripture_references('See notes')).toEqual([]);
        expect(parse_scripture_references('1 Corinthians 13:4-7')).toEqual(['1 Corinthians 13:4-7']);
    });

    it('builds BibleGateway urls with the selected version', () => {
        expect(scripture_reference_url('John 3:16', 'NIV')).toBe('https://www.biblegateway.com/passage/?search=John%203%3A16&version=NIV');
        expect(scripture_reference_url('Psalm 23:1-6')).toContain('version=ESV');
        expect(scripture_reference_url('John 3:16', '   ')).toContain('version=ESV');
    });
});
