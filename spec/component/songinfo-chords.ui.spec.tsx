import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

let ChordSelect: typeof import('../../src/component/songinfo-chords').ChordSelect;
let CapoChange: typeof import('../../src/component/songinfo-chords').CapoChange;
let getSongSetDetails = vi.fn();
let useHNotation = false;

describe('songinfo chord controls', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        getSongSetDetails = vi.fn();
        useHNotation = false;

        vi.doMock('../../src/set-db', () => ({
            SET_DB: { get_song_set_details: getSongSetDetails },
        }));
        vi.doMock('../../src/settings-store', () => ({
            useSetting: (key: string) => [key === 'use-h-notation' ? useHNotation : false, vi.fn()],
        }));
        vi.doMock('../../src/solfege-util', () => ({
            maybe_convert_solfege: (v: string) => v,
        }));
        vi.doMock('../../src/transpose', () => ({
            Transpose: class {
                keys = [
                    { name: 'C', major: {} },
                    { name: 'Am', minor: {} },
                    { name: 'D', hidden: true, major: {} },
                    { name: 'E', major: {} },
                    { name: 'B', major: {} },
                    { name: 'Bb', major: {} },
                ];
            },
        }));

        ({ ChordSelect, CapoChange } = await import('../../src/component/songinfo-chords'));
    });

    function mockTranspose(overrides: Record<string, any> = {}) {
        return {
            startKeyName: 'C',
            is_minor: false,
            song_capo: 0,
            update_key: vi.fn(),
            update_capo: vi.fn(),
            ...overrides,
        };
    }

    const song = { id: 1, title: 'Song' } as any;

    it('renders key options for a song with a known key and updates on select', () => {
        const transpose = mockTranspose();
        render(<ChordSelect song={song} transpose={transpose as any} />);
        expect(screen.getByText('Select Key')).toBeInTheDocument();
        const select = document.querySelector('select') as HTMLSelectElement;
        expect([...select.options].map((o) => o.textContent)).toEqual(['C (Original)', 'E', 'B', 'Bb']);
        expect(transpose.update_key).toHaveBeenCalledWith('C', undefined);
        fireEvent.change(select, { target: { value: 'E' } });
        expect(transpose.update_key).toHaveBeenCalledWith('E', true);
    });

    it('shows key options in H notation while keeping Western values', () => {
        useHNotation = true;
        const transpose = mockTranspose();
        render(<ChordSelect song={song} transpose={transpose as any} />);
        const select = document.querySelector('select') as HTMLSelectElement;
        expect([...select.options].map((o) => o.textContent)).toEqual(['C (Original)', 'E', 'H', 'B']);
        expect([...select.options].map((o) => o.value)).toEqual(['C', 'E', 'B', 'Bb']);
    });

    it('shows minor keys and semitone options when no key is known', () => {
        const transpose = mockTranspose({ startKeyName: undefined, is_minor: true });
        render(<ChordSelect song={song} transpose={transpose as any} />);
        expect(screen.getByText('Transpose by Semitones')).toBeInTheDocument();
        const select = document.querySelector('select') as HTMLSelectElement;
        expect(select.options.length).toBe(23);
        expect(select.options[0].textContent).toBe('-11');
        expect(transpose.update_key).toHaveBeenCalledWith(0, undefined);
        fireEvent.change(select, { target: { value: '3' } });
        expect(transpose.update_key).toHaveBeenCalledWith('3', true);
    });

    it('loads saved song key from a set', async () => {
        getSongSetDetails.mockResolvedValue({ song_key: 'E' });
        const transpose = mockTranspose();
        const set_switcher = { set_id: 7 } as any;
        render(<ChordSelect song={song} transpose={transpose as any} set_switcher={set_switcher} />);
        await waitFor(() => expect(transpose.update_key).toHaveBeenCalledWith('E', undefined));
        expect(getSongSetDetails).toHaveBeenCalledWith(7, 1);
    });

    it('shows capo values, loads saved capo, and saves changes', async () => {
        getSongSetDetails.mockResolvedValue({ capo: 2 });
        const transpose = mockTranspose({ song_capo: 3 });
        const set_switcher = { set_id: 9 } as any;
        render(<CapoChange song_id={42} transpose={transpose as any} set_switcher={set_switcher} />);
        expect(screen.getByText('Capo')).toBeInTheDocument();
        const select = document.querySelector('select') as HTMLSelectElement;
        await waitFor(() => expect(transpose.update_capo).toHaveBeenCalledWith(2, undefined));
        expect(getSongSetDetails).toHaveBeenCalledWith(9, 42);
        await waitFor(() => expect(select.value).toBe('2'));
        fireEvent.change(select, { target: { value: '4' } });
        expect(transpose.update_capo).toHaveBeenCalledWith(4, true);
    });

    it('opens the capo and key dropdowns when clicking anywhere in their boxes', () => {
        const transpose = mockTranspose();
        const key_view = render(<ChordSelect song={song} transpose={transpose as any} />);
        const key_select = screen.getByRole('combobox');
        const key_picker = vi.fn();
        Object.defineProperty(key_select, 'showPicker', { configurable: true, value: key_picker });
        fireEvent.click(screen.getByText('Select Key'));
        expect(key_picker).toHaveBeenCalledTimes(1);
        fireEvent.click(key_select.closest('.MuiNativeSelect-root')!);
        expect(key_picker).toHaveBeenCalledTimes(2);
        fireEvent.click(key_select);
        expect(key_picker).toHaveBeenCalledTimes(2);
        key_view.unmount();

        render(<CapoChange song_id={42} transpose={transpose as any} />);
        const capo_select = screen.getByRole('combobox');
        const capo_picker = vi.fn();
        Object.defineProperty(capo_select, 'showPicker', { configurable: true, value: capo_picker });
        fireEvent.click(screen.getByText('Capo'));
        expect(capo_picker).toHaveBeenCalledTimes(1);
        fireEvent.click(capo_select.closest('.MuiNativeSelect-root')!);
        expect(capo_picker).toHaveBeenCalledTimes(2);
        fireEvent.click(capo_select);
        expect(capo_picker).toHaveBeenCalledTimes(2);
    });

    it('handles missing set details safely', async () => {
        getSongSetDetails.mockResolvedValue(undefined);
        const transpose = mockTranspose({ song_capo: undefined });
        render(<CapoChange song_id={1} transpose={transpose as any} set_switcher={{ set_id: 1 } as any} />);
        expect(transpose.update_capo).toHaveBeenCalledWith(0, undefined);
        await waitFor(() => expect(getSongSetDetails).toHaveBeenCalled());
    });
});
