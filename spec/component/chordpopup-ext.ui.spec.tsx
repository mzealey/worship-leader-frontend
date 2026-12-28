import { fireEvent, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../helpers/render';

let ChordPopup: typeof import('../../src/component/chordpopup').ChordPopup;
let fetchJson: ReturnType<typeof vi.fn>;
let abcInstances: any[];
let chordInstances: any[];
let chordData: Record<string, string[]>;

class MockABC {
    toggle_playing = vi.fn();
    set_audio = vi.fn();
    constructor() {
        abcInstances.push(this);
    }
}

class MockChord {
    chord: string;
    fingering: string;
    getDiagram: ReturnType<typeof vi.fn>;
    constructor(chord: string, fingering: string) {
        this.chord = chord;
        this.fingering = fingering;
        const canvas = document.createElement('canvas');
        this.getDiagram = vi.fn((size: number, opts: { color: string }) => {
            canvas.dataset.size = String(size);
            canvas.dataset.color = opts.color;
            return canvas;
        });
        chordInstances.push(this);
    }
}

const selectedChord = (overrides: Record<string, unknown> = {}) => ({
    chord: 'Am',
    display_chord: 'Am',
    pageX: 12,
    pageY: 34,
    ...overrides,
});

async function loadPopup() {
    vi.resetModules();
    vi.clearAllMocks();
    abcInstances = [];
    chordInstances = [];
    fetchJson = vi.fn(async () => chordData);

    vi.doMock('../../src/abc2svg', () => ({ ABC: MockABC }));
    vi.doMock('../../src/chord', () => ({ Chord: MockChord }));
    vi.doMock('../../src/util', () => ({ fetch_json: fetchJson }));

    const mod = await import('../../src/component/chordpopup');
    ChordPopup = mod.ChordPopup;
}

describe('ChordPopup extended', () => {
    beforeEach(() => {
        chordData = {
            am: ['0 0 2 2 1 0', '5 7 7 5 5 5'],
            c: ['0 1 0 2 3 0'],
            b: ['x 2 4 4 4 2'],
        };
        abcInstances = [];
        chordInstances = [];
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it('loads chord data, renders a diagram with computed colour and caches the request', async () => {
        await loadPopup();
        const styleSpy = vi.spyOn(window, 'getComputedStyle').mockReturnValue({ color: 'rgb(1, 2, 3)' } as CSSStyleDeclaration);

        const { unmount } = renderWithProviders(<ChordPopup selected_chord={selectedChord()} />);

        await waitFor(() => expect(chordInstances).toHaveLength(1));
        expect(chordInstances[0].chord).toBe('');
        expect(chordInstances[0].fingering).toBe('0 0 2 2 1 0');
        expect(chordInstances[0].getDiagram).toHaveBeenCalledWith(5, { color: 'rgb(1, 2, 3)' });
        expect(styleSpy).toHaveBeenCalled();
        expect(document.querySelector('.chord-popup canvas')).toBeInTheDocument();

        unmount();
        renderWithProviders(<ChordPopup selected_chord={selectedChord()} />);
        await waitFor(() => expect(chordInstances.length).toBeGreaterThan(1));
        expect(fetchJson).toHaveBeenCalledTimes(1);
    });

    it('falls back to the default colour when computed style has no colour', async () => {
        await loadPopup();
        vi.spyOn(window, 'getComputedStyle').mockReturnValue({ color: '' } as CSSStyleDeclaration);

        renderWithProviders(<ChordPopup selected_chord={selectedChord()} />);

        await waitFor(() => expect(chordInstances).toHaveLength(1));
        expect(chordInstances[0].getDiagram).toHaveBeenCalledWith(5, { color: '#333' });
    });

    it('plays the fingering through ABC and stops previous playback first', async () => {
        await loadPopup();
        const { unmount } = renderWithProviders(<ChordPopup selected_chord={selectedChord()} />);
        await waitFor(() => expect(document.querySelector('.chord-popup-play')).toBeInTheDocument());

        fireEvent.click(document.querySelector('.chord-popup-play')!);
        expect(abcInstances).toHaveLength(1);
        expect(abcInstances[0].set_audio).toHaveBeenCalledTimes(1);
        const audio = abcInstances[0].set_audio.mock.calls[0][0];
        expect(audio).toHaveLength(12);
        expect(audio[0]).toBeInstanceOf(Float32Array);
        expect(Array.from(audio[0])).toEqual([0, 0, 0, 52, expect.closeTo(0.3, 5), 1, 0]);
        expect(abcInstances[0].toggle_playing).toHaveBeenCalledWith(true);

        fireEvent.click(document.querySelector('.chord-popup-play')!);
        expect(abcInstances).toHaveLength(2);
        expect(abcInstances[0].toggle_playing).toHaveBeenCalledWith(false);
        expect(abcInstances[1].toggle_playing).toHaveBeenCalledWith(true);

        unmount();
        expect(abcInstances[1].toggle_playing).toHaveBeenLastCalledWith(false);
    });

    it('renders the diagram as an accessible button that plays the chord', async () => {
        await loadPopup();
        renderWithProviders(<ChordPopup selected_chord={selectedChord()} />);
        await waitFor(() => expect(document.querySelector('.chord-popup-diagram')).toBeInTheDocument());

        const diagram = document.querySelector('.chord-popup-diagram') as HTMLButtonElement;
        expect(diagram.tagName).toBe('BUTTON');
        expect(diagram).toHaveAttribute('aria-label', 'Am');
        expect(document.querySelector('.chord-popup')).toHaveClass('MuiPaper-root');

        fireEvent.click(diagram);
        expect(abcInstances).toHaveLength(1);
    });

    it('filters invalid fingering notes before generating audio', async () => {
        chordData.am = ['x y 1'];
        await loadPopup();
        renderWithProviders(<ChordPopup selected_chord={selectedChord()} />);
        await waitFor(() => expect(document.querySelector('.chord-popup-play')).toBeInTheDocument());

        fireEvent.click(document.querySelector('.chord-popup-play')!);

        expect(abcInstances).toHaveLength(1);
        expect(abcInstances[0].set_audio.mock.calls[0][0]).toHaveLength(2);
    });

    it('cycles fingerings with next/previous including wrap-around', async () => {
        await loadPopup();
        renderWithProviders(<ChordPopup selected_chord={selectedChord()} />);
        await waitFor(() => expect(document.querySelector('.chord-popup-index')).toBeInTheDocument());
        expect(document.querySelector('.chord-popup-index')?.textContent).toBe('1/2');

        const next = document.querySelector('button[aria-label="Next"]')!;
        const prev = document.querySelector('button[aria-label="Previous"]')!;

        fireEvent.click(next);
        expect(document.querySelector('.chord-popup-index')?.textContent).toBe('2/2');
        fireEvent.click(next);
        expect(document.querySelector('.chord-popup-index')?.textContent).toBe('1/2');
        fireEvent.click(prev);
        expect(document.querySelector('.chord-popup-index')?.textContent).toBe('2/2');
        fireEvent.click(prev);
        expect(document.querySelector('.chord-popup-index')?.textContent).toBe('1/2');
    });

    it('redraws the fingering diagram when the selected chord changes', async () => {
        await loadPopup();
        const { rerender } = renderWithProviders(<ChordPopup selected_chord={selectedChord({ chord: 'Am', display_chord: 'Am' })} />);
        await waitFor(() => expect(chordInstances).toHaveLength(1));
        expect(chordInstances[0].fingering).toBe('0 0 2 2 1 0');

        rerender(<ChordPopup selected_chord={selectedChord({ chord: 'C', display_chord: 'C' })} />);
        await waitFor(() => expect(chordInstances).toHaveLength(2));
        expect(chordInstances[1].fingering).toBe('0 1 0 2 3 0');
        expect(document.querySelector('h4')?.textContent).toBe('C');
        expect(document.querySelector('.chord-popup-index')).toBeNull();
    });

    it('normalizes chord names before lookup', async () => {
        await loadPopup();
        renderWithProviders(<ChordPopup selected_chord={selectedChord({ chord: 'Amin()', display_chord: 'A min' })} />);
        await waitFor(() => expect(document.querySelector('.chord-popup')).toBeInTheDocument());
        expect(document.querySelector('h4')?.textContent).toBe('A min');
        expect(document.querySelector('.chord-popup-index')?.textContent).toBe('1/2');
    });

    it('maps h and & to flat chords', async () => {
        await loadPopup();
        const { container } = renderWithProviders(<ChordPopup selected_chord={selectedChord({ chord: 'H', display_chord: 'H' })} />);
        await waitFor(() => expect(document.querySelector('.chord-popup')).toBeInTheDocument());
        expect(chordInstances[0].fingering).toBe('x 2 4 4 4 2');
        container.remove();

        renderWithProviders(<ChordPopup selected_chord={selectedChord({ chord: '&', display_chord: '&' })} />);
        await waitFor(() => expect(chordInstances.length).toBeGreaterThan(1));
    });

    it('returns null and logs for unknown chords or empty fingerings', async () => {
        chordData = { am: [] };
        await loadPopup();
        const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

        const { container, rerender } = renderWithProviders(<ChordPopup selected_chord={selectedChord({ chord: 'Zz' })} />);
        await waitFor(() => expect(logSpy).toHaveBeenCalledWith('could not find fingering for chord "zz"'));
        expect(container.querySelector('.chord-popup')).toBeNull();

        rerender(<ChordPopup selected_chord={selectedChord()} />);
        await waitFor(() => expect(logSpy).toHaveBeenCalledWith('could not find fingering for chord "am"'));
        expect(container.querySelector('.chord-popup')).toBeNull();
    });

    it('does nothing when canvas has no fingering yet or when playing before data loads', async () => {
        await loadPopup();
        const { container } = renderWithProviders(<ChordPopup selected_chord={selectedChord()} />);
        fireEvent.click(container.querySelector('div') ?? document.body);
        expect(abcInstances).toHaveLength(0);
    });
});
