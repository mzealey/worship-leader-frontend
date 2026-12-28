import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18nMock } from '../helpers/mocks/i18n';

let SheetMusicDisplay: typeof import('../../src/component/score').SheetMusicDisplay;
let abcInstance: any;
let allowInstrumentLoading: ((loading: boolean) => void) | undefined;
let setNoteCallback: ((noteId: string, isStart: boolean) => void) | undefined;
const abcRenderMock = vi.fn(() => Promise.resolve({ svg: '<svg></svg>', audio: { to: vi.fn() } }));
const ensureVisible = vi.fn();

const baseSong = {
    id: 1,
    title: 'Test Song',
    lang: 'en',
    songxml: '<song><verse>test</verse></song>',
    abc_files: [],
} as any;

const abcFile = {
    id: 10,
    type: 'abccache',
    abc: 'X:1\nT:Test\nK:C\nCDEF\n',
    path: '/test.abc',
} as any;

describe('SheetMusicDisplay', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        abcRenderMock.mockReset();
        abcRenderMock.mockResolvedValue({ svg: '<svg></svg>', audio: { to: vi.fn() } });
        vi.doMock('../../src/i18n', createI18nMock);

        vi.doMock('../../src/abc2svg', () => ({
            ABC: class {
                set_audio = vi.fn();
                toggle_playing = vi.fn();
                set_instrument = vi.fn();
                set_speed = vi.fn();
                reset_play_position = vi.fn();
                skip_to_previous_bar = vi.fn();
                abc_render = abcRenderMock;
                render = vi.fn((_abc: string, _el: HTMLElement, _opts: any, cb?: () => void) => {
                    if (cb) cb();
                });
                constructor(setNote: any, loading: any) {
                    setNoteCallback = setNote;
                    allowInstrumentLoading = loading;
                    // eslint-disable-next-line @typescript-eslint/no-this-alias
                    abcInstance = this;
                }
            },
        }));
        vi.doMock('../../src/feedback', () => ({
            file_feedback: vi.fn(),
            song_feedback: vi.fn(),
        }));
        vi.doMock('../../src/resize-watcher', () => ({
            on_resize: vi.fn(() => ({ unsubscribe: vi.fn() })),
        }));
        vi.doMock('../../src/util', async (importOriginal) => {
            const actual = await importOriginal<typeof import('../../src/util')>();
            return {
                ...actual,
                ensure_visible: ensureVisible,
            };
        });
        vi.doMock('../../src/component/songxml', () => ({
            SongXMLDisplay: () => <div data-testid="songxml-display" />,
        }));
        vi.doMock('../../src/component/icons', () => ({
            SymbolPlaySong: () => <svg data-testid="icon-play" />,
            PauseSong: () => <svg data-testid="icon-pause" />,
            Play: () => <svg data-testid="icon-play" />,
            Pause: () => <svg data-testid="icon-pause" />,
            RestartAlt: () => <svg data-testid="icon-restart" />,
            SkipPrevious: () => <svg data-testid="icon-skip-previous" />,
            Add: () => <svg data-testid="icon-add" />,
            Remove: () => <svg data-testid="icon-remove" />,
        }));

        const mod = await import('../../src/component/score');
        SheetMusicDisplay = mod.SheetMusicDisplay;
    });

    it('renders without crashing', () => {
        render(<SheetMusicDisplay song={baseSong} />);
        expect(document.body).toBeInTheDocument();
    });

    it('renders with abc file', () => {
        const { container } = render(<SheetMusicDisplay song={baseSong} abc_file={abcFile} />);
        expect(container).toBeTruthy();
    });

    it('renders in presentation mode', () => {
        const { container } = render(<SheetMusicDisplay song={baseSong} abc_file={abcFile} in_presentation={true} />);
        expect(container).toBeTruthy();
    });

    it('renders in print mode', () => {
        const { container } = render(<SheetMusicDisplay song={baseSong} abc_file={abcFile} is_printing={true} />);
        expect(container).toBeTruthy();
    });

    it('renders with transpose', () => {
        const transpose = {
            chord_index: () => 0,
            is_minor: false,
            get_total_delta: () => 0,
            convert_chord_line: vi.fn((s: string) => s),
            subscribe: vi.fn(() => ({ unsubscribe: vi.fn() })),
        };

        render(<SheetMusicDisplay song={baseSong} abc_file={abcFile} transpose={transpose as any} />);
        expect(document.body).toBeInTheDocument();
    });

    it('shows SongXMLDisplay when needsSongxml set', () => {
        render(<SheetMusicDisplay song={baseSong} abc_file={abcFile} />);
        // After render, needsSongxml is false by default, so SongXMLDisplay shouldn't show
        expect(document.querySelector('[data-testid="songxml-display"]')).toBeNull();
    });

    it('handles click to toggle play', () => {
        render(<SheetMusicDisplay song={baseSong} abc_file={abcFile} />);
        const container = document.querySelector('div');
        if (container) fireEvent.click(container);
    });

    it('handles context menu', () => {
        render(<SheetMusicDisplay song={baseSong} abc_file={abcFile} />);
        const container = document.querySelector('div');
        if (container) fireEvent.contextMenu(container);
    });

    it('shows an error and retries when rendering fails', async () => {
        abcRenderMock.mockRejectedValueOnce(new Error('abc failed'));
        const { container } = render(<SheetMusicDisplay song={baseSong} abc_file={abcFile} />);

        expect(await screen.findByText('Something went wrong. Please try again, or reload the app if the problem persists.')).toBeInTheDocument();
        expect(container.querySelector('.MuiCircularProgress-root')).toBeNull();

        fireEvent.click(screen.getByText('Retry'));

        await waitFor(() => expect(abcRenderMock).toHaveBeenCalledTimes(2));
        expect(container.querySelector('.MuiCircularProgress-root')).toBeNull();
        expect(screen.queryByText('Something went wrong. Please try again, or reload the app if the problem persists.')).toBeNull();
    });

    it('ignores stale render results and clears loading for the latest request', async () => {
        let resolveFirst!: (value: any) => void;
        let resolveSecond!: (value: any) => void;
        abcRenderMock
            .mockImplementationOnce(() => new Promise((resolve) => (resolveFirst = resolve)))
            .mockImplementationOnce(() => new Promise((resolve) => (resolveSecond = resolve)));

        const { rerender, container } = render(<SheetMusicDisplay song={baseSong} abc_file={abcFile} />);
        const firstFile = { ...abcFile, abc: 'X:1\nT:First\nK:C\nC\n' };
        rerender(<SheetMusicDisplay song={baseSong} abc_file={firstFile} />);

        await waitFor(() => expect(abcRenderMock).toHaveBeenCalledTimes(2));
        resolveSecond({ svg: '<svg data-testid="second"></svg>', audio: { to: vi.fn() } });
        await waitFor(() => expect(container.innerHTML).toContain('data-testid="second"'));
        expect(container.querySelector('.MuiCircularProgress-root')).toBeNull();

        resolveFirst({ svg: '<svg data-testid="first"></svg>', audio: { to: vi.fn() } });
        await Promise.resolve();
        expect(container.innerHTML).not.toContain('data-testid="first"');
    });

    it('clicks the play button and reports loading/note callbacks', async () => {
        abcRenderMock.mockResolvedValueOnce({ svg: '<svg><g><rect id="i7" /></g></svg>', audio: { to: vi.fn() } });
        const { container } = render(<SheetMusicDisplay song={baseSong} abc_file={abcFile} />);
        await waitFor(() => expect(abcRenderMock).toHaveBeenCalled());
        await waitFor(() => expect(container.querySelector('#i7')).not.toBeNull());

        fireEvent.click(screen.getByTestId('icon-play'));
        expect(abcInstance.toggle_playing).toHaveBeenCalledWith(true);
        expect(screen.getByTestId('icon-pause')).toBeInTheDocument();
        fireEvent.click(screen.getByTestId('icon-pause'));
        expect(abcInstance.toggle_playing).toHaveBeenCalledWith(false);

        act(() => {
            allowInstrumentLoading?.(true);
        });
        expect(container.querySelector('.MuiCircularProgress-root')).not.toBeNull();
        act(() => {
            allowInstrumentLoading?.(false);
        });
        await waitFor(() => expect(container.querySelector('.MuiCircularProgress-root')).toBeNull());

        act(() => {
            setNoteCallback?.('7', true);
        });
        expect((container.querySelector('#i7') as HTMLElement).style.fillOpacity).toBe('0.4');
        expect(ensureVisible).toHaveBeenCalled();
        act(() => {
            setNoteCallback?.('7', false);
        });
        expect((container.querySelector('#i7') as HTMLElement).style.fillOpacity).toBe('0');
    });

    it('handles touch long-press controls and transpose subscriptions', async () => {
        vi.useFakeTimers();
        let transposeCallback: (() => void) | undefined;
        const unsubscribe = vi.fn();
        let delta = 0;
        const transpose = {
            is_minor: false,
            get_total_delta: () => delta,
            subscribe: vi.fn((cb: () => void) => {
                transposeCallback = cb;
                return { unsubscribe };
            }),
        };
        const { container, unmount } = render(<SheetMusicDisplay song={baseSong} abc_file={abcFile} transpose={transpose as any} />);
        await act(async () => {
            await Promise.resolve();
        });
        const sheetBox = container.querySelector('.sheet-music')!;
        const touchStart = new Event('touchstart', { bubbles: true, cancelable: true });
        act(() => {
            sheetBox.dispatchEvent(touchStart);
        });
        await act(async () => {
            vi.advanceTimersByTime(1000);
        });
        expect(abcInstance.toggle_playing).toHaveBeenCalledWith(false);
        expect(abcInstance.toggle_playing).toHaveBeenCalledWith(true);
        expect(abcInstance.reset_play_position).toHaveBeenCalled();

        const secondTouchStart = new Event('touchstart', { bubbles: true, cancelable: true });
        act(() => {
            sheetBox.dispatchEvent(secondTouchStart);
            vi.advanceTimersByTime(1000);
        });
        const touchEnd = new Event('touchend', { bubbles: true, cancelable: true });
        act(() => {
            sheetBox.dispatchEvent(touchEnd);
        });

        const callsBefore = abcRenderMock.mock.calls.length;
        delta = 2;
        act(() => {
            transposeCallback?.();
        });
        await act(async () => {
            await Promise.resolve();
        });
        expect(abcRenderMock.mock.calls.length).toBeGreaterThan(callsBefore);
        expect(transpose.subscribe).toHaveBeenCalled();
        unmount();
        expect(unsubscribe).toHaveBeenCalled();
        vi.useRealTimers();
    });

    it('cancels the touch long-press when the finger moves or the touch is cancelled', async () => {
        vi.useFakeTimers();
        const { container, unmount } = render(<SheetMusicDisplay song={baseSong} abc_file={abcFile} />);
        try {
            await act(async () => {
                await Promise.resolve();
            });
            abcInstance.toggle_playing.mockClear();
            const sheetBox = container.querySelector('.sheet-music')!;

            fireEvent.touchStart(sheetBox, { touches: [{ clientX: 0, clientY: 0 }] });
            fireEvent.touchMove(sheetBox, { touches: [{ clientX: 30, clientY: 0 }] });
            act(() => {
                vi.advanceTimersByTime(1000);
            });
            expect(abcInstance.toggle_playing).not.toHaveBeenCalled();

            fireEvent.touchStart(sheetBox, { touches: [{ clientX: 0, clientY: 0 }] });
            fireEvent.touchCancel(sheetBox, { touches: [] });
            act(() => {
                vi.advanceTimersByTime(1000);
            });
            expect(abcInstance.toggle_playing).not.toHaveBeenCalled();
        } finally {
            unmount();
            vi.useRealTimers();
        }
    });

    it('shows beginning, previous bar and play controls at the top', async () => {
        render(<SheetMusicDisplay song={baseSong} abc_file={abcFile} />);
        await waitFor(() => expect(abcRenderMock).toHaveBeenCalled());

        const back = screen.getByRole('button', { name: 'Back to beginning' });
        const previous = screen.getByRole('button', { name: 'Previous bar' });
        const play = screen.getByRole('button', { name: 'Play' });
        expect(back).toBeInTheDocument();
        expect(previous).toBeInTheDocument();
        expect(play).toBeInTheDocument();

        fireEvent.click(previous);
        expect(abcInstance.skip_to_previous_bar).toHaveBeenCalled();

        fireEvent.click(back);
        expect(abcInstance.reset_play_position).toHaveBeenCalled();
        expect(abcInstance.toggle_playing).not.toHaveBeenCalledWith(true);

        fireEvent.click(play);
        expect(abcInstance.toggle_playing).toHaveBeenCalledWith(true);
        expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
    });

    it('uses the ABC tempo first, then song info, and resets per song or score', async () => {
        const song_with_tempo = { ...baseSong, info: [{ type: 'tempo', value: '90' }] };
        const abc_with_tempo = { ...abcFile, abc: 'X:1\nT:Test\nQ:1/4=100\nK:C\nCDEF\n' };
        const { rerender } = render(<SheetMusicDisplay song={song_with_tempo} abc_file={abc_with_tempo} />);
        const tempo_input = screen.getByRole('spinbutton', { name: 'Tempo' });
        await waitFor(() => expect(tempo_input).toHaveValue(100));

        rerender(<SheetMusicDisplay song={song_with_tempo} abc_file={abcFile} />);
        await waitFor(() => expect(tempo_input).toHaveValue(90));

        rerender(<SheetMusicDisplay song={baseSong} abc_file={abcFile} />);
        await waitFor(() => expect(tempo_input).toHaveValue(120));
    });

    it('adjusts playback speed with the tempo plus/minus buttons and input without persisting it', async () => {
        const set_item = vi.spyOn(Storage.prototype, 'setItem');
        const song_with_tempo = { ...baseSong, info: [{ type: 'tempo', value: '100' }] };
        render(<SheetMusicDisplay song={song_with_tempo} abc_file={abcFile} />);
        const tempo_input = screen.getByRole('spinbutton', { name: 'Tempo' });
        await waitFor(() => expect(tempo_input).toHaveValue(100));
        await waitFor(() => expect(abcInstance.set_speed).toHaveBeenLastCalledWith(1));

        fireEvent.click(screen.getByRole('button', { name: 'Increase tempo' }));
        await waitFor(() => expect(tempo_input).toHaveValue(105));
        await waitFor(() => expect(abcInstance.set_speed).toHaveBeenLastCalledWith(1.05));

        fireEvent.click(screen.getByRole('button', { name: 'Decrease tempo' }));
        await waitFor(() => expect(tempo_input).toHaveValue(100));
        await waitFor(() => expect(abcInstance.set_speed).toHaveBeenLastCalledWith(1));

        fireEvent.input(tempo_input, { target: { value: '120' } });
        await waitFor(() => expect(tempo_input).toHaveValue(120));
        await waitFor(() => expect(abcInstance.set_speed).toHaveBeenLastCalledWith(1.2));

        fireEvent.input(tempo_input, { target: { value: '999' } });
        fireEvent.blur(tempo_input);
        await waitFor(() => expect(tempo_input).toHaveValue(300));
        await waitFor(() => expect(abcInstance.set_speed).toHaveBeenLastCalledWith(3));
        expect(set_item).not.toHaveBeenCalled();
    });

    it('re-renders at screen width after leaving print mode', async () => {
        const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth');
        let sheet_width = 720;
        Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
            configurable: true,
            get(this: HTMLElement) {
                return this.classList?.contains('sheet-music') ? sheet_width : 0;
            },
        });
        try {
            const render_width = (index: number) => (abcRenderMock.mock.calls as unknown as Array<[{ width: number }]>)[index]?.[0]?.width;
            const { rerender } = render(<SheetMusicDisplay song={baseSong} abc_file={abcFile} />);
            await waitFor(() => expect(abcRenderMock).toHaveBeenCalledTimes(1));
            expect(render_width(0)).toBe(900);

            rerender(<SheetMusicDisplay song={baseSong} abc_file={abcFile} is_printing={true} />);
            await waitFor(() => expect(abcRenderMock).toHaveBeenCalledTimes(2));
            expect(render_width(1)).toBe(1000);

            // Simulate the print layout still being measured as print mode exits.
            sheet_width = 800;
            rerender(<SheetMusicDisplay song={baseSong} abc_file={abcFile} is_printing={false} />);
            sheet_width = 720;
            await waitFor(() => expect(abcRenderMock).toHaveBeenCalledTimes(3));
            expect(render_width(2)).toBe(900);
        } finally {
            if (original) Object.defineProperty(HTMLElement.prototype, 'offsetWidth', original);
            else delete (HTMLElement.prototype as unknown as { offsetWidth?: number }).offsetWidth;
        }
    });

    it('re-renders at screen width when print media ends after the print flag was cleared early', async () => {
        const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth');
        const sheet_width = 720;
        Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
            configurable: true,
            get(this: HTMLElement) {
                return this.classList?.contains('sheet-music') ? sheet_width : 0;
            },
        });
        const listeners = new Set<() => void>();
        const print_query = {
            matches: false,
            addEventListener: vi.fn((_event: string, callback: () => void) => listeners.add(callback)),
            removeEventListener: vi.fn((_event: string, callback: () => void) => listeners.delete(callback)),
        };
        vi.stubGlobal(
            'matchMedia',
            vi.fn((query: string) => (query === 'print' ? print_query : { matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
        );
        try {
            const render_width = (index: number) => (abcRenderMock.mock.calls as unknown as Array<[{ width: number }]>)[index]?.[0]?.width;
            const { rerender } = render(<SheetMusicDisplay song={baseSong} abc_file={abcFile} />);
            await waitFor(() => expect(abcRenderMock).toHaveBeenCalledTimes(1));
            expect(render_width(0)).toBe(900);

            print_query.matches = true;
            act(() => {
                for (const listener of listeners) listener();
            });
            await waitFor(() => expect(abcRenderMock).toHaveBeenCalledTimes(2));
            expect(render_width(1)).toBe(1000);

            // The app may clear is_printing before the browser exits print media.
            rerender(<SheetMusicDisplay song={baseSong} abc_file={abcFile} is_printing={false} />);
            await Promise.resolve();
            print_query.matches = false;
            act(() => {
                for (const listener of listeners) listener();
            });
            await waitFor(() => expect(abcRenderMock).toHaveBeenCalledTimes(3));
            expect(render_width(2)).toBe(900);
        } finally {
            vi.unstubAllGlobals();
            if (original) Object.defineProperty(HTMLElement.prototype, 'offsetWidth', original);
            else delete (HTMLElement.prototype as unknown as { offsetWidth?: number }).offsetWidth;
        }
    });

    it('re-renders after browser print events even without the app print flag', async () => {
        const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth');
        let sheet_width = 720;
        Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
            configurable: true,
            get(this: HTMLElement) {
                return this.classList?.contains('sheet-music') ? sheet_width : 0;
            },
        });
        try {
            const render_width = (index: number) => (abcRenderMock.mock.calls as unknown as Array<[{ width: number }]>)[index]?.[0]?.width;
            render(<SheetMusicDisplay song={baseSong} abc_file={abcFile} />);
            await waitFor(() => expect(abcRenderMock).toHaveBeenCalledTimes(1));
            expect(render_width(0)).toBe(900);

            act(() => {
                window.dispatchEvent(new Event('beforeprint'));
            });
            await waitFor(() => expect(abcRenderMock).toHaveBeenCalledTimes(2));
            expect(render_width(1)).toBe(1000);

            sheet_width = 800;
            act(() => {
                window.dispatchEvent(new Event('afterprint'));
            });
            sheet_width = 720;
            await waitFor(() => {
                const calls = abcRenderMock.mock.calls as unknown as Array<[{ width: number }]>;
                expect(calls.length).toBeGreaterThanOrEqual(3);
                expect(calls[calls.length - 1][0].width).toBe(900);
            });
        } finally {
            if (original) Object.defineProperty(HTMLElement.prototype, 'offsetWidth', original);
            else delete (HTMLElement.prototype as unknown as { offsetWidth?: number }).offsetWidth;
        }
    });

    it('renders the playback and tempo controls into a supplied player box', async () => {
        const target = document.createElement('div');
        document.body.appendChild(target);
        const { container } = render(<SheetMusicDisplay song={baseSong} abc_file={abcFile} controls_target={target} />);
        await waitFor(() => expect(target.querySelector('.score-play')).not.toBeNull());
        expect(container.querySelector('.score-play')).toBeNull();
        expect(target.querySelector('[aria-label="Play"]')).not.toBeNull();
        expect(target.querySelector('[aria-label="Tempo"]')).not.toBeNull();
        target.remove();
    });

    it('restarts from the beginning on a double tap and toggles playback on a single tap', async () => {
        vi.useFakeTimers();
        render(<SheetMusicDisplay song={baseSong} abc_file={abcFile} />);
        await act(async () => {
            await Promise.resolve();
        });
        const sheetBox = document.querySelector('.sheet-music')!;

        fireEvent.click(sheetBox);
        act(() => {
            vi.advanceTimersByTime(280);
        });
        expect(abcInstance.toggle_playing).toHaveBeenCalledWith(true);
        fireEvent.click(sheetBox);
        act(() => {
            vi.advanceTimersByTime(280);
        });
        expect(abcInstance.toggle_playing).toHaveBeenLastCalledWith(false);

        abcInstance.toggle_playing.mockClear();
        abcInstance.reset_play_position.mockClear();
        fireEvent.click(sheetBox);
        fireEvent.click(sheetBox);
        expect(abcInstance.reset_play_position).toHaveBeenCalledTimes(1);
        expect(abcInstance.toggle_playing).toHaveBeenNthCalledWith(1, false);
        expect(abcInstance.toggle_playing).toHaveBeenNthCalledWith(2, true);
        act(() => {
            vi.advanceTimersByTime(300);
        });
        // The second click of the double tap must not trigger a delayed single-click toggle.
        expect(abcInstance.toggle_playing).toHaveBeenCalledTimes(2);
        vi.useRealTimers();
    });
});
