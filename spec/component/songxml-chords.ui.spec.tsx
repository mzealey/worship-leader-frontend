import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { display_chord, simplify_chord, songxml_to_divs } from '../../src/songxml-util';
import { TransposeDetails } from '../../src/transpose-details';
import { createI18nMock } from '../helpers/mocks/i18n';

let SongXMLDisplay: typeof import('../../src/component/songxml').SongXMLDisplay;
let settings: Record<string, any>;
let formatHtmlChordsMock: ReturnType<typeof vi.fn>;

describe('SongXMLDisplay chord escaping', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();

        settings = {
            'display-chords': true,
            'show-fingering': false,
            'show-chord-boxes': false,
            'show-chords-once': false,
            'simplify-chords': false,
            'song-zoom': 140,
            'chord-font-size': 100,
            'chord-color': '#000000',
            'observe-copyright': false,
            'use-solfege': false,
            'use-h-notation': false,
        };
        vi.doMock('../../src/i18n', createI18nMock);
        vi.doMock('../../src/settings-store', () => ({
            useSetting: (setting: string) => [settings[setting], vi.fn()],
        }));
        formatHtmlChordsMock = vi.fn();
        vi.doMock('../../src/songxml-util', () => ({
            songxml_to_divs,
            simplify_chord,
            display_chord,
            format_html_chords: formatHtmlChordsMock,
        }));
        vi.doMock('../../src/resize-watcher', () => ({
            on_resize: vi.fn(() => ({ unsubscribe: vi.fn() })),
        }));

        const mod = await import('../../src/component/songxml');
        SongXMLDisplay = mod.SongXMLDisplay;
    });

    it('renders HTML-significant chord text without crashing', () => {
        const song = {
            id: 39056,
            title: 'Al mundo paz',
            lang: 'es',
            songkey: 'Eb',
            songxml: '<verse><chord>E&amp;</chord>Al <chord>-></chord>mun<chord>B&amp;</chord>do</verse>',
        } as any;

        render(<SongXMLDisplay song={song} transpose={new TransposeDetails(song)} />);

        const chords = Array.from(document.querySelectorAll('.chord')) as HTMLElement[];
        expect(chords).toHaveLength(3);
        expect(chords[0].dataset.chord).toBe('E&');
        expect(chords[0].children[0].textContent).toBe('\u202DE\u266D');
        expect(chords[1].dataset.chord).toBe('->');
        expect(chords[1].dataset.cur_chord).toBe('->');
        expect(chords[1].children[0].textContent).toBe('\u202D->');
        expect(chords[2].dataset.chord).toBe('B&');
        expect(chords[2].children[0].textContent).toBe('\u202DB\u266D');
    });

    it('simplifies displayed chords and updates the fingering chord', () => {
        settings['simplify-chords'] = true;
        const song = {
            id: 39057,
            title: 'Simplify',
            lang: 'en',
            songkey: 'C',
            songxml: '<verse><chord>Cmaj7</chord>Al<chord>D/F#</chord>le<chord>Am7</chord>lui</verse>',
        } as any;

        render(<SongXMLDisplay song={song} transpose={new TransposeDetails(song)} />);

        const chords = Array.from(document.querySelectorAll('.chord')) as HTMLElement[];
        expect(chords).toHaveLength(3);
        expect(chords.map((chord) => chord.dataset.cur_chord)).toEqual(['C', 'D', 'Am']);
        expect(chords.map((chord) => chord.children[0].textContent)).toEqual(['\u202DC', '\u202DD', '\u202DAm']);
    });

    it('re-layouts chords in the live view when chord boxes are toggled', () => {
        const song = {
            id: 39059,
            title: 'Boxes toggle',
            lang: 'en',
            songkey: 'C',
            songxml: '<verse><chord>C</chord>Hello</verse>',
        } as any;
        const transpose = new TransposeDetails(song);
        const { container, rerender } = render(<SongXMLDisplay song={song} transpose={transpose} />);
        expect(container.querySelector('.songxml')).not.toHaveClass('chord-boxes');

        formatHtmlChordsMock.mockClear();
        settings['show-chord-boxes'] = true;
        rerender(<SongXMLDisplay song={song} transpose={transpose} />);
        expect(container.querySelector('.songxml')).toHaveClass('chord-boxes');
        expect(formatHtmlChordsMock).toHaveBeenCalled();
    });

    it('adds the chord boxes class when chord boxes are enabled', () => {
        settings['show-chord-boxes'] = true;
        const song = {
            id: 39058,
            title: 'Boxes',
            lang: 'en',
            songkey: 'C',
            songxml: '<verse><chord>C</chord>Hello</verse>',
        } as any;

        const { container } = render(<SongXMLDisplay song={song} transpose={new TransposeDetails(song)} />);
        expect(container.querySelector('.songxml')).toHaveClass('showchords', 'chord-boxes');
    });

    it('hides chord labels on later sections with the same chord progression', () => {
        settings['show-chords-once'] = true;
        const song = {
            id: 39060,
            title: 'Repeated sections',
            lang: 'en',
            songkey: 'G',
            songxml: [
                '<verse><chord>G</chord>First <chord>D</chord>verse</verse>',
                '<verse><chord>G</chord>Second <chord>D</chord>verse</verse>',
                '<chorus><chord>D</chord>Different <chord>G</chord>order</chorus>',
                '<bridge><chord>G</chord>Repeated <chord>D</chord>again</bridge>',
                '<prechorus><chord>Em</chord>New <chord>C</chord>progression</prechorus>',
            ].join(''),
        } as any;

        render(<SongXMLDisplay song={song} transpose={new TransposeDetails(song)} />);

        const sections = [...document.querySelectorAll('.verse, .chorus, .bridge, .prechorus')];
        expect(sections.map((section) => section.querySelectorAll('.chord').length)).toEqual([2, 0, 2, 0, 2]);
        const second_verse = sections[1] as HTMLElement;
        expect(second_verse.textContent).toContain('Second');
        expect(second_verse.textContent).toContain('verse');
        expect(second_verse.textContent).not.toContain('G');
        expect(second_verse.textContent).not.toContain('D');
    });

    it('keeps repeated section chords when show-chords-once is off and updates when toggled', () => {
        const song = {
            id: 39061,
            title: 'Repeated sections toggle',
            lang: 'en',
            songkey: 'G',
            songxml: '<verse><chord>G</chord>One</verse><verse><chord>G</chord>Two</verse>',
        } as any;
        const transpose = new TransposeDetails(song);
        const { container, rerender } = render(<SongXMLDisplay song={song} transpose={transpose} />);
        expect(container.querySelectorAll('.chord')).toHaveLength(2);

        settings['show-chords-once'] = true;
        rerender(<SongXMLDisplay song={song} transpose={transpose} />);
        expect(container.querySelectorAll('.chord')).toHaveLength(1);

        settings['show-chords-once'] = false;
        rerender(<SongXMLDisplay song={song} transpose={transpose} />);
        expect(container.querySelectorAll('.chord')).toHaveLength(2);
    });

    it('uses simplified chords when comparing repeated progressions', () => {
        settings['show-chords-once'] = true;
        settings['simplify-chords'] = true;
        const song = {
            id: 39062,
            title: 'Simplified repeats',
            lang: 'en',
            songkey: 'C',
            songxml: '<verse><chord>Cmaj7</chord>One <chord>G7</chord>two</verse><verse><chord>C</chord>Three <chord>G</chord>four</verse>',
        } as any;

        render(<SongXMLDisplay song={song} transpose={new TransposeDetails(song)} />);

        const sections = [...document.querySelectorAll('.verse')];
        expect(sections.map((section) => section.querySelectorAll('.chord').length)).toEqual([2, 0]);
    });
});
