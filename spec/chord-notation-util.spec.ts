import { describe, expect, it } from 'vitest';
import { convert_chord_notation, normalize_songkey } from '../src/chord-notation-util';

describe('convert_chord_notation', () => {
    describe('Western notation', () => {
        it('leaves B and Bb chords and keys unchanged', () => {
            expect(convert_chord_notation('B', false)).toBe('B');
            expect(convert_chord_notation('Bb', false)).toBe('Bb');
            expect(convert_chord_notation('Bm', false)).toBe('Bm');
            expect(convert_chord_notation('Bbm', false)).toBe('Bbm');
            expect(convert_chord_notation('B7', false)).toBe('B7');
            expect(convert_chord_notation('Bb/D', false)).toBe('Bb/D');
        });

        it('converts German/Russian H notation to Western notation', () => {
            expect(convert_chord_notation('H', false)).toBe('B');
            expect(convert_chord_notation('Hm', false)).toBe('Bm');
            expect(convert_chord_notation('H7', false)).toBe('B7');
            expect(convert_chord_notation('H/D', false)).toBe('B/D');
            expect(convert_chord_notation('Hb', false)).toBe('Bb');
            expect(convert_chord_notation('Hbm', false)).toBe('Bbm');
            expect(convert_chord_notation('H♭', false)).toBe('B♭');
        });

        it('leaves other notes and modifiers unchanged', () => {
            expect(convert_chord_notation('C G Am F', false)).toBe('C G Am F');
            expect(convert_chord_notation('F#maj7 Ebm7', false)).toBe('F#maj7 Ebm7');
            expect(convert_chord_notation('', false)).toBe('');
        });
    });

    describe('German/Russian H notation', () => {
        it('converts B natural to H and Bb to B', () => {
            expect(convert_chord_notation('B', true)).toBe('H');
            expect(convert_chord_notation('Bm', true)).toBe('Hm');
            expect(convert_chord_notation('B7', true)).toBe('H7');
            expect(convert_chord_notation('B#', true)).toBe('H#');
            expect(convert_chord_notation('Bb', true)).toBe('B');
            expect(convert_chord_notation('B&', true)).toBe('B');
            expect(convert_chord_notation('B♭', true)).toBe('B');
            expect(convert_chord_notation('Bbm', true)).toBe('Bm');
            expect(convert_chord_notation('Bb7', true)).toBe('B7');
        });

        it('leaves H notation and other notes unchanged', () => {
            expect(convert_chord_notation('H', true)).toBe('H');
            expect(convert_chord_notation('Hm', true)).toBe('Hm');
            expect(convert_chord_notation('Hb', true)).toBe('B');
            expect(convert_chord_notation('Hbm', true)).toBe('Bm');
            expect(convert_chord_notation('C G Am F', true)).toBe('C G Am F');
            expect(convert_chord_notation('F#maj7 Ebm7', true)).toBe('F#maj7 Ebm7');
        });

        it('handles chords after slashes, parentheses and spaces', () => {
            expect(convert_chord_notation('Bb/D', true)).toBe('B/D');
            expect(convert_chord_notation('G/B/D', true)).toBe('G/H/D');
            expect(convert_chord_notation('(Bb)', true)).toBe('(B)');
            expect(convert_chord_notation('Bb H B', true)).toBe('B H H');
            expect(convert_chord_notation('Bb Bb', true)).toBe('B B');
        });

        it('does not convert lower-case modifiers or lyrics', () => {
            expect(convert_chord_notation('Cmaj7 Bbmaj7', true)).toBe('Cmaj7 Bmaj7');
            expect(convert_chord_notation('Hello Bb', true)).toBe('Hello B');
            expect(convert_chord_notation('', true)).toBe('');
        });
    });

    describe('normalize_songkey', () => {
        it('normalises Western and H notation keys for searching', () => {
            expect(normalize_songkey('H')).toBe('B');
            expect(normalize_songkey('h')).toBe('B');
            expect(normalize_songkey('Hm')).toBe('Bm');
            expect(normalize_songkey('hm')).toBe('Bm');
            expect(normalize_songkey('Hb')).toBe('Bb');
            expect(normalize_songkey('Bb')).toBe('Bb');
            expect(normalize_songkey('bb')).toBe('Bb');
            expect(normalize_songkey('C#m')).toBe('C#m');
            expect(normalize_songkey(' Bb ')).toBe('Bb');
            expect(normalize_songkey('')).toBe('');
        });
    });
});
