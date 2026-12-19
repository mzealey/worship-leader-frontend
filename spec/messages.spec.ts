import { describe, expect, it } from 'vitest';
import { solfege_label, song_info_label } from '../src/i18n/messages';

describe('data-driven label mappings', () => {
    it('maps known song info types and leaves unknown values untouched', () => {
        expect(song_info_label('tempo')).toBe('Tempo');
        expect(song_info_label('timesignature')).toBe('Time Signature');
        expect(song_info_label('words')).toBe('Words');
        expect(song_info_label('music')).toBe('Music');
        expect(song_info_label('wordsandmusic')).toBe('Words and Music');
        expect(song_info_label('translator')).toBe('Translator');
        expect(song_info_label('arrangedby')).toBe('Arranged By');
        expect(song_info_label('copyright')).toBe('Copyright');
        expect(song_info_label('sref')).toBe('Scripture Reference');
        expect(song_info_label('custom')).toBe('custom');
    });

    it('maps solfege letters and leaves unknown values untouched', () => {
        expect(solfege_label('A')).toBe('La');
        expect(solfege_label('B')).toBe('Ti');
        expect(solfege_label('C')).toBe('Do');
        expect(solfege_label('D')).toBe('Re');
        expect(solfege_label('E')).toBe('Mi');
        expect(solfege_label('F')).toBe('Fa');
        expect(solfege_label('G')).toBe('So');
        expect(solfege_label('H')).toBe('H');
    });
});
