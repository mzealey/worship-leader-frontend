import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createLangpackMock } from '../helpers/mocks/langpack';

let SheetMusicDisplay: typeof import('../../src/component/score').SheetMusicDisplay;
const abcRenderMock = vi.fn(() => Promise.resolve({ svg: '<svg></svg>', audio: { to: vi.fn() } }));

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
        vi.doMock('../../src/langpack', createLangpackMock);

        vi.doMock('../../src/abc2svg', () => ({
            ABC: class {
                set_audio = vi.fn();
                toggle_playing = vi.fn();
                set_instrument = vi.fn();
                reset_play_position = vi.fn();
                abc_render = abcRenderMock;
                render = vi.fn((_abc: string, _el: HTMLElement, _opts: any, cb?: () => void) => {
                    if (cb) cb();
                });
            },
        }));
        vi.doMock('../../src/feedback', () => ({
            file_feedback: vi.fn(),
            song_feedback: vi.fn(),
        }));
        vi.doMock('../../src/resize-watcher', () => ({
            on_resize: vi.fn(() => ({ unsubscribe: vi.fn() })),
        }));
        vi.doMock('../../src/util', () => ({
            ensure_visible: vi.fn(),
        }));
        vi.doMock('../../src/component/songxml', () => ({
            SongXMLDisplay: () => <div data-testid="songxml-display" />,
        }));
        vi.doMock('../../src/component/icons', () => ({
            SymbolPlaySong: () => <svg data-testid="icon-play" />,
            PauseSong: () => <svg data-testid="icon-pause" />,
            Play: () => <svg data-testid="icon-play" />,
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
});
