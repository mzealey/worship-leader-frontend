import { describe, expect, it, vi } from 'vitest';

import { JSDOM } from 'jsdom';
const jsdom = new JSDOM('<!doctype html><html><body></body></html>');
vi.stubGlobal('window', jsdom.window);
vi.stubGlobal('document', jsdom.window.document);
vi.stubGlobal('Node', jsdom.window.Node);

import {
    add_chord_zwjs,
    convert_to_elvanto,
    convert_to_pre,
    format_html_chords,
    get_song_slides,
    render_chord,
    simplify_chord,
    simplify_songxml_chords,
    songxml_to_divs,
    split_songxml_chords,
    split_songxml_sections,
} from '../src/songxml-util';

describe('presentation slides', function () {
    const xml = '<verse>Line 1<br />Line 2<br />Line 3</verse><chorus>Chorus line<br />Chorus 2</chorus>';

    it('returns one slide per section without a max line limit', () => {
        const slides = get_song_slides(xml, 0);
        expect(slides.map((slide) => slide.songxml)).toEqual(['<verse>Line 1<br />Line 2<br />Line 3</verse>', '<chorus>Chorus line<br />Chorus 2</chorus>']);
        expect(slides.map((slide) => [slide.section_type, slide.section_number, slide.part_index, slide.part_count])).toEqual([
            ['verse', 1, 0, 1],
            ['chorus', 1, 0, 1],
        ]);
    });

    it('splits long sections into numbered slides while preserving chords and nested wrappers', () => {
        const with_chords =
            '<verse><chord>C</chord>One<br /><chord>G</chord>Two<br /><repeat><chord>Am</chord>Three<br /><chord>F</chord>Four</repeat></verse>';
        const slides = get_song_slides(with_chords, 2);
        expect(slides).toHaveLength(2);
        expect(slides[0]).toMatchObject({ section_type: 'verse', section_number: 1, part_index: 0, part_count: 2 });
        expect(slides[0].songxml).toBe('<verse><chord>C</chord>One<br /><chord>G</chord>Two</verse>');
        expect(slides[1]).toMatchObject({ section_type: 'verse', section_number: 1, part_index: 1, part_count: 2 });
        expect(slides[1].songxml).toBe('<verse><repeat><chord>Am</chord>Three<br /><chord>F</chord>Four</repeat></verse>');
    });

    it('does not duplicate repeat wrappers around every line in a slide', () => {
        const with_repeat = '<verse><repeat count="2">One<br />Two<br />Three</repeat></verse>';
        const slides = get_song_slides(with_repeat, 4);
        expect(slides).toHaveLength(1);
        expect(slides[0].songxml).toBe('<verse><repeat count="2">One<br />Two<br />Three</repeat></verse>');
        expect((slides[0].songxml.match(/<repeat/g) ?? []).length).toBe(1);
    });

    it('reopens nested wrappers only when a repeat crosses a slide boundary', () => {
        const slides = get_song_slides('<verse><repeat>One<br />Two<br />Three</repeat></verse>', 2);
        expect(slides).toHaveLength(2);
        expect(slides[0].songxml).toBe('<verse><repeat>One<br />Two</repeat></verse>');
        expect(slides[1].songxml).toBe('<verse><repeat>Three</repeat></verse>');
    });

    it('returns no slides for empty or missing songxml', () => {
        expect(get_song_slides(null)).toEqual([]);
        expect(get_song_slides('')).toEqual([]);
        expect(get_song_slides('<song>no sections</song>', 2)).toEqual([]);
    });

    it('handles missing trailing lines and keeps section numbering separate per type', () => {
        const slides = get_song_slides('<verse>V1</verse><verse>V2<br /></verse><chorus>C1</chorus>', 2);
        expect(slides.map((slide) => [slide.section_type, slide.section_number, slide.part_index])).toEqual([
            ['verse', 1, 0],
            ['verse', 2, 0],
            ['chorus', 1, 0],
        ]);
        expect(slides[1].songxml).toBe('<verse>V2</verse>');
    });
});

describe('chord simplification', function () {
    it('keeps roots and minor quality while stripping extensions and slash bass', () => {
        expect(simplify_chord('Cmaj7')).toBe('C');
        expect(simplify_chord('C/G')).toBe('C');
        expect(simplify_chord('D/F#')).toBe('D');
        expect(simplify_chord('C#m7')).toBe('C#m');
        expect(simplify_chord('Bbmaj7')).toBe('Bb');
        expect(simplify_chord('Bbsus4')).toBe('Bb');
        expect(simplify_chord('Am')).toBe('Am');
        expect(simplify_chord('C2')).toBe('C');
        expect(simplify_chord('(D/F#)')).toBe('(D)');
        expect(simplify_chord('N.C.')).toBe('N.C.');
        expect(simplify_chord('->')).toBe('->');
    });

    it('simplifies chord tags in songxml while preserving markup and entities', () => {
        expect(simplify_songxml_chords('<verse><chord>Cmaj7 D/F#</chord>Hello</verse>')).toBe('<verse><chord>C D</chord>Hello</verse>');
        expect(simplify_songxml_chords('<verse><chord>B&amp;m7</chord>foo</verse>')).toBe('<verse><chord>B&amp;m</chord>foo</verse>');
        expect(simplify_songxml_chords('<verse><chord>Am7</chord><chord>G/B</chord>word</verse>')).toBe('<verse><chord>Am</chord><chord>G</chord>word</verse>');
        expect(simplify_songxml_chords('<verse>No chords Cmaj7</verse>')).toBe('<verse>No chords Cmaj7</verse>');
    });
});

describe('songxml', function () {
    describe('convert_to_pre', function () {
        it('passes basic test', function () {
            expect(convert_to_pre('<verse><chord>Am</chord>Foo</verse>')).toBe('Am\nFoo');
        });
        it('handles broken <br>s', function () {
            expect(convert_to_pre('<verse><chord>Am</chord>Foo<br>Bar<br />Foo</verse>')).toBe('Am\nFoo\nBar\nFoo');
        });
        it('handles repeats', function () {
            expect(convert_to_pre('<verse><repeat><chord>Am</chord>Foo<br />Bar<br />Foo</repeat></verse>')).toBe('   Am\n// Foo\nBar\nFoo //');
        });
        it('handles repeats with counts', function () {
            expect(convert_to_pre('<verse><repeat count=2><chord>Am</chord>Foo<br />Bar<br />Foo</repeat></verse>')).toBe('   Am\n// Foo\nBar\nFoo //');
        });
        it('handles extended repeats', function () {
            expect(convert_to_pre('<verse><repeat count=4><chord>Am</chord>Foo<br />Bar<br />Foo</repeat></verse>')).toBe('     Am\n//// Foo\nBar\nFoo ////');
        });
        it('handles repeat counts with quotes', function () {
            expect(convert_to_pre('<verse><repeat count="4"><chord>Am</chord>Foo<br />Bar<br />Foo</repeat></verse>')).toBe('     Am\n//// Foo\nBar\nFoo ////');
            expect(convert_to_pre("<verse><repeat count='4'><chord>Am</chord>Foo<br />Bar<br />Foo</repeat></verse>")).toBe('     Am\n//// Foo\nBar\nFoo ////');
        });

        it('handles chord formatting', function () {
            expect(convert_to_pre('<verse><chord>Am</chord>F<chord>B&amp;</chord>oo</verse>')).toBe('Am Bb\nF--oo');
            expect(convert_to_pre('<verse><chord>A</chord>F<chord>B&amp;</chord>oo</verse>')).toBe('A  Bb\nF--oo');
            expect(convert_to_pre('<verse><chord>A</chord>F <chord>B&amp;</chord>oo</verse>')).toBe('A Bb\nF oo');
            expect(convert_to_pre('<verse>E<chord>A</chord>Foo</verse>')).toBe(' A\nEFoo');
            expect(convert_to_pre('<verse>EF<chord>A</chord>oo</verse>')).toBe('  A\nEFoo');
            expect(convert_to_pre('<verse>hayranım Sa<chord>C</chord>n<chord>D</chord></verse>')).toBe('           C  D\nhayranım San--');
            expect(convert_to_pre('<verse>hayranım Sa<chord>C</chord>na<chord>D</chord></verse>')).toBe('           C D\nhayranım Sana');
        });

        it('handles opensong format', function () {
            const result = convert_to_pre('<verse><chord>Am</chord>Hello<br />World</verse>', true);
            expect(result).toBe('[V1]\n.Am\n Hello\n World');
        });

        it('handles opensong format with multiple verse types', function () {
            const result = convert_to_pre('<verse>Line1</verse><chorus>Chorus1</chorus><verse>Line2</verse>', true);
            expect(result).toBe('[V1]\n Line1\n\n[C1]\n   Chorus1\n\n[V2]\n Line2');
        });

        it('handles without_chords option', function () {
            const result = convert_to_pre('<verse><chord>Am</chord>Hello<chord>G</chord>World</verse>', false, true);
            expect(result).toBe('HelloWorld');
        });

        it('handles indent tags', function () {
            const result = convert_to_pre('<verse><indent></indent>Indented line</verse>');
            expect(result).toBe('    Indented line');
        });

        it('adds indent for non-verse sections', function () {
            const verseResult = convert_to_pre('<verse>Verse line</verse>');
            const chorusResult = convert_to_pre('<chorus>Chorus line</chorus>');
            expect(verseResult).toBe('Verse line');
            expect(chorusResult).toBe('  Chorus line');
        });

        it('handles chords-only lines', function () {
            const result = convert_to_pre('<verse><chord>Am</chord><chord>G</chord><br />Lyrics here</verse>');
            expect(result).toBe('AmG\n \nLyrics here');
        });

        it('handles opensong underscore fill character', function () {
            const result = convert_to_pre('<verse><chord>Am</chord>F<chord>G</chord>oo</verse>', true);
            expect(result).toBe('[V1]\n.Am G\n F__oo');
        });
    });

    describe('convert_to_elvanto', function () {
        it('converts basic songxml to elvanto format', function () {
            const result = convert_to_elvanto('<verse>Hello World</verse>');
            expect(result).toBe('[verse 1]\nHello World');
        });

        it('includes inline chord notation', function () {
            const result = convert_to_elvanto('<verse><chord>Am</chord>Hello<chord>G</chord>World</verse>');
            expect(result).toBe('[verse 1]\n[Am]Hello[G]World');
        });

        it('handles br tags as newlines', function () {
            const result = convert_to_elvanto('<verse>Line1<br />Line2</verse>');
            expect(result).toBe('[verse 1]\nLine1\nLine2');
        });

        it('handles indent tags', function () {
            const result = convert_to_elvanto('<verse><indent></indent>Indented</verse>');
            expect(result).toBe('[verse 1]\n    Indented');
        });

        it('handles multiple sections with numbering', function () {
            const result = convert_to_elvanto('<verse>V1</verse><verse>V2</verse><chorus>C1</chorus>');
            expect(result).toBe('[verse 1]\nV1\n\n[verse 2]\nV2\n\n[chorus 1]\nC1');
        });

        it('handles without_chords option', function () {
            const result = convert_to_elvanto('<verse><chord>Am</chord>Hello</verse>', true);
            expect(result).toBe('[verse 1]\nHello');
        });

        it('replaces ampersand with b for flat chords', function () {
            const result = convert_to_elvanto('<verse><chord>B&amp;</chord>Test</verse>');
            expect(result).toBe('[verse 1]\n[Bb]Test');
        });

        it('handles whitespace in chords', function () {
            const result = convert_to_elvanto('<verse><chord>Am  </chord>Test</verse>');
            expect(result).toBe('[verse 1]\n[Am ]Test');
        });
    });

    describe('format_html_chords', function () {
        it('handles null input', () => {
            expect(() => format_html_chords(null)).not.toThrow();
        });

        it('handles direct HTMLElement', () => {
            const elem = document.createElement('div');
            expect(() => format_html_chords(elem)).not.toThrow();
        });

        it('removes rendered class and schedules re-render', function () {
            vi.useFakeTimers();

            const elem = document.createElement('div');
            elem.classList.add('rendered');
            elem.innerHTML = '<span class="chord">Am</span>';

            format_html_chords(elem);

            expect(elem.classList.contains('rendered')).toBe(false);

            vi.useRealTimers();
        });
    });

    describe('add_chord_zwjs', function () {
        it('adds zero-width joiners around chords in middle of words', function () {
            const result = add_chord_zwjs('wo<chord>A</chord>rd');
            expect(result).toBe('wo\u200D<chord>A</chord>\u200Drd');
        });

        it('does not add zwj at word boundaries', function () {
            const result = add_chord_zwjs(' <chord>A</chord> ');
            expect(result).toBe(' <chord>A</chord> ');
        });

        it('does not add zwj after punctuation', function () {
            const result = add_chord_zwjs('.<chord>A</chord>word');
            expect(result).toBe('.<chord>A</chord>word');
        });

        it('does not add zwj before punctuation', function () {
            const result = add_chord_zwjs('word<chord>A</chord>.');
            expect(result).toBe('word<chord>A</chord>.');
        });

        it('handles Arabic non-joining characters', function () {
            const result = add_chord_zwjs('\u0627<chord>A</chord>test');
            expect(result).toBe('\u0627<chord>A</chord>test');
        });
    });

    describe('songxml_to_divs', function () {
        it('returns empty string for null input', function () {
            expect(songxml_to_divs(null)).toBe('');
        });

        it('returns empty string for undefined input', function () {
            expect(songxml_to_divs(undefined)).toBe('');
        });

        it('returns empty string for empty string input', function () {
            expect(songxml_to_divs('')).toBe('');
        });

        it('returns empty string for whitespace-only content', function () {
            expect(songxml_to_divs('<verse>   </verse>')).toBe('');
        });

        it('converts verse tags to divs', function () {
            const result = songxml_to_divs('<verse>Content</verse>');
            expect(result).toBe('<div class="verse">Content</div>');
        });

        it('converts chorus tags to divs', function () {
            const result = songxml_to_divs('<chorus>Content</chorus>');
            expect(result).toBe('<div class="chorus">Content</div>');
        });

        it('converts bridge tags to divs', function () {
            const result = songxml_to_divs('<bridge>Content</bridge>');
            expect(result).toBe('<div class="bridge">Content</div>');
        });

        it('converts prechorus tags to divs', function () {
            const result = songxml_to_divs('<prechorus>Content</prechorus>');
            expect(result).toBe('<div class="prechorus">Content</div>');
        });

        it('converts indent tags to spans', function () {
            const result = songxml_to_divs('<verse><indent>Indented</indent></verse>');
            expect(result).toBe('<div class="verse"><span class="indent">Indented</span></div>');
        });

        it('converts repeat tags to spans with attributes', function () {
            const result = songxml_to_divs('<verse><repeat count="2">Repeated</repeat></verse>');
            expect(result).toBe('<div class="verse"><span class="repeat"  count="2">Repeated</span></div>');
        });

        it('removes chords when without_chords is true', function () {
            const result = songxml_to_divs('<verse><chord>Am</chord>Hello</verse>', true);
            expect(result).toBe('<div class="verse">Hello</div>');
        });

        it('removes chordsonly tags when without_chords is true', function () {
            const result = songxml_to_divs('<verse><chordsonly>Am G</chordsonly>Hello</verse>', true);
            expect(result).toBe('<div class="verse">Hello</div>');
        });

        it('wraps words with chords in word-with-chord span', function () {
            const result = songxml_to_divs('<verse>Hel<chord>Am</chord>lo</verse>');
            expect(result).toBe(
                '<div class="verse"><span class=\'word-with-chord\'>Hel\u200D<span class="chord"><span class="chord-inner">&#x202D;Am</span></span>\u200Dlo</span></div>',
            );
        });

        it('converts chord tags to span elements', function () {
            const result = songxml_to_divs('<verse><chord>Am</chord>Hello</verse>');
            expect(result).toBe(
                '<div class="verse"><span class=\'word-with-chord\'><span class="chord"><span class="chord-inner">&#x202D;Am</span></span>Hello</span></div>',
            );
        });

        it('applies chord_color when provided', function () {
            const result = songxml_to_divs('<verse><chord>Am</chord>Hello</verse>', false, '#ff0000');
            expect(result).toBe(
                '<div class="verse"><span class=\'word-with-chord\'><span class="chord" style="color: #ff0000"><span class="chord-inner">&#x202D;Am</span></span>Hello</span></div>',
            );
        });

        it('adds zero-width joiners for mid-word chords', function () {
            const result = songxml_to_divs('<verse>wo<chord>Am</chord>rd</verse>');
            expect(result).toBe(
                '<div class="verse"><span class=\'word-with-chord\'>wo\u200D<span class="chord"><span class="chord-inner">&#x202D;Am</span></span>\u200Drd</span></div>',
            );
        });

        it('preserves chord content in html output', function () {
            const result = songxml_to_divs('<verse><chord>Am7</chord>Test</verse>');
            expect(result).toBe(
                '<div class="verse"><span class=\'word-with-chord\'><span class="chord"><span class="chord-inner">&#x202D;Am7</span></span>Test</span></div>',
            );
        });

        it('handles quoted > characters in chord attributes', function () {
            const result = songxml_to_divs('<verse><chord data-chord="->">-></chord>Hello</verse>');
            expect(result).toContain('<span class="chord" data-chord="->"><span class="chord-inner">&#x202D;-></span></span>');
        });
    });

    describe('songxml_to_divs chord colour safety', function () {
        it('does not inject unsafe chord colours into the style attribute', function () {
            const result = songxml_to_divs('<verse><chord>Am</chord>Hello</verse>', false, 'red" onmouseover="alert(1)');
            expect(result).not.toContain('onmouseover');
            expect(result).not.toContain('style=');
            expect(songxml_to_divs('<verse><chord>Am</chord>Hello</verse>', false, '#ff0000')).toContain('style="color: #ff0000"');
        });
    });

    describe('split_songxml_chords', function () {
        it('splits multiple chords in a single chord tag', function () {
            const result = split_songxml_chords('<verse><chord>Am G C</chord>Test</verse>');
            expect(result).toBe('<verse><chord>Am</chord><chord>G</chord><chord>C</chord>Test</verse>');
        });

        it('handles single chord without change', function () {
            const result = split_songxml_chords('<verse><chord>Am</chord>Test</verse>');
            expect(result).toBe('<verse><chord>Am</chord>Test</verse>');
        });

        it('strips LTR override characters from chord content', function () {
            const result = split_songxml_chords('<verse><chord>Am\u202D G</chord>Test</verse>');
            expect(result).toBe('<verse><chord>Am</chord><chord>G</chord>Test</verse>');
        });

        it('trims whitespace from chords', function () {
            const result = split_songxml_chords('<verse><chord>  Am  G  </chord>Test</verse>');
            expect(result).toBe('<verse><chord>Am</chord><chord>G</chord>Test</verse>');
        });
    });

    describe('split_songxml_sections', function () {
        it('splits each top-level section', function () {
            const songxml = '<verse>V1<br />line</verse> <chorus>C1</chorus><bridge>B1</bridge><prechorus>P1</prechorus>';
            expect(split_songxml_sections(songxml)).toEqual([
                '<verse>V1<br />line</verse>',
                '<chorus>C1</chorus>',
                '<bridge>B1</bridge>',
                '<prechorus>P1</prechorus>',
            ]);
        });

        it('returns no sections for empty or sectionless xml', function () {
            expect(split_songxml_sections('')).toEqual([]);
            expect(split_songxml_sections(null)).toEqual([]);
            expect(split_songxml_sections('plain text')).toEqual([]);
        });
    });

    describe('render_chord', function () {
        it('converts b to flat symbol', function () {
            const result = render_chord('Bb');
            expect(result).toBe('\u202DB\u266D');
        });

        it('converts & to flat symbol', function () {
            const result = render_chord('B&');
            expect(result).toBe('\u202DB\u266D');
        });

        it('converts # to sharp symbol', function () {
            const result = render_chord('F#');
            expect(result).toBe('\u202DF\u266F');
        });

        it('adds LTR override character', function () {
            const result = render_chord('Am');
            expect(result).toBe('\u202DAm');
        });
    });

    describe('format_html_chords with chord rendering', function () {
        it('handles inline-progress class', () => {
            const elem = document.createElement('div');
            elem.classList.add('in-progress');
            expect(() => format_html_chords(elem)).not.toThrow();
        });

        it('schedules chord rendering via setTimeout', () => {
            vi.useFakeTimers();

            const elem = document.createElement('div');
            elem.innerHTML = '<span class="chord">Am</span>The rest';

            format_html_chords(elem);
            expect(elem.classList.contains('in-progress')).toBe(true);
            expect(elem.classList.contains('rendered')).toBe(false);

            vi.advanceTimersByTime(20);

            vi.useRealTimers();
        });
    });
});
