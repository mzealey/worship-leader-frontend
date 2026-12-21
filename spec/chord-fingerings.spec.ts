// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

describe('chord-fingerings', () => {
    let mod: typeof import('../src/chord-fingerings');
    let fetchJson: ReturnType<typeof vi.fn>;

    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        fetchJson = vi.fn(async () => ({ c: ['0 3 2 0 1 0'] }));
        vi.doMock('../src/util', () => ({ fetch_json: fetchJson }));
        mod = await import('../src/chord-fingerings');
    });

    describe('normalize_chord_name', () => {
        it('normalizes notation, flats, minor suffixes and punctuation', () => {
            expect(mod.normalize_chord_name('C#m7')).toBe('c#m7');
            expect(mod.normalize_chord_name('Bb')).toBe('bb');
            expect(mod.normalize_chord_name('B&m7')).toBe('bbm7');
            expect(mod.normalize_chord_name('H')).toBe('b');
            expect(mod.normalize_chord_name('Amin')).toBe('am');
            expect(mod.normalize_chord_name('Ami')).toBe('am');
            expect(mod.normalize_chord_name(' ( C / E ) ')).toBe('c/e');
            expect(mod.normalize_chord_name('D\u266Dm')).toBe('dbm');
            expect(mod.normalize_chord_name('F\u266F')).toBe('f#');
        });
    });

    describe('load_chord_data', () => {
        it('loads and caches chords.json', async () => {
            const first = await mod.load_chord_data();
            const second = await mod.load_chord_data();

            expect(first).toEqual({ c: ['0 3 2 0 1 0'] });
            expect(second).toBe(first);
            expect(fetchJson).toHaveBeenCalledTimes(1);
            expect(fetchJson).toHaveBeenCalledWith('chords.json');
        });
    });
});
