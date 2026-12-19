// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { add_chord_zwjs, convert_to_elvanto, convert_to_pre, format_html_chords, songxml_to_divs, split_songxml_chords } from '../src/songxml-util';

describe('songxml-util extended', () => {
    describe('convert_to_pre', () => {
        it('ignores top-level text nodes and skips empty chords', () => {
            expect(convert_to_pre('outside<verse><chord>   </chord>Hello</verse>')).toBe('Hello');
        });

        it('handles chords without spaces and extra fill logic', () => {
            expect(convert_to_pre('<verse><chord>C</chord>a<chord>D</chord>b</verse>')).toBe('C  D\na--b');
        });

        it('uses spaces for fill when lyrics end with punctuation', () => {
            expect(convert_to_pre('<verse>ab,<chord>C</chord><chord>D</chord>def</verse>')).toBe('   C D\nab,  def');
        });

        it('supports opensong output with chords only lines and repeats', () => {
            const result = convert_to_pre('<verse><repeat count="3">a<chord>Am</chord><br />b</repeat></verse>', true);
            expect(result).toContain('[V1]');
            expect(result).toContain('///');
        });

        it('handles without_chords and opensong flags', () => {
            expect(convert_to_pre('<verse>a<chord>&amp;</chord></verse>', false, true)).toBe('a');
            expect(convert_to_pre('<verse><br />line</verse>')).toBe('line');
        });

        it('handles chords at start and end of lines, indentation and blank lines', () => {
            const result = convert_to_pre('<verse><chord>G</chord>Line<br /><indent></indent>Next</verse>');
            expect(result).toContain('G');
            expect(result).toContain('    Next');
        });
    });

    describe('convert_to_elvanto', () => {
        it('handles indentation, br, empty chords and without_chords', () => {
            expect(convert_to_elvanto('<verse><indent></indent>A<br />B</verse>')).toBe('[verse 1]\n    A\nB');
            expect(convert_to_elvanto('<verse><chord> </chord>A</verse>')).toBe('[verse 1]\nA');
            expect(convert_to_elvanto('<verse><chord>Am</chord>A</verse>', true)).toBe('[verse 1]\nA');
        });

        it('ignores top-level text nodes', () => {
            expect(convert_to_elvanto('outside<verse>Hello</verse>')).toBe('[verse 1]\nHello');
        });
    });

    describe('split_songxml_chords and divs', () => {
        it('handles empty chord blocks and chordsonly removal', () => {
            expect(split_songxml_chords('<verse><chord>   </chord>Text</verse>')).toBe('<verse><chord></chord>Text</verse>');
            expect(songxml_to_divs('<verse><chordsonly>Am G</chordsonly>Text</verse>', true)).toBe('<div class="verse">Text</div>');
        });

        it('returns empty for tags-only content', () => {
            expect(songxml_to_divs('<verse><chord>Am</chord></verse>', true)).toBe('');
            expect(songxml_to_divs('<verse><repeat></repeat></verse>')).toBe('');
        });
    });

    describe('format_html_chords', () => {
        const setChords = (elem: HTMLElement, specs: Array<{ top: number; left: number; width?: number; height?: number; zeroWidth?: boolean }>) => {
            const chords = Array.from(elem.getElementsByClassName('chord')) as HTMLElement[];
            chords.forEach((chord, idx) => {
                const spec = specs[idx];
                Object.defineProperty(chord, 'offsetLeft', { configurable: true, value: spec.left });
                Object.defineProperty(chord, 'offsetTop', { configurable: true, value: spec.top });
                const width = spec.zeroWidth ? 0 : (spec.width ?? 20);
                const height = spec.height ?? spec.width ?? 20;
                Object.defineProperty(chord, 'scrollWidth', {
                    configurable: true,
                    get: () => (spec.zeroWidth && chord.style.width === 'auto' ? 15 : width),
                });
                Object.defineProperty(chord, 'scrollHeight', {
                    configurable: true,
                    get: () => (spec.zeroWidth && chord.style.height === 'auto' ? 15 : height),
                });
                void width;
            });
        };

        it('ignores null elements and elements without chords', () => {
            expect(() => format_html_chords(null)).not.toThrow();
            vi.useFakeTimers();
            const elem = document.createElement('div');
            elem.innerHTML = '<span class="lyrics">Hello</span>';
            format_html_chords(elem);
            vi.advanceTimersByTime(20);
            expect(elem.classList.contains('rendered')).toBe(false);
            vi.useRealTimers();
        });

        it('inserts gapfill spacers and lines for overlapping chords', () => {
            vi.useFakeTimers();
            const elem = document.createElement('div');
            elem.innerHTML = '<div>prefix<span class="chord">C</span></div><div>prefix<span class="chord">D</span><span class="lyrics">Words</span></div>';
            setChords(elem, [
                { top: 0, left: 5, width: 20 },
                { top: 0, left: 10, width: 20 },
            ]);

            format_html_chords(elem);
            vi.advanceTimersByTime(20);

            const gaps = elem.getElementsByClassName('gapfill');
            expect(gaps).toHaveLength(1);
            expect(gaps[0].className).toContain('line');
            expect(gaps[0].getAttribute('style')).toContain('width: 19px');
            expect(elem.classList.contains('rendered')).toBe(true);
            expect(elem.classList.contains('in-progress')).toBe(false);
            vi.useRealTimers();
        });

        it('does not add a line when chord is first child and handles zero widths', () => {
            vi.useFakeTimers();
            const elem = document.createElement('div');
            elem.innerHTML = '<div>prefix<span class="chord">C</span></div><div><span class="chord">D</span>lyrics</div>';
            setChords(elem, [
                { top: 0, left: 5, width: 20 },
                { top: 0, left: 10, width: 20, zeroWidth: true },
            ]);

            format_html_chords(elem);
            vi.advanceTimersByTime(20);

            const gap = elem.getElementsByClassName('gapfill')[0] as HTMLElement;
            expect(gap.className).toBe('gapfill');
            const chordD = elem.querySelectorAll('.chord')[1] as HTMLElement;
            expect(chordD.style.width).toBe('0px');
            vi.useRealTimers();
        });

        it('does not add a line when there are no more siblings after the chord', () => {
            vi.useFakeTimers();
            const elem = document.createElement('div');
            elem.innerHTML = '<div>prefix<span class="chord">C</span></div><div>prefix<span class="chord">D</span></div>';
            setChords(elem, [
                { top: 0, left: 5, width: 20 },
                { top: 0, left: 10, width: 20 },
            ]);
            format_html_chords(elem);
            vi.advanceTimersByTime(20);
            expect(elem.getElementsByClassName('gapfill')[0].className).toBe('gapfill');
            vi.useRealTimers();
        });

        it('handles different lines and RTL text', () => {
            vi.useFakeTimers();
            const rtlSpy = vi.spyOn(window, 'getComputedStyle');
            rtlSpy.mockRestore();
            const elem = document.createElement('div');
            elem.innerHTML = '<span class="chord">C</span><span class="chord">D</span><span>مرحبا</span>';
            setChords(elem, [
                { top: 0, left: 5, width: 20 },
                { top: 10, left: 10, width: 20 },
            ]);
            format_html_chords(elem);
            vi.advanceTimersByTime(20);
            expect(elem.classList.contains('rendered')).toBe(true);
            vi.useRealTimers();
        });

        it('handles vertical script dimensions', () => {
            vi.useFakeTimers();
            const elem = document.createElement('div');
            elem.innerHTML = '<span class="chord">C</span><span class="chord">D</span><span>ᠠᠡ</span>';
            const chords = Array.from(elem.getElementsByClassName('chord')) as HTMLElement[];
            chords.forEach((c, idx) => {
                Object.defineProperty(c, 'offsetLeft', { configurable: true, value: idx === 0 ? 5 : 10 });
                Object.defineProperty(c, 'offsetTop', { configurable: true, value: idx * 10 });
                Object.defineProperty(c, 'scrollHeight', { configurable: true, value: 20 });
            });
            format_html_chords(elem);
            vi.advanceTimersByTime(20);
            expect(elem.classList.contains('rendered')).toBe(true);
            vi.useRealTimers();
        });

        it('retries later when chords have zero positions', () => {
            vi.useFakeTimers();
            const elem = document.createElement('div');
            elem.innerHTML = '<span class="chord">C</span><span class="chord">D</span>';
            format_html_chords(elem);
            vi.advanceTimersByTime(10);
            expect(elem.classList.contains('in-progress')).toBe(true);
            vi.advanceTimersByTime(20);
            vi.useRealTimers();
        });
    });

    describe('other helpers', () => {
        it('adds and strips chord zero-width joiners', () => {
            expect(add_chord_zwjs('a<chord>Am</chord>b')).toBe('a\u200D<chord>Am</chord>\u200Db');
            expect(add_chord_zwjs(' <chord>Am</chord> ')).toBe(' <chord>Am</chord> ');
        });
    });
});
