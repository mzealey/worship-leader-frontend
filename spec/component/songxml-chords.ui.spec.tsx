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
});
