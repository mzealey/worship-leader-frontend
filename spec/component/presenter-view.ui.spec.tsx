import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Subject } from '../../src/observable';

let PresenterView: typeof import('../../src/component/presenter-view').PresenterView;
let presentation: any;
let presentationSubject: Subject<any>;
let castState: { supported: boolean; available: boolean; active: boolean };
let resizeCallback: (() => void) | undefined;
let presentationFontSize: number;
let setPresentationFontSizeMock: ReturnType<typeof vi.fn>;
let songxmlToDivsMock: ReturnType<typeof vi.fn>;
let formatSongxmlChordsMock: ReturnType<typeof vi.fn>;
let splitSongxmlChordsMock: ReturnType<typeof vi.fn>;
let showChordsInPresentation: boolean;
let showVersesSeparately: boolean;
let displayChords: boolean;
let chordColor: string;
let presentationChordColor: string;
let presentationBackgroundColor: string;
let presentationTextColor: string;
let showChordBoxes: boolean;
let simplifyChords: boolean;
let chordFontSize: number;
let presentationPosition: 'top' | 'middle';
let presentationMaxLines: number;
let presentationShowPartTitle: boolean;
let presentationBackgroundImage: string;
let presentationBackgroundType: 'color' | 'image';
let presentationBackgroundImageBrightness: number;
let presentationBackgroundImageBlur: number;
let presentationTextShadow: number;
let simplifySongxmlMock: ReturnType<typeof vi.fn>;
let actualGetSongSlides: typeof import('../../src/songxml-util').get_song_slides;

describe('PresenterView', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        presentationSubject = new Subject();
        presentation = {
            send_msg: vi.fn(),
            exit_cast_mode: vi.fn(),
            is_casting: () => true,
            enter_cast_mode: vi.fn(),
            subject: presentationSubject,
            is_dual: false,
        };
        castState = { supported: true, available: true, active: true };
        resizeCallback = undefined;
        presentationFontSize = 100;
        setPresentationFontSizeMock = vi.fn();
        showChordsInPresentation = false;
        showVersesSeparately = false;
        displayChords = true;
        chordColor = '#000000';
        presentationChordColor = '#C0C0C0';
        presentationBackgroundColor = '#000000';
        presentationTextColor = '#FFFFFF';
        showChordBoxes = false;
        simplifyChords = false;
        chordFontSize = 100;
        presentationPosition = 'middle';
        presentationMaxLines = 0;
        presentationShowPartTitle = false;
        presentationBackgroundImage = '';
        presentationBackgroundType = 'color';
        presentationBackgroundImageBrightness = 0;
        presentationBackgroundImageBlur = 0;
        presentationTextShadow = 0;
        songxmlToDivsMock = vi.fn().mockReturnValue('<div>songxml content</div>');
        formatSongxmlChordsMock = vi.fn((xml: string) => xml);
        splitSongxmlChordsMock = vi.fn((xml: string) => xml);
        actualGetSongSlides = (await vi.importActual<typeof import('../../src/songxml-util')>('../../src/songxml-util')).get_song_slides;
        simplifySongxmlMock = vi.fn((xml: string) => (xml ? xml.replace('Cmaj7', 'C') : xml));

        vi.doMock('../../src/settings-store', () => ({
            normalize_presentation_font_size: (value: number) => Math.min(400, Math.max(60, Math.round(value))),
            PRESENTATION_FONT_SIZE_MIN: 60,
            PRESENTATION_FONT_SIZE_MAX: 400,
            PRESENTATION_FONT_SIZE_STEP: 10,
            useSetting: (key: string) => {
                if (key === 'show-chords-in-presentation') return [showChordsInPresentation, vi.fn()];
                if (key === 'show-verses-separately') return [showVersesSeparately, vi.fn()];
                if (key === 'display-chords') return [displayChords, vi.fn()];
                if (key === 'chord-color') return [chordColor, vi.fn()];
                if (key === 'presentation-chord-color') return [presentationChordColor, vi.fn()];
                if (key === 'presentation-background-color') return [presentationBackgroundColor, vi.fn()];
                if (key === 'presentation-text-color') return [presentationTextColor, vi.fn()];
                if (key === 'show-chord-boxes') return [showChordBoxes, vi.fn()];
                if (key === 'simplify-chords') return [simplifyChords, vi.fn()];
                if (key === 'chord-font-size') return [chordFontSize, vi.fn()];
                if (key === 'presentation-font-size') return [presentationFontSize, setPresentationFontSizeMock];
                if (key === 'presentation-position') return [presentationPosition, vi.fn()];
                if (key === 'use-solfege') return [false, vi.fn()];
                if (key === 'use-h-notation') return [false, vi.fn()];
                if (key === 'presentation-max-lines') return [presentationMaxLines, vi.fn()];
                if (key === 'presentation-show-part-title') return [presentationShowPartTitle, vi.fn()];
                if (key === 'presentation-background-image') return [presentationBackgroundImage, vi.fn()];
                if (key === 'presentation-background-type') return [presentationBackgroundType, vi.fn()];
                if (key === 'presentation-background-image-brightness') return [presentationBackgroundImageBrightness, vi.fn()];
                if (key === 'presentation-background-image-blur') return [presentationBackgroundImageBlur, vi.fn()];
                if (key === 'presentation-text-shadow') return [presentationTextShadow, vi.fn()];
                return [false, vi.fn()];
            },
        }));

        vi.doMock('../../src/dual-present', () => ({
            get_presentation: vi.fn().mockResolvedValue(presentation),
            useCast: vi.fn((selector: (s: any) => any) => selector(castState)),
        }));
        vi.doMock('../../src/persistent-storage.es5', () => ({
            persistentStorage: {
                get: vi.fn(),
                set: vi.fn(),
                getObj: vi.fn(),
                setObj: vi.fn(),
            },
        }));
        vi.doMock('../../src/resize-watcher', () => ({
            on_resize: vi.fn((fn: () => void) => {
                resizeCallback = fn;
                return { unsubscribe: vi.fn() };
            }),
        }));
        vi.doMock('../../src/songxml-util', () => ({
            songxml_to_divs: songxmlToDivsMock,
            simplify_songxml_chords: simplifySongxmlMock,
            format_songxml_chords: formatSongxmlChordsMock,
            split_songxml_chords: splitSongxmlChordsMock,
            get_song_slides: actualGetSongSlides,
            format_html_chords: vi.fn(),
        }));
        vi.doMock('../../src/util', () => ({
            is_rtl: () => false,
            is_vertical_lang: (lang: string) => lang === 'mn-TR',
        }));
        vi.doMock('../../src/component/icons', () => ({
            Add: () => <svg data-testid="icon-add" />,
            Remove: () => <svg data-testid="icon-remove" />,
            ZoomIn: () => <svg data-testid="icon-zoom-in" />,
            ZoomOut: () => <svg data-testid="icon-zoom-out" />,
            BlankScreen: () => <svg data-testid="icon-blank" />,
            UnblankScreen: () => <svg data-testid="icon-unblank" />,
            ExitPresent: () => <svg data-testid="icon-exit" />,
            ScrollUp: () => <svg data-testid="icon-scroll-up" />,
            ScrollDown: () => <svg data-testid="icon-scroll-down" />,
            ScrollLeft: () => <svg data-testid="icon-scroll-left" />,
            ScrollRight: () => <svg data-testid="icon-scroll-right" />,
            PresentFullScreen: () => <svg data-testid="icon-fullscreen" />,
            PresentZoomIn: () => <svg data-testid="icon-zoom-in" />,
            PresentZoomOut: () => <svg data-testid="icon-zoom-out" />,
            PresentBlank: () => <svg data-testid="icon-blank" />,
            PresentUnBlank: () => <svg data-testid="icon-unblank" />,
            Prev: () => <svg data-testid="icon-prev" />,
            Next: () => <svg data-testid="icon-next" />,
            Tune: () => <svg data-testid="icon-tune" />,
            Close: () => <svg data-testid="icon-close" />,
            VerticalAlignTop: () => <svg data-testid="icon-top" />,
            VerticalAlignCenter: () => <svg data-testid="icon-middle" />,
            CastConnected: () => <svg data-testid="icon-cast-connected" />,
            ReloadSong: () => <svg data-testid="icon-reload" />,
            Palette: () => <svg data-testid="icon-palette" />,
            Image: () => <svg data-testid="icon-image" />,
            Upload: () => <svg data-testid="icon-upload" />,
            Delete: () => <svg data-testid="icon-delete" />,
        }));

        const mod = await import('../../src/component/presenter-view');
        PresenterView = mod.PresenterView;
    });

    it('returns null when cast not active', async () => {
        castState.active = false;
        const song = { id: 1, title: 'Test', lang: 'en', songxml: '<song/>' } as any;
        const { container } = render(<PresenterView song={song} />);
        await waitFor(() => expect(presentation).toBeDefined());
        expect(container.textContent).toBe('');
    });

    it('updates presentation size, responds to messages and controls, and cleans up', async () => {
        const song = { id: 1, title: 'Test', lang: 'en', songxml: '<song/>' } as any;
        const { unmount } = render(<PresenterView song={song} />);

        const iframe = await waitFor(() => {
            const el = document.querySelector('iframe') as HTMLIFrameElement;
            expect(el).not.toBeNull();
            return el;
        });
        // Ensure the mount effect has run and registered its resize callback.
        await waitFor(() => expect(resizeCallback).toBeTypeOf('function'));
        const container = document.querySelector('.iframe-container') as HTMLDivElement;
        Object.defineProperty(container, 'clientWidth', { configurable: true, value: 600 });
        Object.defineProperty(container, 'clientHeight', { configurable: true, value: 400 });
        Object.defineProperty(container, 'offsetHeight', { configurable: true, value: 420 });

        const fakeContentWindow = { postMessage: vi.fn() };
        Object.defineProperty(iframe, 'contentWindow', { configurable: true, value: fakeContentWindow });

        act(() => {
            resizeCallback?.();
        });
        expect(container.style.height).toBe('400px');

        act(() => {
            presentationSubject.next({ cast_size: { width: 800, height: 600 } });
        });
        expect(container.style.height).toBe('450px');
        expect(fakeContentWindow.postMessage).toHaveBeenCalledWith(JSON.stringify({ viewportWidth: 800, viewportHeight: 600 }), '*');
        expect(presentation.send_msg).toHaveBeenCalledWith(expect.objectContaining({ html: expect.stringContaining('songxml content') }));

        act(() => {
            fireEvent.load(iframe);
        });
        expect(fakeContentWindow.postMessage).toHaveBeenCalled();

        act(() => {
            window.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ height: 111 }), source: fakeContentWindow as any }));
        });
        expect(iframe.style.height).toBe('111px');

        act(() => {
            window.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ zoom: 2 }), source: fakeContentWindow as any }));
        });
        expect(presentation.send_msg).toHaveBeenCalledWith({ zoom: 2 });

        const sendCount = presentation.send_msg.mock.calls.length;
        act(() => {
            window.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ zoom: 3 }), source: window }));
        });
        expect(presentation.send_msg.mock.calls.length).toBe(sendCount);

        fireEvent.click(screen.getByTestId('icon-scroll-down').closest('button')!);
        fireEvent.click(screen.getByTestId('icon-scroll-up').closest('button')!);
        fireEvent.click(screen.getByTestId('icon-add').closest('button')!);
        fireEvent.click(screen.getByTestId('icon-remove').closest('button')!);
        expect(setPresentationFontSizeMock).toHaveBeenCalledWith(110);
        expect(setPresentationFontSizeMock).toHaveBeenCalledWith(90);
        fireEvent.click(screen.getByTestId('icon-blank').closest('button')!);
        const unblank_button = screen.getByTestId('icon-unblank').closest('button')!;
        expect(unblank_button).toHaveClass('MuiIconButton-colorPrimary');
        expect(unblank_button).not.toHaveClass('MuiIconButton-colorSecondary');
        expect(presentation.send_msg).toHaveBeenCalledWith(expect.objectContaining({ html: '' }));

        act(() => {
            fireEvent.mouseDown(container, { clientX: 100, clientY: 100 });
            fireEvent.mouseMove(document.body, { clientX: 90, clientY: 80 });
            fireEvent.mouseUp(document.body);
            fireEvent.scroll(container);
        });
        expect(presentation.send_msg).toHaveBeenCalled();

        act(() => {
            presentationSubject.next({ songxml_request: true });
        });
        expect(presentation.send_msg).toHaveBeenCalled();

        const exit_button = screen.getByTestId('icon-exit').closest('button')!;
        expect(exit_button).toHaveClass('MuiIconButton-colorPrimary');
        expect(exit_button).not.toHaveClass('MuiIconButton-colorSecondary');
        fireEvent.click(exit_button);
        expect(presentation.exit_cast_mode).toHaveBeenCalled();

        unmount();
    });

    it('supports vertical languages and font size bounds', async () => {
        presentationFontSize = 400;
        const song = { id: 2, title: 'Vertical', lang: 'mn-TR', songxml: '<song/>' } as any;
        const { unmount } = render(<PresenterView song={song} />);
        await screen.findByTestId('icon-scroll-left');
        expect((screen.getByTestId('icon-add').closest('button') as HTMLButtonElement).disabled).toBe(true);
        const container = document.querySelector('.iframe-container') as HTMLDivElement;
        const iframe = document.querySelector('iframe') as HTMLIFrameElement;
        Object.defineProperty(container, 'clientWidth', { configurable: true, value: 600 });
        Object.defineProperty(container, 'clientHeight', { configurable: true, value: 300 });
        Object.defineProperty(container, 'offsetHeight', { configurable: true, value: 315 });
        Object.defineProperty(iframe, 'contentWindow', { configurable: true, value: { postMessage: vi.fn() } });
        act(() => {
            resizeCallback?.();
        });
        presentation.send_msg.mockClear();
        container.scrollLeft = 100;
        fireEvent.click(screen.getByTestId('icon-scroll-left').closest('button')!);
        const left_scroll = presentation.send_msg.mock.calls.at(-1)?.[0] as { scrollX: number; scrollY: number };
        fireEvent.click(screen.getByTestId('icon-scroll-right').closest('button')!);
        const right_scroll = presentation.send_msg.mock.calls.at(-1)?.[0] as { scrollX: number; scrollY: number };
        expect(right_scroll.scrollX).toBeGreaterThan(left_scroll.scrollX);
        expect(left_scroll.scrollY).toBe(0);
        expect(right_scroll.scrollY).toBe(0);

        unmount();
        presentationFontSize = 60;
        render(<PresenterView song={{ ...song, id: 3 }} />);
        await screen.findByTestId('icon-scroll-left');
        expect((screen.getByTestId('icon-remove').closest('button') as HTMLButtonElement).disabled).toBe(true);

        // Blanking twice restores the song content
        const blankButton = screen.getByTestId('icon-blank').closest('button')!;
        fireEvent.click(blankButton);
        fireEvent.click(screen.getByTestId('icon-unblank').closest('button')!);
        expect(presentation.send_msg).toHaveBeenCalledWith(expect.objectContaining({ html: expect.stringContaining('songxml content') }));
        unmount();
    });

    it('splits verses in cast mode and navigates between sections', async () => {
        showVersesSeparately = true;
        const song = { id: 2, title: 'Split', lang: 'en', songxml: '<verse>One</verse><chorus>Two</chorus>' } as any;
        const { unmount } = render(<PresenterView song={song} />);

        await waitFor(() => expect(songxmlToDivsMock).toHaveBeenCalledWith('<verse>One</verse>', true, '#C0C0C0'));
        expect(screen.getByLabelText('Previous section')).toBeDisabled();
        expect(screen.getByLabelText('Next section')).not.toBeDisabled();

        fireEvent.click(screen.getByLabelText('Next section'));
        await waitFor(() => expect(songxmlToDivsMock).toHaveBeenLastCalledWith('<chorus>Two</chorus>', true, '#C0C0C0'));
        expect(screen.getByLabelText('Next section')).toBeDisabled();
        expect(screen.getByLabelText('Previous section')).not.toBeDisabled();

        const left = new KeyboardEvent('keydown', { bubbles: true, cancelable: true });
        Object.defineProperty(left, 'keyCode', { value: 37 });
        act(() => {
            document.body.dispatchEvent(left);
        });
        expect(left.defaultPrevented).toBe(true);
        await waitFor(() => expect(songxmlToDivsMock).toHaveBeenLastCalledWith('<verse>One</verse>', true, '#C0C0C0'));
        unmount();
    });

    it('opens presentation options from the cast controls', async () => {
        const song = { id: 4, title: 'Options', lang: 'en', songxml: '<verse>Hello</verse>' } as any;
        const { unmount } = render(<PresenterView song={song} />);

        fireEvent.click(await screen.findByLabelText('Presentation Options'));

        expect(await screen.findByRole('dialog')).toBeInTheDocument();
        expect(screen.getByText('Show chords in presentation')).toBeInTheDocument();
        expect(screen.getByTestId('presentation-preview')).toBeInTheDocument();
        unmount();
    });

    it('shows chords in cast presentation only when enabled', async () => {
        showChordsInPresentation = true;
        chordColor = '#112233';
        presentationChordColor = '#445566';
        presentationPosition = 'top';
        const song = { id: 3, title: 'Chords', lang: 'en', songxml: '<verse><chord>B&amp;</chord>Hello</verse>' } as any;
        formatSongxmlChordsMock.mockImplementation((xml: string) => xml.replace('B&amp;', 'B\u266D'));
        const { unmount } = render(<PresenterView song={song} />);

        await waitFor(() => expect(formatSongxmlChordsMock).toHaveBeenCalledWith(song.songxml, false, false));
        expect(songxmlToDivsMock).toHaveBeenCalledWith('<verse><chord>B\u266D</chord>Hello</verse>', false, '#445566');
        expect(presentation.send_msg).toHaveBeenCalledWith(
            expect.objectContaining({
                showChords: true,
                position: 'top',
                fontSize: 100,
                html: expect.not.stringContaining('B&amp;'),
            }),
        );
        unmount();
    });

    it('sends styling, chord box and simplified chord options to the display', async () => {
        showChordsInPresentation = true;
        simplifyChords = true;
        showChordBoxes = true;
        presentationBackgroundColor = '#112233';
        presentationTextColor = '#AABBCC';
        const song = { id: 5, title: 'Styled', lang: 'en', songxml: '<verse><chord>Cmaj7</chord>Hello</verse>' } as any;
        const { unmount } = render(<PresenterView song={song} />);

        await waitFor(() => expect(simplifySongxmlMock).toHaveBeenCalledWith(song.songxml));
        expect(songxmlToDivsMock).toHaveBeenCalledWith('<verse><chord>C</chord>Hello</verse>', false, '#C0C0C0');
        expect(presentation.send_msg).toHaveBeenCalledWith(
            expect.objectContaining({
                showChordBoxes: true,
                backgroundColor: '#112233',
                textColor: '#AABBCC',
            }),
        );
        unmount();
    });

    it('only sends the background image when image background type is selected', async () => {
        presentationBackgroundImage = 'https://example.com/bg.jpg';
        const song = { id: 7, title: 'Background', lang: 'en', songxml: '<verse>Hi</verse>' } as any;
        const color = render(<PresenterView song={song} />);
        await waitFor(() => expect(presentation.send_msg).toHaveBeenCalled());
        expect(presentation.send_msg).toHaveBeenCalledWith(expect.objectContaining({ backgroundImage: '', backgroundColor: presentationBackgroundColor }));
        const color_wrapper = document.querySelector('.presentation-preview-window') as HTMLElement;
        expect(color_wrapper.querySelector(':scope > .presentation-background')).not.toBeNull();
        expect(color_wrapper.style.getPropertyValue('--presentation-background-image')).toBe('none');
        color.unmount();
        presentation.send_msg.mockClear();

        presentationBackgroundType = 'image';
        const image = render(<PresenterView song={song} />);
        await waitFor(() =>
            expect(presentation.send_msg).toHaveBeenCalledWith(
                expect.objectContaining({ backgroundImage: 'https://example.com/bg.jpg', backgroundColor: 'transparent' }),
            ),
        );
        const image_wrapper = document.querySelector('.presentation-preview-window') as HTMLElement;
        expect(image_wrapper.style.getPropertyValue('--presentation-background-image')).toContain('https://example.com/bg.jpg');
        image.unmount();
    });

    it('paginates slides by max lines and sends section headings and styling', async () => {
        showChordsInPresentation = true;
        showVersesSeparately = true;
        presentationMaxLines = 2;
        presentationShowPartTitle = true;
        presentationBackgroundType = 'image';
        presentationBackgroundImage = 'https://example.com/bg.jpg';
        presentationBackgroundImageBrightness = -20;
        presentationBackgroundImageBlur = 5;
        presentationTextShadow = 4;
        const song = { id: 8, title: 'Slides', lang: 'en', songxml: '<verse>One<br />Two<br />Three</verse><chorus>Four<br />Five</chorus>' } as any;
        const { unmount } = render(<PresenterView song={song} />);

        await waitFor(() => expect(songxmlToDivsMock).toHaveBeenCalledWith('<verse>One<br />Two</verse>', true, '#C0C0C0'));
        expect(presentation.send_msg).toHaveBeenCalledWith(
            expect.objectContaining({
                backgroundImage: 'https://example.com/bg.jpg',
                backgroundImageBrightness: -20,
                backgroundImageBlur: 5,
                textShadow: 4,
                html: expect.stringContaining('Verse 1 (1/2)'),
            }),
        );

        fireEvent.click(screen.getByLabelText('Next section'));
        await waitFor(() => expect(songxmlToDivsMock).toHaveBeenLastCalledWith('<verse>Three</verse>', true, '#C0C0C0'));
        expect(presentation.send_msg).toHaveBeenCalledWith(expect.objectContaining({ html: expect.stringContaining('Verse 1 (2/2)') }));
        unmount();
    });
});
