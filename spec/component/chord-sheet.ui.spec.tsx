import { act, fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18nMock } from '../helpers/mocks/i18n';
import { renderWithProviders } from '../helpers/render';

type MockChordInstance = {
    chord: string;
    fingering: string;
    getDiagram: ReturnType<typeof vi.fn>;
};

let ChordSheet: typeof import('../../src/component/chord-sheet').ChordSheet;
let chordInstances: MockChordInstance[];
let chordData: Record<string, string[]>;
let fetchJson: ReturnType<typeof vi.fn>;
let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

class MockChord implements MockChordInstance {
    chord: string;
    fingering: string;
    getDiagram: ReturnType<typeof vi.fn>;

    constructor(chord: string, fingering: string) {
        this.chord = chord;
        this.fingering = fingering;
        this.getDiagram = vi.fn((size: number, config: { color: string }) => {
            const canvas = document.createElement('canvas');
            canvas.dataset.size = String(size);
            canvas.dataset.color = config.color;
            return canvas;
        });
        chordInstances.push(this);
    }
}

function makeSong(songxml: string, songkey?: string) {
    return {
        id: 1,
        title: 'Test',
        lang: 'en',
        songkey,
        songxml,
    } as any;
}

describe('ChordSheet', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        chordInstances = [];
        chordData = {
            c: ['x 3 2 0 1 0', '8 10 10 9 8 8'],
            g: ['3 2 0 0 0 3'],
            am: ['x 0 2 2 1 0'],
            d: ['x x 0 2 3 2'],
            bm: ['x 2 4 4 3 2'],
            bb: ['x 1 3 3 3 1'],
            b: ['x 2 4 4 4 2'],
        };
        fetchJson = vi.fn(async () => chordData);
        consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

        vi.doMock('../../src/i18n', createI18nMock);
        vi.doMock('../../src/chord', () => ({ Chord: MockChord }));
        vi.doMock('../../src/util', () => ({ fetch_json: fetchJson }));
        vi.doMock('../../src/solfege-util', () => ({
            maybe_convert_solfege: (value: string, useSolfege: boolean) => {
                if (!useSolfege) return value;
                const labels: Record<string, string> = { A: 'La', B: 'Ti', C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'So' };
                return value.replace(/\b[A-GH]/g, (letter) => labels[letter] || letter);
            },
        }));

        ({ ChordSheet } = await import('../../src/component/chord-sheet'));
    });

    it('shows each unique known chord once in first-seen order using its first fingering', async () => {
        const song = makeSong(
            '<verse><chord>C</chord>Hello <chord>Am</chord>world <chord>C  G</chord> <chord>Unknown</chord> <chord>  </chord> <chord>Am</chord></verse>',
        );
        const { container } = renderWithProviders(<ChordSheet song={song} chordColor="#123456" useHNotation={false} useSolfege={false} />);

        await vi.waitFor(() => expect(container.querySelectorAll('.chord-sheet-item')).toHaveLength(3));

        expect(fetchJson).toHaveBeenCalledTimes(1);
        expect(fetchJson).toHaveBeenCalledWith('chords.json');
        expect(Array.from(container.querySelectorAll('.chord-sheet-name')).map((el) => el.textContent)).toEqual(['C', 'Am', 'G']);
        expect(Array.from(container.querySelectorAll<HTMLElement>('.chord-sheet-name')).map((el) => el.style.color)).toEqual([
            'rgb(18, 52, 86)',
            'rgb(18, 52, 86)',
            'rgb(18, 52, 86)',
        ]);
        expect(chordInstances.map((instance) => instance.fingering)).toEqual(['x 3 2 0 1 0', 'x 0 2 2 1 0', '3 2 0 0 0 3']);
        expect(Array.from(container.querySelectorAll('canvas')).map((canvas) => canvas.dataset.color)).toEqual(['#123456', '#123456', '#123456']);
        expect(Array.from(container.querySelectorAll('canvas')).map((canvas) => canvas.dataset.size)).toEqual(['5', '5', '5']);
        expect(screen.getByRole('button', { name: 'C' })).toBeInTheDocument();
        expect(container.querySelector('.chord-sheet-item:nth-child(2) .chord-sheet-diagram')).toHaveAttribute('role', 'img');
        expect(container.querySelector('.chord-sheet-item:nth-child(2) .chord-sheet-diagram')).toHaveAttribute('aria-label', 'Am');
    });

    it('cycles through the available fingerings when the diagram is tapped', async () => {
        const song = makeSong('<verse><chord>C</chord>Hello <chord>Am</chord>world</verse>');
        const { container } = renderWithProviders(<ChordSheet song={song} chordColor="#000000" useHNotation={false} useSolfege={false} />);

        await vi.waitFor(() => expect(container.querySelectorAll('.chord-sheet-item')).toHaveLength(2));
        const cButton = screen.getByRole('button', { name: 'C' });
        expect(cButton).toHaveAttribute('type', 'button');
        expect(screen.queryByRole('button', { name: 'Am' })).toBeNull();
        expect(chordInstances.map((instance) => instance.fingering)).toEqual(['x 3 2 0 1 0', 'x 0 2 2 1 0']);

        fireEvent.click(cButton);
        await vi.waitFor(() => expect(chordInstances).toHaveLength(3));
        expect(chordInstances[2].fingering).toBe('8 10 10 9 8 8');
        expect(container.querySelectorAll('.chord-sheet-item')[0].querySelector('canvas')).toBeInTheDocument();
        expect(cButton.textContent).toBe('');

        fireEvent.click(cButton);
        await vi.waitFor(() => expect(chordInstances).toHaveLength(4));
        expect(chordInstances[3].fingering).toBe('x 3 2 0 1 0');
    });

    it('transposes the chords and updates the sheet when the key changes', async () => {
        const song = makeSong('<verse><chord>C</chord>Hello <chord>Am</chord>world</verse>', 'C');
        let delta = 0;
        const listeners = new Set<() => void>();
        const transpose = {
            get_total_delta: () => delta,
            get_display_key: () => undefined,
            is_minor: false,
            subscribe: (callback: () => void) => {
                listeners.add(callback);
                return { unsubscribe: () => listeners.delete(callback) };
            },
            update_key: (newDelta: number) => {
                delta = newDelta;
                listeners.forEach((callback) => callback());
            },
        };
        const { container, unmount } = renderWithProviders(
            <ChordSheet song={song} transpose={transpose as any} chordColor="#000000" useHNotation={false} useSolfege={false} />,
        );

        await vi.waitFor(() => expect(container.querySelectorAll('.chord-sheet-item')).toHaveLength(2));
        expect(Array.from(container.querySelectorAll('.chord-sheet-name')).map((el) => el.textContent)).toEqual(['C', 'Am']);
        expect(chordInstances.map((instance) => instance.fingering)).toEqual(['x 3 2 0 1 0', 'x 0 2 2 1 0']);

        chordInstances = [];
        act(() => {
            transpose.update_key(2);
        });
        await vi.waitFor(() => expect(Array.from(container.querySelectorAll('.chord-sheet-name')).map((el) => el.textContent)).toEqual(['D', 'Bm']));
        expect(chordInstances.map((instance) => instance.fingering)).toEqual(['x x 0 2 3 2', 'x 2 4 4 3 2']);

        unmount();
        expect(listeners.size).toBe(0);
        expect(() => transpose.update_key(4)).not.toThrow();
    });

    it('applies H notation and solfege to labels while still looking up the original chords', async () => {
        chordData = {
            bb: ['x 1 3 3 3 1'],
            b: ['x 2 4 4 4 2'],
            c: ['x 3 2 0 1 0'],
        };
        const song = makeSong('<verse><chord>Bb</chord><chord>B</chord></verse>');
        const first = renderWithProviders(<ChordSheet song={song} chordColor="#000000" useHNotation useSolfege={false} />);

        await vi.waitFor(() => expect(first.container.querySelectorAll('.chord-sheet-item')).toHaveLength(2));
        expect(Array.from(first.container.querySelectorAll('.chord-sheet-name')).map((el) => el.textContent)).toEqual(['B', 'H']);
        expect(chordInstances.map((instance) => instance.fingering)).toEqual(['x 1 3 3 3 1', 'x 2 4 4 4 2']);
        first.unmount();

        chordInstances = [];
        const second = renderWithProviders(
            <ChordSheet song={makeSong('<verse><chord>C</chord></verse>')} chordColor="#000000" useHNotation={false} useSolfege />,
        );
        await vi.waitFor(() => expect(second.container.querySelectorAll('.chord-sheet-item')).toHaveLength(1));
        expect(second.container.querySelector('.chord-sheet-name')?.textContent).toBe('Do');
        expect(chordInstances.map((instance) => instance.fingering)).toEqual(['x 3 2 0 1 0']);
    });

    it('renders nothing when the song has no chords with known fingerings', async () => {
        const song = makeSong('<verse><chord>Unknown</chord>Hello</verse>');
        const { container } = renderWithProviders(<ChordSheet song={song} chordColor="#000000" useHNotation={false} useSolfege={false} />);

        await vi.waitFor(() => expect(fetchJson).toHaveBeenCalled());
        expect(container.querySelector('.chord-sheet')).toBeNull();
    });

    it('renders nothing if loading chord data fails', async () => {
        fetchJson.mockRejectedValueOnce(new Error('network error'));
        const song = makeSong('<verse><chord>C</chord>Hello</verse>');
        const { container } = renderWithProviders(<ChordSheet song={song} chordColor="#000000" useHNotation={false} useSolfege={false} />);

        await vi.waitFor(() => expect(consoleErrorSpy).toHaveBeenCalled());
        expect(container.querySelector('.chord-sheet')).toBeNull();
    });
});
