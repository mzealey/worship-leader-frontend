import { act, fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { display_chord } from '../../src/songxml-util';
import { createI18nMock } from '../helpers/mocks/i18n';
import { renderWithProviders } from '../helpers/render';

type MockFn = ReturnType<typeof vi.fn<(...args: any[]) => any>>;

let SongXMLDisplay: typeof import('../../src/component/songxml').SongXMLDisplay;
let songxmlToDivs: ReturnType<typeof vi.fn>;
let formatHtmlChords: ReturnType<typeof vi.fn>;
let onResize: ReturnType<typeof vi.fn>;
let resizeCallback: (() => void) | undefined;
let resizeUnsubscribe: ReturnType<typeof vi.fn>;
let settings: Record<string, any>;
let rtlValue: boolean;
let newChordImpl: (chord: string) => string;
let transposeInstance: {
    subscribe: MockFn;
    get_total_delta: MockFn;
    get_display_key: MockFn;
    is_minor: boolean | undefined;
    unsubscribe: MockFn;
    listener?: () => void;
    lastArgs?: { chord: string; delta: number; targetKey?: string; isMinor?: boolean };
};
let transposeSubscribeCallback: (() => void) | undefined;

const baseSong = {
    id: 1,
    title: 'Test',
    lang: 'en',
    songxml: '<verse><chord> Am </chord>Hello</verse>',
    copyright_restricted: 0,
} as any;

async function loadDisplay() {
    vi.resetModules();
    vi.clearAllMocks();
    settings = {
        'display-chords': true,
        'show-chords-in-presentation': false,
        'show-fingering': true,
        'song-zoom': 140,
        'chord-color': '#ff0000',
        'presentation-chord-color': '#ffff00',
        'chord-font-size': 100,
        'observe-copyright': false,
        'use-h-notation': false,
        'use-solfege': false,
        'show-chord-sheet': false,
    };
    rtlValue = false;
    newChordImpl = (chord) => chord;
    transposeSubscribeCallback = undefined;
    resizeCallback = undefined;
    resizeUnsubscribe = vi.fn();

    songxmlToDivs = vi.fn((contentStr: string, withoutChords: boolean) => {
        if (withoutChords) return '<div class="verse"><span>Hello</span></div>';
        const chords = Array.from(contentStr.matchAll(/data-chord="([^"]*)"/g)).map((m) => m[1]);
        if (!chords.length) return contentStr ? '<div class="verse"><span>Hello</span></div>' : '';
        return `<div class="verse">${chords
            .map((chord) => `<span class="chord" data-chord="${chord}"><span class="chord-inner">${chord}</span></span>`)
            .join('')}<span class="lyrics">Hello</span></div>`;
    });
    formatHtmlChords = vi.fn();
    onResize = vi.fn((cb: () => void) => {
        resizeCallback = cb;
        return { unsubscribe: resizeUnsubscribe };
    });
    transposeInstance = {
        subscribe: vi.fn((cb: () => void) => {
            transposeSubscribeCallback = cb;
            transposeInstance.listener = cb;
            return { unsubscribe: transposeInstance.unsubscribe };
        }),
        get_total_delta: vi.fn(() => 2),
        get_display_key: vi.fn(() => 'D'),
        is_minor: true,
        unsubscribe: vi.fn(),
    };

    vi.doMock('../../src/i18n', createI18nMock);
    vi.doMock('../../src/settings-store', () => ({
        useSetting: (key: string) => [settings[key], vi.fn()],
    }));
    vi.doMock('../../src/songxml-util', () => ({
        songxml_to_divs: songxmlToDivs,
        format_html_chords: formatHtmlChords,
        display_chord,
    }));
    vi.doMock('../../src/transpose', () => ({
        Transpose: class {
            getNewChord(chord: string, delta: number, targetKey?: string, isMinor?: boolean) {
                transposeInstance.get_total_delta();
                if (targetKey !== undefined) transposeInstance.get_display_key();
                transposeInstance.lastArgs = { chord, delta, targetKey, isMinor } as any;
                return newChordImpl(chord);
            }
        },
    }));
    vi.doMock('../../src/solfege-util', () => ({ maybe_convert_solfege: (s: string) => s }));
    vi.doMock('../../src/util', () => ({
        is_rtl: () => rtlValue,
        is_vertical_lang: (lang?: string) => lang === 'mn-TR',
    }));
    vi.doMock('../../src/resize-watcher', () => ({ on_resize: onResize }));
    vi.doMock('../../src/component/chordpopup', () => ({
        ChordPopup: ({ selected_chord, onMouseEnter, onMouseLeave }: any) => (
            <div data-testid="chord-popup" data-chord={selected_chord.chord}>
                <button data-testid="popup-enter" onClick={onMouseEnter} />
                <button data-testid="popup-leave" onClick={onMouseLeave} />
            </div>
        ),
    }));
    vi.doMock('../../src/component/chord-sheet', () => ({
        ChordSheet: ({ song, transpose, chordColor, useHNotation, useSolfege }: any) => (
            <div
                data-testid="chord-sheet"
                data-song={song?.id ?? ''}
                data-transpose={transpose ? '1' : '0'}
                data-color={chordColor}
                data-h={useHNotation ? '1' : '0'}
                data-solfege={useSolfege ? '1' : '0'}
            />
        ),
    }));

    const mod = await import('../../src/component/songxml');
    SongXMLDisplay = mod.SongXMLDisplay;
}

describe('SongXMLDisplay extended', () => {
    beforeEach(async () => {
        await loadDisplay();
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it('splits chords, renders them and marks sections with chords', () => {
        const { container } = renderWithProviders(<SongXMLDisplay song={baseSong} />);
        const chord = container.querySelector('.chord') as HTMLElement;

        expect(songxmlToDivs).toHaveBeenCalledWith('<verse><chord data-chord="Am">Am</chord>Hello</verse>', false, '#ff0000');
        expect(chord.dataset.cur_chord).toBe('Am');
        expect(chord.children[0].textContent).toBe('\u202D' + 'Am');
        expect(container.querySelector('.verse')?.classList.contains('has-chords')).toBe(true);
        expect(formatHtmlChords).toHaveBeenCalledWith(container.querySelector('.songxml'));
        expect(chord.dataset.chord).toBe('Am');
        expect(songxmlToDivs).toHaveBeenCalledTimes(1);
    });

    it('removes left-to-right marks and trims chords when splitting', () => {
        renderWithProviders(<SongXMLDisplay song={{ ...baseSong, songxml: '<verse><chord>\u202D  Am G  \u202D</chord>Hello</verse>' }} />);
        expect(songxmlToDivs).toHaveBeenCalledWith('<verse><chord data-chord="Am">Am</chord><chord data-chord="G">G</chord>Hello</verse>', false, '#ff0000');
    });

    it('hides chords when no_chords or display-chords is disabled', () => {
        const first = renderWithProviders(<SongXMLDisplay song={baseSong} no_chords />);
        expect(songxmlToDivs).toHaveBeenLastCalledWith(baseSong.songxml, true, '#ff0000');
        first.unmount();

        settings['display-chords'] = false;
        renderWithProviders(<SongXMLDisplay song={baseSong} />);
        expect(songxmlToDivs).toHaveBeenLastCalledWith(baseSong.songxml, true, '#ff0000');
        expect(formatHtmlChords).not.toHaveBeenCalled();
    });

    it('renders chords without transpose data using default transposition', () => {
        const { container } = renderWithProviders(<SongXMLDisplay song={baseSong} />);
        expect(transposeInstance.lastArgs).toMatchObject({ chord: 'Am', delta: 0, targetKey: undefined, isMinor: undefined });
        expect((container.querySelector('.chord') as HTMLElement).dataset.cur_chord).toBe('Am');
    });

    it('re-renders chords when transpose changes and unsubscribes on unmount', () => {
        newChordImpl = (chord) => (chord === 'Am' ? 'C#' : chord);
        const { container, unmount } = renderWithProviders(<SongXMLDisplay song={baseSong} transpose={transposeInstance as any} />);

        expect(transposeInstance.subscribe).toHaveBeenCalledTimes(1);
        expect(transposeInstance.lastArgs).toMatchObject({ chord: 'Am', delta: 2, targetKey: 'D', isMinor: true });
        const chord = container.querySelector('.chord') as HTMLElement;
        expect(chord.dataset.cur_chord).toBe('C#');
        expect(chord.children[0].textContent).toBe('\u202DC\u266F');

        newChordImpl = () => 'Bb';
        act(() => {
            transposeSubscribeCallback!();
        });
        expect((container.querySelector('.chord') as HTMLElement).dataset.cur_chord).toBe('Bb');

        unmount();
        expect(transposeInstance.unsubscribe).toHaveBeenCalled();
    });

    it('re-renders chords when the resize watcher fires and unsubscribes on unmount', () => {
        const { unmount } = renderWithProviders(<SongXMLDisplay song={baseSong} />);
        expect(onResize).toHaveBeenCalledWith(expect.any(Function), 500);
        formatHtmlChords.mockClear();

        resizeCallback!();
        expect(formatHtmlChords).toHaveBeenCalledTimes(1);

        unmount();
        expect(resizeUnsubscribe).toHaveBeenCalled();
    });

    it('re-renders when zoom changes while chords are visible', () => {
        const { rerender } = renderWithProviders(<SongXMLDisplay song={baseSong} />);
        formatHtmlChords.mockClear();
        settings['song-zoom'] = 180;
        rerender(<SongXMLDisplay song={baseSong} />);
        expect(formatHtmlChords).toHaveBeenCalled();
    });

    it('shows chord popup on hover and hides it after mouse out timer', () => {
        vi.useFakeTimers();
        const { container } = renderWithProviders(<SongXMLDisplay song={baseSong} />);
        const chord = container.querySelector('.chord') as HTMLElement;
        const inner = chord.querySelector('.chord-inner') as HTMLElement;

        fireEvent.mouseOver(inner);
        expect(document.querySelector('[data-testid="chord-popup"]')).toHaveAttribute('data-chord', 'Am');

        // Same chord again is ignored
        fireEvent.mouseOver(inner);
        expect(document.querySelectorAll('[data-testid="chord-popup"]')).toHaveLength(1);

        // Hovering outside a chord clears/does not set selection
        fireEvent.mouseOver(container.querySelector('.lyrics')!);

        fireEvent.mouseOut(container.querySelector('.lyrics')!);
        expect(document.querySelector('[data-testid="chord-popup"]')).toBeInTheDocument();

        fireEvent.mouseOut(inner);
        act(() => {
            vi.advanceTimersByTime(200);
        });
        expect(document.querySelector('[data-testid="chord-popup"]')).toBeNull();
    });

    it('keeps popup open when the pointer moves into the popup and closes on leave', () => {
        vi.useFakeTimers();
        const { container } = renderWithProviders(<SongXMLDisplay song={baseSong} />);
        fireEvent.mouseOver(container.querySelector('.chord-inner')!);
        fireEvent.mouseOut(container.querySelector('.chord-inner')!);

        fireEvent.click(document.querySelector('[data-testid="popup-enter"]')!);
        act(() => {
            vi.advanceTimersByTime(250);
        });
        expect(document.querySelector('[data-testid="chord-popup"]')).toBeInTheDocument();

        fireEvent.click(document.querySelector('[data-testid="popup-leave"]')!);
        act(() => {
            vi.advanceTimersByTime(200);
        });
        expect(document.querySelector('[data-testid="chord-popup"]')).toBeNull();
    });

    it('does not show popup when show-fingering is disabled', () => {
        settings['show-fingering'] = false;
        const { container } = renderWithProviders(<SongXMLDisplay song={baseSong} />);
        fireEvent.mouseOver(container.querySelector('.chord-inner')!);
        expect(document.querySelector('[data-testid="chord-popup"]')).toBeNull();
    });

    it('does not select chords without a chord parent', () => {
        const { container } = renderWithProviders(<SongXMLDisplay song={baseSong} />);
        fireEvent.mouseOver(container.querySelector('.songxml')!);
        expect(document.querySelector('[data-testid="chord-popup"]')).toBeNull();
    });

    it('handles a song with no chords', () => {
        renderWithProviders(<SongXMLDisplay song={{ ...baseSong, songxml: '<verse>Hello</verse>' }} />);
        expect(songxmlToDivs).toHaveBeenCalledWith('<verse>Hello</verse>', true, '#ff0000');
        expect(formatHtmlChords).not.toHaveBeenCalled();
    });

    it('uses the presentation chord colour only in presentation', () => {
        settings['presentation-chord-color'] = '#00ff00';
        const presentation = renderWithProviders(<SongXMLDisplay song={baseSong} in_presentation />);
        expect(songxmlToDivs).toHaveBeenLastCalledWith(expect.any(String), false, '#00ff00');
        presentation.unmount();

        songxmlToDivs.mockClear();
        renderWithProviders(<SongXMLDisplay song={baseSong} />);
        expect(songxmlToDivs).toHaveBeenLastCalledWith(expect.any(String), false, '#ff0000');
    });

    it('handles a missing song', () => {
        renderWithProviders(<SongXMLDisplay />);
        expect(songxmlToDivs).not.toHaveBeenCalled();
    });

    it('renders RTL, vertical and presentation styling', () => {
        rtlValue = true;
        settings['song-zoom'] = 180;
        const { container } = renderWithProviders(<SongXMLDisplay song={{ ...baseSong, lang: 'mn-TR' }} in_presentation />);
        const outer = container.querySelector('[dir]')!;
        expect(outer).toHaveAttribute('dir', 'rtl');
        expect(outer).toHaveAttribute('lang', 'mn-TR');
        expect(outer).toHaveClass('songxml-wrapper', 'vertical-lr-wrapper');
        const songxml = container.querySelector('.songxml')!;
        expect(songxml).toHaveClass('presentation', 'presentationVertLang', 'vertical-lr', 'vertical-lr-scroll', 'setting-show-fingering', 'showchords');
        expect(songxml).not.toHaveAttribute('style');
    });

    it('applies zoom and non-vertical presentation styling', () => {
        settings['song-zoom'] = 180;
        rtlValue = false;
        const { container } = renderWithProviders(<SongXMLDisplay song={baseSong} in_presentation />);
        const songxml = container.querySelector('.songxml') as HTMLElement;
        expect(songxml).toHaveClass('presentationNormalLang');
        expect(songxml).not.toHaveClass('presentation-show-chords');
        expect(songxml.style.fontSize).toBe('');

        settings['show-chords-in-presentation'] = true;
        const presentation = renderWithProviders(<SongXMLDisplay song={baseSong} in_presentation />);
        expect(presentation.container.querySelector('.songxml')).toHaveClass('presentation-show-chords');

        const normal = renderWithProviders(<SongXMLDisplay song={baseSong} />);
        const normalSongxml = normal.container.querySelector('.songxml') as HTMLElement;
        expect(normalSongxml.style.fontSize).toBe('180%');
    });

    it('handles unknown zoom level and missing song lang', () => {
        settings['song-zoom'] = 0;
        const { container } = renderWithProviders(<SongXMLDisplay song={{ ...baseSong, lang: undefined }} />);
        expect(container.querySelector('.songxml')?.getAttribute('style')).toBeNull();
    });

    it('hides copyright restricted songs only when observe-copyright is enabled', () => {
        settings['observe-copyright'] = true;
        const restricted = renderWithProviders(<SongXMLDisplay song={{ ...baseSong, copyright_restricted: 1 }} />);
        expect(restricted.container.textContent).toContain('Unfortunately, due to copyright reasons this song cannot be displayed');
        restricted.unmount();

        settings['observe-copyright'] = false;
        renderWithProviders(<SongXMLDisplay song={{ ...baseSong, copyright_restricted: 1 }} />);
        expect(document.body.textContent).not.toContain('Unfortunately, due to copyright reasons');
    });

    it('renders No Lyrics when the song has no content', () => {
        songxmlToDivs.mockReturnValueOnce('');
        const { container } = renderWithProviders(<SongXMLDisplay song={baseSong} />);
        expect(container.textContent).toBe('No Lyrics');
    });

    it('displays flat and sharp chord symbols', () => {
        newChordImpl = () => 'Db#';
        const { container } = renderWithProviders(<SongXMLDisplay song={baseSong} transpose={transposeInstance as any} />);
        const inner = container.querySelector('.chord-inner')!;
        expect(inner.textContent).toBe('\u202DD\u266D\u266F');
    });

    it('displays B natural as H and Bb as B when H notation is enabled', () => {
        settings['use-h-notation'] = true;
        newChordImpl = () => 'B';
        const first = renderWithProviders(<SongXMLDisplay song={baseSong} transpose={transposeInstance as any} />);
        expect((first.container.querySelector('.chord-inner') as HTMLElement).textContent).toBe('\u202DH');
        first.unmount();

        newChordImpl = () => 'Bb';
        const second = renderWithProviders(<SongXMLDisplay song={baseSong} transpose={transposeInstance as any} />);
        expect((second.container.querySelector('.chord-inner') as HTMLElement).textContent).toBe('\u202DB');
    });

    it('displays H notation chords as B in Western notation', () => {
        newChordImpl = () => 'H';
        const { container } = renderWithProviders(<SongXMLDisplay song={baseSong} transpose={transposeInstance as any} />);
        expect((container.querySelector('.chord-inner') as HTMLElement).textContent).toBe('\u202DB');
    });

    it('does not show the chord fingering sheet by default', () => {
        const { container } = renderWithProviders(<SongXMLDisplay song={baseSong} />);
        expect(container.querySelector('[data-testid="chord-sheet"]')).toBeNull();
    });

    it('shows the chord fingering sheet above the song when enabled, including for print', () => {
        settings['show-chord-sheet'] = true;
        settings['use-h-notation'] = true;
        settings['use-solfege'] = true;
        const { container } = renderWithProviders(<SongXMLDisplay song={baseSong} transpose={transposeInstance as any} is_printing />);

        const sheet = container.querySelector('[data-testid="chord-sheet"]') as HTMLElement;
        const songxml = container.querySelector('.songxml') as HTMLElement;
        expect(sheet).toBeInTheDocument();
        expect(sheet.nextElementSibling).toBe(songxml.parentElement);
        expect(sheet).toHaveAttribute('data-song', '1');
        expect(sheet).toHaveAttribute('data-transpose', '1');
        expect(sheet).toHaveAttribute('data-color', '#ff0000');
        expect(sheet).toHaveAttribute('data-h', '1');
        expect(sheet).toHaveAttribute('data-solfege', '1');
    });

    it('suppresses its own chord sheet when a shared side-by-side sheet is rendered', () => {
        settings['show-chord-sheet'] = true;
        const { container } = renderWithProviders(<SongXMLDisplay song={baseSong} transpose={transposeInstance as any} no_chord_sheet />);

        expect(container.querySelector('[data-testid="chord-sheet"]')).toBeNull();
    });

    it('does not show the chord fingering sheet in presentation/cast or without chords', () => {
        settings['show-chord-sheet'] = true;
        const presentation = renderWithProviders(<SongXMLDisplay song={baseSong} in_presentation />);
        expect(presentation.container.querySelector('[data-testid="chord-sheet"]')).toBeNull();
        presentation.unmount();

        const noChords = renderWithProviders(<SongXMLDisplay song={baseSong} no_chords />);
        expect(noChords.container.querySelector('[data-testid="chord-sheet"]')).toBeNull();
        noChords.unmount();

        settings['display-chords'] = false;
        const hiddenChords = renderWithProviders(<SongXMLDisplay song={baseSong} />);
        expect(hiddenChords.container.querySelector('[data-testid="chord-sheet"]')).toBeNull();
    });
});
