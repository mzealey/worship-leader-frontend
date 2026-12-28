import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18nMock } from '../helpers/mocks/i18n';
import { createUseDialogMock } from '../helpers/mocks/use-dialog';
import { renderWithProviders, renderWithRouter } from '../helpers/render';

type MockFn = ReturnType<typeof vi.fn<(...args: any[]) => any>>;

let DialogPresent: typeof import('../../src/component/songinfo-other').DialogPresent;
let SongRefreshBtn: typeof import('../../src/component/songinfo-other').SongRefreshBtn;
let SongPresentBtn: typeof import('../../src/component/songinfo-other').SongPresentBtn;
let SetPrevNext: typeof import('../../src/component/songinfo-other').SetPrevNext;
let SongPageSidebar: typeof import('../../src/component/songinfo-other').SongPageSidebar;
let SongsDisplay: typeof import('../../src/component/songinfo-other').SongsDisplay;
let MobileScroller: typeof import('../../src/component/songinfo-other').MobileScroller;

let castState = { supported: true, available: false, active: false };
let getPresentationImpl: () => Promise<any>;
let dbType = 'offline';
let getSongMock: MockFn;
let dbChangeCallback: (() => void) | undefined;
let dbChangeUnsubscribe: ReturnType<typeof vi.fn>;
let sideBySide = false;
let observeCopyright = false;
let showChordsInPresentation = false;
let showVersesSeparately = false;
let presentationPosition: 'top' | 'middle' = 'middle';
let presentationBackgroundColor = '#000000';
let presentationBackgroundImage = '';
let presentationBackgroundType: 'color' | 'image' = 'color';
let presentationBackgroundImageBrightness = 0;
let presentationBackgroundImageBlur = 0;
let presentationTextColor = '#FFFFFF';
let presentationFontSize = 100;
let debugPresentation = false;
let displayChords = false;
let autoScrollSpeed = 10;
let showChordSheet = false;
let chordColor = '#000000';
let useHNotation = false;
let useSolfege = false;
let canDoWorker = true;
let isRtl = false;
let isVertical = false;
let scrollToMock: ReturnType<typeof vi.fn>;
let getSetTitleMock: MockFn;
let songListContainer: any;
let pagePadding = { top: 0, bottom: 0 };
let exitCastModeMock: ReturnType<typeof vi.fn>;
let enterCastModeMock: ReturnType<typeof vi.fn>;
let enterExternalWindowModeMock: ReturnType<typeof vi.fn>;

const mockSong: any = {
    id: 1,
    lang: 'en',
    songxml: '<song><verse><chord>C</chord>Test</verse></song>',
    files: [{ type: 'abccache', id: 10 }],
    info: [{ type: 'tempo', value: '120' }],
};

function makeSwitcher(overrides: Record<string, any> = {}) {
    return {
        set_id: 1,
        position: () => 0,
        can_prev: () => true,
        can_next: () => true,
        move: vi.fn((offset: number) => 1 + offset),
        ...overrides,
    };
}

async function loadOther() {
    vi.resetModules();
    vi.clearAllMocks();
    castState = { supported: true, available: false, active: false };
    exitCastModeMock = vi.fn();
    enterCastModeMock = vi.fn();
    enterExternalWindowModeMock = vi.fn();
    const preset = {
        send_msg: vi.fn(),
        exit_cast_mode: exitCastModeMock,
        is_casting: () => false,
        enter_cast_mode: enterCastModeMock,
        enter_external_window_mode: enterExternalWindowModeMock,
        subject: { subscribe: vi.fn(() => ({ unsubscribe: vi.fn() })) },
    };
    getPresentationImpl = vi.fn(async () => preset);
    dbType = 'offline';
    getSongMock = vi.fn(async () => ({ id: 99, lang: 'tr', songxml: '<verse>Other</verse>' }));
    dbChangeCallback = undefined;
    dbChangeUnsubscribe = vi.fn();
    sideBySide = false;
    observeCopyright = false;
    showChordsInPresentation = false;
    showVersesSeparately = false;
    presentationPosition = 'middle';
    presentationBackgroundColor = '#000000';
    presentationBackgroundImage = '';
    presentationBackgroundType = 'color';
    presentationBackgroundImageBrightness = 0;
    presentationBackgroundImageBlur = 0;
    presentationTextColor = '#FFFFFF';
    presentationFontSize = 100;
    debugPresentation = false;
    displayChords = false;
    autoScrollSpeed = 10;
    showChordSheet = false;
    chordColor = '#000000';
    useHNotation = false;
    useSolfege = false;
    canDoWorker = true;
    isRtl = false;
    isVertical = false;
    scrollToMock = vi.fn();
    getSetTitleMock = vi.fn(async () => 'My Set');
    songListContainer = undefined;
    pagePadding = { top: 0, bottom: 0 };

    vi.doMock('../../src/event-socket', () => ({
        eventSocket: { add_queue: () => vi.fn() },
    }));
    vi.doMock('../../src/abc2svg', () => ({ can_do_worker: () => canDoWorker }));
    vi.doMock('../../src/db-search', () => ({
        useSearchStore: Object.assign(
            vi.fn(() => ({ filters: {}, tags: {}, sources: {} })),
            { getState: vi.fn(() => ({})) },
        ),
    }));
    vi.doMock('../../src/i18n', createI18nMock);
    vi.doMock('../../src/favourite-db', () => ({
        FAVOURITE_DB: { get_favourite: () => null },
        useFavouriteVersion: vi.fn(),
    }));
    vi.doMock('../../src/settings-store', () => ({
        useSetting: (key: string) => {
            if (key === 'sidebyside') return [sideBySide, vi.fn()];
            if (key === 'observe-copyright') return [observeCopyright, vi.fn()];
            if (key === 'show-chords-in-presentation') return [showChordsInPresentation, vi.fn()];
            if (key === 'show-verses-separately') return [showVersesSeparately, vi.fn()];
            if (key === 'presentation-position') return [presentationPosition, vi.fn()];
            if (key === 'presentation-background-color') return [presentationBackgroundColor, vi.fn()];
            if (key === 'presentation-background-image') return [presentationBackgroundImage, vi.fn()];
            if (key === 'presentation-background-type') return [presentationBackgroundType, vi.fn()];
            if (key === 'presentation-background-image-brightness') return [presentationBackgroundImageBrightness, vi.fn()];
            if (key === 'presentation-background-image-blur') return [presentationBackgroundImageBlur, vi.fn()];
            if (key === 'presentation-text-color') return [presentationTextColor, vi.fn()];
            if (key === 'presentation-font-size') return [presentationFontSize, vi.fn()];
            if (key === 'display-chords') return [displayChords, vi.fn()];
            if (key === 'show-chord-sheet') return [showChordSheet, vi.fn()];
            if (key === 'chord-color') return [chordColor, vi.fn()];
            if (key === 'use-h-notation') return [useHNotation, vi.fn()];
            if (key === 'use-solfege') return [useSolfege, vi.fn()];
            if (key === 'auto-scroll-speed') return [autoScrollSpeed, vi.fn()];
            return [false, vi.fn()];
        },
    }));
    vi.doMock('../../src/transpose-details', () => ({
        TransposeDetails: class {
            subscribe = vi.fn(() => ({ unsubscribe: vi.fn() }));
        },
    }));
    vi.doMock('../../src/transpose', () => ({
        Transpose: class {
            keys = [];
            getNewChord = () => 'C';
        },
    }));
    vi.doMock('../../src/db', () => ({
        DB: Promise.resolve({
            type: () => dbType,
            get_song: (...args: any[]) => getSongMock(...args),
            get_version_string: () => '1.0',
        }),
        DB_AVAILABLE: Promise.resolve({ type: () => dbType }),
        on_db_languages_update: { subscribe: vi.fn(() => ({ unsubscribe: vi.fn() })) },
        on_db_change: {
            subscribe: vi.fn((cb: () => void) => {
                dbChangeCallback = cb;
                return { unsubscribe: dbChangeUnsubscribe };
            }),
        },
    }));
    vi.doMock('../../src/meta-db', () => ({
        get_meta_db: () => Promise.resolve({ tags: {}, tag_mappings: {}, tag_groups: {} }),
    }));
    vi.doMock('../../src/set-db', () => ({
        SET_DB: {
            get_set_title: (...args: any[]) => getSetTitleMock(...args),
            get_song_ids: vi.fn(async () => [1, 2, 3]),
        },
        on_set_db_update: { subscribe: vi.fn(() => ({ unsubscribe: vi.fn() })) },
    }));
    vi.doMock('../../src/set-switcher', () => ({
        SetSwitcher: class {
            set_id = 1;
            position = () => 0;
            can_prev = () => true;
            can_next = () => true;
            move = vi.fn((offset: number) => 1 + offset);
        },
    }));
    vi.doMock('../../src/util', () => ({
        is_rtl: () => isRtl,
        is_vertical_lang: () => isVertical,
        scroll_to: scrollToMock,
        ensure_visible: vi.fn(),
        format_string: (s: string, ...args: string[]) => {
            let i = 0;
            return s.replace(/\{[0-9]+\}/g, () => args[i++] ?? '');
        },
        get_youtube_id: () => '',
    }));
    vi.doMock('../../src/file-download-utils', () => ({
        try_window_open_download: vi.fn(),
        get_downloaded_file: vi.fn(),
        is_local_url_allowed: () => false,
    }));
    vi.doMock('../../src/search', () => ({ set_search_text: vi.fn() }));
    vi.doMock('../../src/filter-sources', () => ({ toggle_filter_source: vi.fn() }));
    vi.doMock('../../src/persistent-storage.es5', () => ({
        persistentStorage: { get: vi.fn(), set: vi.fn(), getObj: () => false, setObj: vi.fn() },
    }));
    vi.doMock('../../src/globals', () => ({
        API_HOST: '',
        DEBUG: false,
        match_media_watcher: () => ({ unsubscribe: vi.fn() }),
    }));
    vi.doMock('../../src/solfege-util', () => ({ maybe_convert_solfege: (s: string) => s }));
    vi.doMock('../../src/song-utils', () => ({ get_text_title: () => 'Song Title' }));
    vi.doMock('../../src/use-dialog', createUseDialogMock);
    vi.doMock('../../src/page-padding', () => ({
        usePagePadding: vi.fn((sel: (s: any) => any) => sel(pagePadding)),
    }));
    vi.doMock('../../src/component/basic', () => ({
        DialogTitleWithClose: ({ children, handleClose }: any) => (
            <div data-testid="dialog-title">
                {children}
                <button data-testid="dialog-close" onClick={handleClose}>
                    X
                </button>
            </div>
        ),
        ImageButton: ({ children, onClick, icon: IconComponent, iconColor, className, variant, color, ...rest }: any) => (
            <button
                data-testid="image-button"
                onClick={onClick}
                className={[className, iconColor && `icon-color-${iconColor}`].filter(Boolean).join(' ')}
                data-variant={variant}
                data-color={color}
                {...rest}
            >
                {IconComponent ? <IconComponent /> : null}
                {children}
            </button>
        ),
        DropDownIcon: () => <div />,
    }));
    vi.doMock('../../src/component/presenter-view', () => ({
        PresenterView: ({ song }: any) => <div data-testid="presenter-view" data-song={song?.id ?? ''} />,
    }));
    vi.doMock('../../src/component/score', () => ({
        SheetMusicDisplay: ({ song, is_printing, in_presentation }: any) => (
            <div data-testid="sheet-music" data-song={song?.id ?? ''} data-printing={is_printing ? '1' : '0'} data-presentation={in_presentation ? '1' : '0'} />
        ),
    }));
    vi.doMock('../../src/component/search-area', () => ({ SearchArea: () => <div data-testid="search-area" /> }));
    vi.doMock('../../src/component/song-list', () => ({
        SongList: ({ active_song_id, container }: any) => {
            songListContainer = container;
            return <div data-testid="song-list" data-active={active_song_id} />;
        },
        SongListLink: () => <div />,
        TextDirection: ({ children }: any) => <span>{children}</span>,
    }));
    vi.doMock('../../src/component/songinfo-chords', () => ({
        CapoChange: ({ song_id, set_switcher, transpose }: any) => (
            <div data-testid="capo-change" data-song={song_id} data-set={set_switcher ? '1' : '0'} data-transpose={transpose ? '1' : '0'} />
        ),
        ChordSelect: ({ song, set_switcher, transpose }: any) => (
            <div data-testid="chord-select" data-song={song?.id ?? ''} data-set={set_switcher ? '1' : '0'} data-transpose={transpose ? '1' : '0'} />
        ),
    }));
    vi.doMock('../../src/component/songinfo-sidebar', () => ({
        PrintCapoDisplay: ({ transpose }: any) => <div data-testid="print-capo" data-transpose={!!transpose} />,
        SongTopInfoSection: ({ song }: any) => <div data-testid="song-top-info" data-song-id={song?.id ?? ''} />,
        FavouriteButton: () => <div data-testid="favourite-btn" />,
        SongInfoSide: () => <div data-testid="song-info-side" />,
    }));
    vi.doMock('../../src/component/songxml', () => ({
        SongXMLDisplay: ({ song, transpose, is_printing, no_chords, no_chord_sheet, in_presentation }: any) => {
            const sections = Array.from(String(song?.songxml ?? '').matchAll(/<(verse|chorus|bridge|prechorus)\b[^>]*>([\s\S]*?)<\/\1>/gi));
            return (
                <div
                    data-testid="songxml"
                    data-song={song?.id ?? ''}
                    data-songxml={song?.songxml ?? ''}
                    data-transpose={transpose ? '1' : '0'}
                    data-printing={is_printing ? '1' : '0'}
                    data-no-chords={no_chords ? '1' : '0'}
                    data-no-chord-sheet={no_chord_sheet ? '1' : '0'}
                    data-presentation={in_presentation ? '1' : '0'}
                >
                    <div className={isVertical ? 'songxml vertical-lr vertical-lr-scroll' : 'songxml'}>
                        {sections.map((match, index) => (
                            <div key={index} className={match[1].toLowerCase()}>
                                {match[2]}
                            </div>
                        ))}
                    </div>
                </div>
            );
        },
    }));
    vi.doMock('../../src/component/chord-sheet', () => ({
        ChordSheet: ({ song, transpose, chordColor: color, useHNotation: h, useSolfege: solfege }: any) => (
            <div
                data-testid="chord-sheet"
                data-song={song?.id ?? ''}
                data-transpose={transpose ? '1' : '0'}
                data-color={color}
                data-h={h ? '1' : '0'}
                data-solfege={solfege ? '1' : '0'}
            />
        ),
    }));
    vi.doMock('../../src/component/theme', () => ({ Theme: ({ children }: any) => <>{children}</> }));
    vi.doMock('../../src/dual-present', () => ({
        get_presentation: () => getPresentationImpl(),
        useCast: (selector: (state: any) => any) => selector(castState),
        get DEBUG_PRESENTATION() {
            return debugPresentation;
        },
    }));
    vi.doMock('../../src/component/router-link', () => ({
        Link: ({ to, children, ...props }: any) => (
            <a href={to} {...props}>
                {children}
            </a>
        ),
    }));
    vi.doMock('../../src/component/icons', () => {
        const icon = (name: string) => () => <svg data-testid={`icon-${name}`} />;
        return {
            PresentFullScreen: icon('present-fullscreen'),
            PresentCast: icon('present-cast'),
            Present: icon('present'),
            ExitPresent: icon('exit-present'),
            ReloadSong: icon('reload'),
            Prev: icon('prev'),
            Next: icon('next'),
            Play: icon('play'),
            Pause: icon('pause'),
            Close: icon('close'),
            SwapSec: icon('swap'),
            SymbolHasChord: icon('chord'),
            SymbolHasSheet: icon('sheet'),
            SymbolHasMP3: icon('mp3'),
            Details: icon('details'),
            Video: icon('video'),
            Logo: icon('logo'),
            _logo_width: 100,
            _logo_height: 100,
        };
    });

    const mod = await import('../../src/component/songinfo-other');
    DialogPresent = mod.DialogPresent;
    SongRefreshBtn = mod.SongRefreshBtn;
    SongPresentBtn = mod.SongPresentBtn;
    SetPrevNext = mod.SetPrevNext;
    SongPageSidebar = mod.SongPageSidebar;
    SongsDisplay = mod.SongsDisplay;
    MobileScroller = mod.MobileScroller;
}

describe('songinfo-other extended', () => {
    beforeEach(async () => {
        await loadOther();
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
        document.documentElement.classList.remove('presentation-active');
    });

    describe('SongPresentBtn', () => {
        it('opens the dialog when casting is available', () => {
            castState = { supported: true, available: true, active: false };
            const showDialog = vi.fn();
            const enter = vi.fn();
            renderWithProviders(<SongPresentBtn show_dialog={showDialog} enter_single_presentor_mode={enter} />);
            fireEvent.click(screen.getByText('Present'));
            expect(showDialog).toHaveBeenCalledTimes(1);
            expect(enter).not.toHaveBeenCalled();
        });

        it('exits casting when already casting', async () => {
            castState = { supported: true, available: true, active: true };
            getPresentationImpl = async () => ({
                is_casting: () => true,
                exit_cast_mode: exitCastModeMock,
                enter_cast_mode: enterCastModeMock,
                send_msg: vi.fn(),
                subject: { subscribe: vi.fn(() => ({ unsubscribe: vi.fn() })) },
            });
            const showDialog = vi.fn();
            const enter = vi.fn();
            renderWithProviders(<SongPresentBtn show_dialog={showDialog} enter_single_presentor_mode={enter} />);
            await waitFor(() => expect(screen.getByTestId('icon-exit-present')).toBeInTheDocument());
            fireEvent.click(screen.getByText('Present'));
            expect(exitCastModeMock).toHaveBeenCalledTimes(1);
            expect(showDialog).not.toHaveBeenCalled();
            expect(enter).not.toHaveBeenCalled();
        });

        it('highlights the present icon when a second screen is available', () => {
            castState = { supported: true, available: true, active: false };
            renderWithProviders(<SongPresentBtn show_dialog={vi.fn()} enter_single_presentor_mode={vi.fn()} />);
            expect(screen.getByTestId('image-button')).toHaveClass('icon-color-primary');
        });

        it('uses primary styling instead of the yellow secondary colour while casting', async () => {
            castState = { supported: true, available: true, active: true };
            getPresentationImpl = async () => ({
                is_casting: () => true,
                exit_cast_mode: exitCastModeMock,
                enter_cast_mode: enterCastModeMock,
                send_msg: vi.fn(),
                subject: { subscribe: vi.fn(() => ({ unsubscribe: vi.fn() })) },
            });
            renderWithProviders(<SongPresentBtn show_dialog={vi.fn()} enter_single_presentor_mode={vi.fn()} />);
            await waitFor(() => expect(screen.getByTestId('icon-exit-present')).toBeInTheDocument());
            const button = screen.getByTestId('image-button');
            expect(button).toHaveAttribute('data-variant', 'contained');
            expect(button).toHaveAttribute('data-color', 'primary');
        });

        it('opens the device chooser in local dev even without a cast screen', () => {
            debugPresentation = true;
            castState = { supported: true, available: false, active: false };
            const showDialog = vi.fn();
            renderWithProviders(<SongPresentBtn show_dialog={showDialog} enter_single_presentor_mode={vi.fn()} />);
            fireEvent.click(screen.getByTestId('image-button'));
            expect(showDialog).toHaveBeenCalledTimes(1);
        });

        it('enters single presentation when the presentation promise is still pending', () => {
            getPresentationImpl = () => new Promise(() => {});
            const enter = vi.fn();
            renderWithProviders(<SongPresentBtn show_dialog={vi.fn()} enter_single_presentor_mode={enter} />);
            fireEvent.click(screen.getByText('Present'));
            expect(enter).toHaveBeenCalledTimes(1);
        });

        it('automatically enters single presentation when auto_present is set', async () => {
            castState = { supported: true, available: false, active: false };
            const enter = vi.fn();
            const showDialog = vi.fn();
            renderWithProviders(<SongPresentBtn show_dialog={showDialog} enter_single_presentor_mode={enter} auto_present song_ready />);

            await waitFor(() => expect(enter).toHaveBeenCalledTimes(1));
            expect(showDialog).not.toHaveBeenCalled();
        });

        it('shows the presentation dialog when auto_present is set and casting is available', async () => {
            castState = { supported: true, available: true, active: false };
            const enter = vi.fn();
            const showDialog = vi.fn();
            renderWithProviders(<SongPresentBtn show_dialog={showDialog} enter_single_presentor_mode={enter} auto_present song_ready />);

            await waitFor(() => expect(showDialog).toHaveBeenCalledTimes(1));
            expect(enter).not.toHaveBeenCalled();
        });
    });

    describe('DialogPresent', () => {
        it('renders only the local monitor while presentation discovery is pending', () => {
            getPresentationImpl = () => new Promise(() => {});
            renderWithProviders(<DialogPresent enter_single_presentor_mode={vi.fn()} />);
            expect(screen.getByText('This monitor')).toBeInTheDocument();
            expect(screen.queryByText('Second monitor or wireless screen')).toBeNull();
        });

        it('starts cast mode on the second monitor option', async () => {
            renderWithProviders(<DialogPresent enter_single_presentor_mode={vi.fn()} />);
            const second = await screen.findByText('Second monitor or wireless screen');
            fireEvent.click(second);
            expect(enterCastModeMock).toHaveBeenCalledTimes(1);
        });

        it('opens an external presenter window', async () => {
            renderWithProviders(<DialogPresent enter_single_presentor_mode={vi.fn()} />);
            const external = await screen.findByText('External window');
            fireEvent.click(external);
            expect(enterExternalWindowModeMock).toHaveBeenCalledTimes(1);
        });

        it('notifies the parent when closed so it can be reopened', () => {
            const onClose = vi.fn();
            renderWithProviders(<DialogPresent enter_single_presentor_mode={vi.fn()} onClose={onClose} />);
            fireEvent.click(screen.getByText('Cancel'));
            expect(onClose).toHaveBeenCalledTimes(1);
        });
    });

    describe('SongRefreshBtn', () => {
        it('reacts to database type changes and unsubscribes on unmount', async () => {
            const { container, unmount } = renderWithProviders(<SongRefreshBtn onClick={vi.fn()} />);
            await screen.findByText('Refresh Song');

            dbType = 'online';
            act(() => {
                dbChangeCallback?.();
            });
            await waitFor(() => expect(container.textContent).toBe(''));

            dbType = 'offline';
            act(() => {
                dbChangeCallback?.();
            });
            await waitFor(() => expect(screen.getByText('Refresh Song')).toBeInTheDocument());

            unmount();
            expect(dbChangeUnsubscribe).toHaveBeenCalledTimes(1);
        });
    });

    describe('SetPrevNext', () => {
        it('hides navigation buttons at the edges and reflects position', async () => {
            const switcher = makeSwitcher({
                position: () => -1,
                can_prev: () => false,
                can_next: () => false,
            });
            renderWithRouter(<SetPrevNext song_id={1} set_switcher={switcher as any} />);

            await screen.findByLabelText('Previous');
            expect((screen.getByLabelText('Previous').closest('.set-prev-next-btn') as HTMLElement).style.visibility).toBe('hidden');
            expect((screen.getByLabelText('Next').closest('.set-prev-next-btn') as HTMLElement).style.visibility).toBe('hidden');
            expect(screen.getByText(/Set:/).textContent).not.toContain('(');
            await waitFor(() => expect(screen.getByText(/Set:/).textContent).toContain('My Set'));
            expect(getSetTitleMock).toHaveBeenCalledWith(1);
        });

        it('shows position when present with visible prev and hidden next', async () => {
            const switcher = makeSwitcher({
                position: () => 2,
                can_prev: () => true,
                can_next: () => false,
            });
            renderWithRouter(<SetPrevNext song_id={1} set_switcher={switcher as any} />);
            await waitFor(() => expect(screen.getByText(/Set:/).textContent).toContain('(3)'));
            expect((screen.getByLabelText('Previous').closest('.set-prev-next-btn') as HTMLElement).style.visibility).toBe('visible');
            expect((screen.getByLabelText('Next').closest('.set-prev-next-btn') as HTMLElement).style.visibility).toBe('hidden');
        });
    });

    describe('SongPageSidebar', () => {
        it('passes the sidebar element to the song list and applies padding', () => {
            pagePadding = { top: 10, bottom: 15 };
            renderWithProviders(<SongPageSidebar active_song_id={5} />);
            expect(screen.getByTestId('search-area')).toBeInTheDocument();
            expect(screen.getByTestId('song-list')).toHaveAttribute('data-active', '5');
            expect(songListContainer).toBeInstanceOf(HTMLDivElement);
            expect((screen.getByTestId('song-list').closest('.songinfo-sidebar') as HTMLElement).style.height).toContain('25px');
        });
    });

    describe('SongsDisplay', () => {
        it('switches between lyrics and sheet music tabs and side-by-side panel', async () => {
            sideBySide = true;
            renderWithProviders(<SongsDisplay song={mockSong} related_songs={[{ id: 2, lang: 'tr' } as any]} update_item_refs={vi.fn()} />);
            expect(screen.getByTestId('songxml')).toBeInTheDocument();
            await waitFor(() => expect(screen.getAllByTestId('songxml')).toHaveLength(2));
            const songxmls = screen.getAllByTestId('songxml');
            expect(songxmls[0]).toHaveAttribute('data-no-chords', '0');
            expect(songxmls[1]).toHaveAttribute('data-no-chords', '1');

            const sheet_tab = screen.getByRole('tab', { name: 'Sheet Music' });
            const lyrics_tab = screen.getByRole('tab', { name: 'Lyrics and Chords' });
            expect(sheet_tab.querySelector('svg')).toBeInTheDocument();
            expect(lyrics_tab.querySelector('svg')).toBeInTheDocument();

            fireEvent.click(sheet_tab);
            expect(screen.getByTestId('sheet-music')).toBeInTheDocument();
            expect(screen.queryAllByTestId('songxml')).toHaveLength(0);
            expect(document.querySelector('.sidebyside-panel')).toBeNull();

            fireEvent.click(lyrics_tab);
            await waitFor(() => expect(screen.getAllByTestId('songxml')).toHaveLength(2));
        });

        it('spans the chord and capo controls across both side-by-side translations', async () => {
            sideBySide = true;
            displayChords = true;
            renderWithProviders(
                <SongsDisplay song={mockSong} related_songs={[{ id: 2, lang: 'tr' } as any]} transpose={{ id: 1 } as any} update_item_refs={vi.fn()} />,
            );
            await waitFor(() => expect(screen.getAllByTestId('songxml')).toHaveLength(2));

            const top = document.querySelector('.sidebyside-top');
            expect(top).toBeInTheDocument();
            expect(top?.querySelector('.song-controls-buttons')).toBeInTheDocument();
            expect(top?.querySelector('[data-testid="capo-change"]')).toBeInTheDocument();
            expect(top?.querySelector('[data-testid="chord-select"]')).toBeInTheDocument();
            expect(document.querySelector('.song-controls .song-controls-buttons')).toBeNull();
        });

        it('hides capo and key controls when chord display is disabled', async () => {
            displayChords = false;
            const first = renderWithProviders(<SongsDisplay song={mockSong} transpose={{ id: 1 } as any} update_item_refs={vi.fn()} />);
            expect(screen.queryByTestId('capo-change')).toBeNull();
            expect(screen.queryByTestId('chord-select')).toBeNull();
            expect(screen.queryByTestId('print-capo')).toBeNull();
            expect(screen.getByRole('button', { name: 'Auto-scroll' })).toBeInTheDocument();
            first.unmount();

            sideBySide = true;
            renderWithProviders(
                <SongsDisplay song={mockSong} related_songs={[{ id: 2, lang: 'tr' } as any]} transpose={{ id: 1 } as any} update_item_refs={vi.fn()} />,
            );
            await waitFor(() => expect(screen.getAllByTestId('songxml')).toHaveLength(2));
            const top = document.querySelector('.sidebyside-top') as HTMLElement;
            expect(top).toBeInTheDocument();
            expect(within(top).getByRole('button', { name: 'Auto-scroll' })).toBeInTheDocument();
            expect(screen.queryByTestId('capo-change')).toBeNull();
            expect(screen.queryByTestId('chord-select')).toBeNull();
        });

        it('renders one shared chord fingering sheet across both side-by-side translations', async () => {
            sideBySide = true;
            showChordSheet = true;
            displayChords = true;
            chordColor = '#123456';
            useHNotation = true;
            useSolfege = true;

            renderWithProviders(
                <SongsDisplay song={mockSong} related_songs={[{ id: 2, lang: 'tr' } as any]} transpose={{ id: 1 } as any} update_item_refs={vi.fn()} />,
            );
            await waitFor(() => expect(document.querySelectorAll('[data-testid="chord-sheet"]')).toHaveLength(1));

            const top = document.querySelector('.sidebyside-top');
            const sheet = top?.querySelector('[data-testid="chord-sheet"]');
            expect(top).toBeInTheDocument();
            expect(sheet).toBeInTheDocument();
            expect(sheet).toHaveAttribute('data-song', '1');
            expect(sheet).toHaveAttribute('data-color', '#123456');
            expect(sheet).toHaveAttribute('data-h', '1');
            expect(sheet).toHaveAttribute('data-solfege', '1');
            expect(sheet?.closest('.song-controls')).toBeNull();
            expect(screen.getAllByTestId('songxml')[0]).toHaveAttribute('data-no-chord-sheet', '1');
        });

        it('keeps lyrics display when score rendering is unavailable', () => {
            canDoWorker = false;
            renderWithProviders(<SongsDisplay song={mockSong} update_item_refs={vi.fn()} />);
            fireEvent.click(screen.getByRole('tab', { name: 'Sheet Music' }));
            expect(screen.queryByTestId('sheet-music')).toBeNull();
            expect(screen.getAllByTestId('songxml').length).toBeGreaterThan(0);
        });

        it('handles related song switching from the select', async () => {
            sideBySide = true;
            getSongMock.mockImplementation(async (id: number) => ({ id, lang: 'tr', songxml: `<verse>${id}</verse>` }));
            const { container } = renderWithProviders(
                <SongsDisplay song={mockSong} related_songs={[{ id: 2, lang: 'tr' } as any, { id: 3, lang: 'de' } as any]} update_item_refs={vi.fn()} />,
            );
            await waitFor(() => expect(getSongMock).toHaveBeenCalledWith(2));
            await waitFor(() => expect(screen.getAllByTestId('songxml')).toHaveLength(2));
            const select = container.querySelector('select') as HTMLSelectElement;
            expect(select).toBeInTheDocument();
            expect(select.querySelectorAll('option')).toHaveLength(2);

            fireEvent.change(select, { target: { value: '3' } });
            await waitFor(() => expect(getSongMock).toHaveBeenCalledWith(3));
            await waitFor(() => expect(screen.getAllByTestId('songxml')[1]).toHaveAttribute('data-song', '3'));

            const callsBefore = getSongMock.mock.calls.filter((call) => call[0] === 2).length;
            fireEvent.click(screen.getByLabelText('Switch Songs'));
            // The current song is not in the related list, so it falls back to the first related song
            await waitFor(() => expect(getSongMock.mock.calls.filter((call) => call[0] === 2).length).toBeGreaterThan(callsBefore));
        });

        it('does not render side by side panel when related songs are empty', () => {
            sideBySide = true;
            renderWithProviders(<SongsDisplay song={mockSong} related_songs={[]} update_item_refs={vi.fn()} />);
            expect(document.querySelector('.sidebyside-panel')).toBeNull();
        });

        it('renders RTL and vertical classes with sheet music style branches', () => {
            isRtl = true;
            isVertical = true;
            renderWithProviders(<SongsDisplay song={mockSong} update_item_refs={vi.fn()} />);
            const note = document.querySelector('.print-source-note') as HTMLElement;
            expect(note).toHaveClass('rtl');
            expect(note).not.toHaveClass('ltr');
            expect(note).not.toHaveClass('vertical');
            expect(document.querySelector('.song-display')).toBeInTheDocument();
        });

        it('keeps the current song visible while loading the next one', () => {
            const { container } = renderWithProviders(<SongsDisplay song={mockSong} song_loading update_item_refs={vi.fn()} />);
            expect(container.querySelector('.song-display-loading')).toBeInTheDocument();
            expect(container.querySelector('.song-and-details')).not.toHaveClass('loading');
        });

        it('renders loading state without a song and handles no-chord songs', () => {
            isVertical = false;
            const { container } = renderWithProviders(<SongsDisplay song_loading update_item_refs={vi.fn()} />);
            expect(container.querySelector('.song-display-loading')).toBeInTheDocument();
            expect(container.querySelector('.song-and-details')).toHaveClass('loading');
            expect(screen.queryByTestId('song-top-info')).toBeNull();
            expect(screen.getByTestId('presenter-view')).toHaveAttribute('data-song', '');

            displayChords = true;
            renderWithProviders(
                <SongsDisplay song={{ ...mockSong, songxml: '<verse>plain</verse>', files: [] }} transpose={{ id: 1 } as any} update_item_refs={vi.fn()} />,
            );
            expect(screen.queryByTestId('capo-change')).toBeNull();
            expect(screen.queryByTestId('chord-select')).toBeNull();
        });

        it('renders chord selector for chord songs without an abc file', () => {
            displayChords = true;
            renderWithProviders(
                <SongsDisplay
                    song={{ ...mockSong, songxml: '<verse><chord>Am</chord>text</verse>', files: [] }}
                    transpose={{ id: 1 } as any}
                    update_item_refs={vi.fn()}
                />,
            );
            expect(screen.getByTestId('chord-select')).toBeInTheDocument();
        });

        it('renders chord selector for abc songs without chords', () => {
            displayChords = true;
            renderWithProviders(
                <SongsDisplay song={{ ...mockSong, songxml: '<verse>no chords</verse>' }} transpose={{ id: 1 } as any} update_item_refs={vi.fn()} />,
            );
            expect(screen.getByTestId('chord-select')).toBeInTheDocument();
        });

        it('renders copyright restricted display without tabs', () => {
            observeCopyright = true;
            renderWithProviders(<SongsDisplay song={{ ...mockSong, copyright_restricted: true }} update_item_refs={vi.fn()} />);
            expect(screen.getByText('Unfortunately, due to copyright reasons this song cannot be displayed')).toBeInTheDocument();
            expect(screen.queryByRole('tab', { name: 'Sheet Music' })).toBeNull();
            expect(screen.queryByTestId('songxml')).toBeNull();
            expect(screen.queryByTestId('sheet-music')).toBeNull();
        });

        it('shows chords in presentation only when the setting is enabled', () => {
            const first = renderWithProviders(<SongsDisplay song={mockSong} in_presentation update_item_refs={vi.fn()} />);
            expect(screen.getByTestId('songxml')).toHaveAttribute('data-no-chords', '1');
            first.unmount();

            showChordsInPresentation = true;
            renderWithProviders(<SongsDisplay song={mockSong} in_presentation update_item_refs={vi.fn()} />);
            expect(screen.getByTestId('songxml')).toHaveAttribute('data-no-chords', '0');
        });

        it('applies the selected vertical position in presentation only', () => {
            presentationPosition = 'top';
            const presentation = renderWithProviders(<SongsDisplay song={mockSong} in_presentation update_item_refs={vi.fn()} />);
            expect(presentation.container.querySelector('.presentation-area')).toHaveClass('presentation-position-top');
            expect(presentation.container.querySelector('.presentation-song-content')).toBeInTheDocument();
            presentation.unmount();

            presentationPosition = 'middle';
            renderWithProviders(<SongsDisplay song={mockSong} update_item_refs={vi.fn()} />);
            expect(document.querySelector('.presentation-area')).not.toHaveClass('presentation-position-middle');
        });

        it('marks vertical songs for vertical single screen presentation layout', () => {
            isVertical = true;
            renderWithProviders(<SongsDisplay song={mockSong} in_presentation update_item_refs={vi.fn()} />);
            expect(document.querySelector('.presentation-area')).toHaveClass('presentation-vertical');
        });

        it('applies presentation colours in single screen presentation only', () => {
            presentationBackgroundColor = '#102030';
            presentationTextColor = '#f0f0f0';
            const presentation = renderWithProviders(<SongsDisplay song={mockSong} in_presentation update_item_refs={vi.fn()} />);
            const area = presentation.container.querySelector('.presentation-area') as HTMLElement;
            expect(area.style.getPropertyValue('--presentation-background-color')).toBe('#102030');
            expect(area.style.getPropertyValue('--presentation-text-color')).toBe('#f0f0f0');
            presentation.unmount();

            renderWithProviders(<SongsDisplay song={mockSong} update_item_refs={vi.fn()} />);
            expect((document.querySelector('.presentation-area') as HTMLElement).style.getPropertyValue('--presentation-background-color')).toBe('');
        });

        it('applies the presentation font size in single screen presentation only', () => {
            presentationFontSize = 150;
            const presentation = renderWithProviders(<SongsDisplay song={mockSong} in_presentation update_item_refs={vi.fn()} />);
            const area = presentation.container.querySelector('.presentation-area') as HTMLElement;
            expect(area.style.getPropertyValue('--presentation-font-scale')).toBe('1.5');
            presentation.unmount();

            renderWithProviders(<SongsDisplay song={mockSong} update_item_refs={vi.fn()} />);
            expect((document.querySelector('.presentation-area') as HTMLElement).style.getPropertyValue('--presentation-font-scale')).toBe('');
        });

        it('applies a background image in single screen presentation only when image type is selected', () => {
            presentationBackgroundColor = '#112233';
            presentationBackgroundImage = 'https://example.com/bg.jpg';
            presentationBackgroundImageBrightness = 25;
            presentationBackgroundImageBlur = 4;
            const color = renderWithProviders(<SongsDisplay song={mockSong} in_presentation update_item_refs={vi.fn()} />);
            const color_area = color.container.querySelector('.presentation-area') as HTMLElement;
            expect(color_area.style.getPropertyValue('--presentation-background-image')).toBe('none');
            expect(color_area.style.getPropertyValue('--presentation-background-color')).toBe('#112233');
            color.unmount();

            presentationBackgroundType = 'image';
            renderWithProviders(<SongsDisplay song={mockSong} in_presentation update_item_refs={vi.fn()} />);
            const image_area = document.querySelector('.presentation-area') as HTMLElement;
            expect(image_area.style.getPropertyValue('--presentation-background-color')).toBe('transparent');
            expect(image_area.style.getPropertyValue('--presentation-background-image')).toContain('https://example.com/bg.jpg');
            expect(image_area.style.getPropertyValue('--presentation-background-image-brightness')).toBe('1.25');
            expect(image_area.style.getPropertyValue('--presentation-background-image-blur')).toBe('4px');
        });

        it('shows verses separately in presentation and navigates between them', () => {
            showVersesSeparately = true;
            const song = {
                ...mockSong,
                songxml: '<verse>First</verse><chorus>Second</chorus><verse>Third</verse>',
            };
            renderWithProviders(<SongsDisplay song={song} in_presentation update_item_refs={vi.fn()} />);

            const getSongXML = () => screen.getByTestId('songxml');
            expect(getSongXML()).toHaveAttribute('data-songxml', '<verse>First</verse>');
            expect(screen.queryByLabelText('Previous')).toBeNull();

            fireEvent.click(screen.getByLabelText('Next'));
            expect(getSongXML()).toHaveAttribute('data-songxml', '<chorus>Second</chorus>');
            expect(screen.getByLabelText('Previous')).toBeInTheDocument();

            fireEvent.click(screen.getByLabelText('Previous'));
            expect(getSongXML()).toHaveAttribute('data-songxml', '<verse>First</verse>');

            const right = new KeyboardEvent('keydown', { bubbles: true, cancelable: true });
            Object.defineProperty(right, 'keyCode', { value: 39 });
            act(() => {
                document.body.dispatchEvent(right);
            });
            expect(right.defaultPrevented).toBe(true);
            expect(getSongXML()).toHaveAttribute('data-songxml', '<chorus>Second</chorus>');

            const rightAgain = new KeyboardEvent('keydown', { bubbles: true, cancelable: true });
            Object.defineProperty(rightAgain, 'keyCode', { value: 39 });
            act(() => {
                document.body.dispatchEvent(rightAgain);
            });
            expect(getSongXML()).toHaveAttribute('data-songxml', '<verse>Third</verse>');
            expect(screen.queryByLabelText('Next')).toBeNull();

            const left = new KeyboardEvent('keydown', { bubbles: true, cancelable: true });
            Object.defineProperty(left, 'keyCode', { value: 37 });
            act(() => {
                document.body.dispatchEvent(left);
            });
            expect(left.defaultPrevented).toBe(true);
            expect(getSongXML()).toHaveAttribute('data-songxml', '<chorus>Second</chorus>');
        });

        it('shows auto-scroll alongside chord controls without needing a setting', () => {
            displayChords = true;
            renderWithProviders(<SongsDisplay song={mockSong} transpose={{ id: 1 } as any} update_item_refs={vi.fn()} />);
            const buttons = document.querySelector('.song-controls-buttons') as HTMLElement;
            expect(buttons).toBeInTheDocument();
            expect(within(buttons).getByRole('button', { name: 'Auto-scroll' })).toBeInTheDocument();
            expect(buttons.querySelector('[data-testid="capo-change"]')).toBeInTheDocument();
            expect(buttons.querySelector('[data-testid="chord-select"]')).toBeInTheDocument();
        });

        it('auto-scrolls the page and can be paused', () => {
            const frame_callbacks: FrameRequestCallback[] = [];
            const raf = vi.fn((cb: FrameRequestCallback) => {
                frame_callbacks.push(cb);
                return frame_callbacks.length;
            });
            const cancel = vi.fn();
            vi.stubGlobal('requestAnimationFrame', raf);
            vi.stubGlobal('cancelAnimationFrame', cancel);
            Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 2000 });
            document.documentElement.scrollTop = 0;
            const { unmount } = renderWithProviders(<SongsDisplay song={mockSong} update_item_refs={vi.fn()} />);

            const auto_scroll = screen.getByRole('button', { name: 'Auto-scroll' });
            fireEvent.click(auto_scroll);
            expect(auto_scroll).toHaveAttribute('aria-pressed', 'true');
            expect(raf).toHaveBeenCalled();

            act(() => {
                frame_callbacks.shift()?.(0);
                frame_callbacks.shift()?.(100);
            });
            expect(document.documentElement.scrollTop).toBeCloseTo(1, 0);
            act(() => {
                frame_callbacks.shift()?.(200);
            });
            expect(document.documentElement.scrollTop).toBeCloseTo(2, 0);

            fireEvent.click(auto_scroll);
            expect(auto_scroll).toHaveAttribute('aria-pressed', 'false');
            unmount();
            expect(cancel).toHaveBeenCalled();
            delete (document.documentElement as unknown as { scrollHeight?: number }).scrollHeight;
        });

        it('auto-scrolls vertical songs horizontally and cancels on manual scroll', () => {
            isVertical = true;
            const frame_callbacks: FrameRequestCallback[] = [];
            vi.stubGlobal(
                'requestAnimationFrame',
                vi.fn((cb: FrameRequestCallback) => {
                    frame_callbacks.push(cb);
                    return frame_callbacks.length;
                }),
            );
            vi.stubGlobal('cancelAnimationFrame', vi.fn());
            document.documentElement.scrollTop = 0;
            const { unmount } = renderWithProviders(<SongsDisplay song={mockSong} update_item_refs={vi.fn()} />);
            const scroller = document.querySelector('.presentation-area .songxml.vertical-lr-scroll') as HTMLElement;
            expect(scroller).not.toBeNull();
            Object.defineProperty(scroller, 'scrollWidth', { configurable: true, value: 1000 });
            Object.defineProperty(scroller, 'clientWidth', { configurable: true, value: 200 });
            scroller.scrollLeft = 0;

            const auto_scroll = screen.getByRole('button', { name: 'Auto-scroll' });
            fireEvent.click(auto_scroll);
            expect(auto_scroll).toHaveAttribute('aria-pressed', 'true');

            act(() => {
                frame_callbacks.shift()?.(0);
                frame_callbacks.shift()?.(100);
            });
            expect(scroller.scrollLeft).toBeCloseTo(1, 0);
            expect(document.documentElement.scrollTop).toBe(0);
            act(() => {
                frame_callbacks.shift()?.(200);
            });
            expect(scroller.scrollLeft).toBeCloseTo(2, 0);

            scroller.scrollLeft = 50;
            act(() => {
                scroller.dispatchEvent(new Event('scroll'));
            });
            expect(auto_scroll).toHaveAttribute('aria-pressed', 'false');
            unmount();
        });

        it('cancels auto-scroll when the user scrolls manually', () => {
            const frame_callbacks: FrameRequestCallback[] = [];
            vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
                frame_callbacks.push(cb);
                return frame_callbacks.length;
            });
            vi.stubGlobal('cancelAnimationFrame', vi.fn());
            Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 2000 });
            document.documentElement.scrollTop = 0;
            renderWithProviders(<SongsDisplay song={mockSong} update_item_refs={vi.fn()} />);

            const auto_scroll = screen.getByRole('button', { name: 'Auto-scroll' });
            fireEvent.click(auto_scroll);
            expect(auto_scroll).toHaveAttribute('aria-pressed', 'true');

            document.documentElement.scrollTop = 50;
            act(() => {
                window.dispatchEvent(new Event('scroll'));
            });
            expect(auto_scroll).toHaveAttribute('aria-pressed', 'false');
            delete (document.documentElement as unknown as { scrollHeight?: number }).scrollHeight;
        });

        it('cancels auto-scroll on a wheel event', () => {
            vi.stubGlobal(
                'requestAnimationFrame',
                vi.fn(() => 1),
            );
            vi.stubGlobal('cancelAnimationFrame', vi.fn());
            Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 2000 });
            document.documentElement.scrollTop = 0;
            renderWithProviders(<SongsDisplay song={mockSong} update_item_refs={vi.fn()} />);

            const auto_scroll = screen.getByRole('button', { name: 'Auto-scroll' });
            fireEvent.click(auto_scroll);
            act(() => {
                window.dispatchEvent(new Event('wheel'));
            });
            expect(auto_scroll).toHaveAttribute('aria-pressed', 'false');
            delete (document.documentElement as unknown as { scrollHeight?: number }).scrollHeight;
        });

        it('hides auto-scroll in presentation and sheet music views', () => {
            const presentation = renderWithProviders(<SongsDisplay song={mockSong} in_presentation update_item_refs={vi.fn()} />);
            expect(screen.queryByRole('button', { name: 'Auto-scroll' })).toBeNull();
            presentation.unmount();

            renderWithProviders(<SongsDisplay song={mockSong} update_item_refs={vi.fn()} />);
            expect(screen.getByRole('button', { name: 'Auto-scroll' })).toBeInTheDocument();
            fireEvent.click(screen.getByRole('tab', { name: 'Sheet Music' }));
            expect(screen.queryByRole('button', { name: 'Auto-scroll' })).toBeNull();
        });

        it('keeps the whole song when separate verses are disabled or not presenting', () => {
            showVersesSeparately = true;
            const song = { ...mockSong, songxml: '<verse>First</verse><chorus>Second</chorus>' };
            const normal = renderWithProviders(<SongsDisplay song={song} update_item_refs={vi.fn()} />);
            expect(screen.getByTestId('songxml')).toHaveAttribute('data-songxml', '<verse>First</verse><chorus>Second</chorus>');
            normal.unmount();

            showVersesSeparately = false;
            renderWithProviders(<SongsDisplay song={song} in_presentation update_item_refs={vi.fn()} />);
            expect(screen.getByTestId('songxml')).toHaveAttribute('data-songxml', '<verse>First</verse><chorus>Second</chorus>');
        });

        it('runs presentation mode controls and mouse hiding', async () => {
            vi.useFakeTimers();
            const exit = vi.fn();
            const switcher = makeSwitcher();
            const { unmount } = renderWithProviders(
                <SongsDisplay song={mockSong} in_presentation exit_single_presentor_mode={exit} set_switcher={switcher as any} update_item_refs={vi.fn()} />,
            );
            expect(document.documentElement).toHaveClass('presentation-active');
            expect(screen.getByTestId('songxml')).toHaveAttribute('data-no-chords', '1');
            expect(screen.getByLabelText('Previous')).toHaveAttribute('href', '/song/0/1');
            expect(screen.getByLabelText('Next')).toHaveAttribute('href', '/song/2/1');

            const close = screen.getByLabelText('Close');
            fireEvent.click(close);
            expect(exit).toHaveBeenCalledTimes(1);

            const mouseWrapper = screen.getByTestId('songxml').closest('.presentation-screen')?.parentElement as HTMLElement;
            expect(mouseWrapper).toBeDefined();
            expect(mouseWrapper.getAttribute('style') ?? '').not.toContain('cursor');
            act(() => {
                vi.advanceTimersByTime(1000);
            });
            // CSS cursor values with !important are ignored by jsdom, but the interval state toggled
            fireEvent.mouseMove(mouseWrapper);
            expect(mouseWrapper.getAttribute('style') ?? '').not.toContain('cursor');

            unmount();
            expect(document.documentElement).not.toHaveClass('presentation-active');
        });

        it('hides mover navigation when switcher cannot move and handles missing exit', () => {
            const switcher = makeSwitcher({ can_prev: () => false, can_next: () => false });
            renderWithProviders(<SongsDisplay song={mockSong} in_presentation set_switcher={switcher as any} update_item_refs={vi.fn()} />);
            expect(screen.queryByLabelText('Previous')).toBeNull();
            expect(screen.queryByLabelText('Next')).toBeNull();
            expect(screen.queryByLabelText('Close')).toBeNull();
        });

        it('uses side by side even when related songs are still loading score', () => {
            sideBySide = true;
            renderWithProviders(<SongsDisplay song={mockSong} related_songs={[{ id: 2, lang: 'tr' } as any]} update_item_refs={vi.fn()} />);
            expect(screen.getByLabelText('Switch Songs')).toBeInTheDocument();
        });
    });

    describe('MobileScroller', () => {
        it('tracks visible section, updates refs and scrolls to sections', () => {
            let registered: ((name: string, e: HTMLElement | null) => void) | undefined;
            const update_refs = vi.fn((cb?: (name: string, e: HTMLElement | null) => void) => {
                registered = cb;
            });
            const { unmount } = renderWithProviders(<MobileScroller update_refs={update_refs} />);
            expect(update_refs).toHaveBeenCalledWith(expect.any(Function));

            const makeSection = (offsetTop: number, offsetHeight = 10) => {
                const el = document.createElement('div');
                Object.defineProperty(el, 'offsetTop', { configurable: true, value: offsetTop });
                Object.defineProperty(el, 'offsetHeight', { configurable: true, value: offsetHeight });
                return el;
            };
            const scroller = document.querySelector('.mobile-scroller') as HTMLElement;
            Object.defineProperty(scroller, 'offsetTop', { configurable: true, value: 100 });
            Object.defineProperty(scroller, 'offsetHeight', { configurable: true, value: 20 });
            Object.defineProperty(document.documentElement, 'scrollTop', { configurable: true, writable: true, value: 0 });

            const songEl = makeSection(120);
            const detailsEl = makeSection(200);
            const musicEl = makeSection(150);
            const musicLaterEl = makeSection(260);

            act(() => {
                registered?.('details', detailsEl);
                registered?.('song', songEl);
            });
            expect(songEl.offsetTop).toBe(120);

            // With scrollTop 0 our_pos is 120 so 'song' is the only section reached
            document.documentElement.scrollTop = 0;
            act(() => {
                document.dispatchEvent(new Event('scroll'));
            });
            expect(screen.getByText('Song')).toBeInTheDocument();
            expect(screen.queryByText('Details')).toBeNull();

            document.documentElement.scrollTop = 100;
            act(() => {
                document.dispatchEvent(new Event('scroll'));
            });
            expect(screen.getByText('Details')).toBeInTheDocument();
            // Song offset is lower than details so details stays closest
            expect(screen.queryByText('Song')).toBeNull();
            // Clicking the active button scrolls to its section minus the bar height
            fireEvent.click(screen.getByText('Details'));
            expect(scrollToMock).toHaveBeenCalledWith(document.documentElement, 200 - 120, 400);

            // A lower registered offset does not replace the current closest section,
            // and a null ref is skipped while calculating
            act(() => {
                registered?.('music', musicEl);
                registered?.('song', null);
            });
            document.documentElement.scrollTop = 200;
            act(() => {
                document.dispatchEvent(new Event('scroll'));
            });
            expect(screen.getByText('Details')).toBeInTheDocument();

            // A higher offset becomes the active section
            act(() => {
                registered?.('music', musicLaterEl);
            });
            act(() => {
                document.dispatchEvent(new Event('scroll'));
            });
            expect(screen.getByText('Music')).toBeInTheDocument();

            // Scrolling above all sections leaves the previously active section in place
            document.documentElement.scrollTop = -250;
            act(() => {
                document.dispatchEvent(new Event('scroll'));
            });
            expect(screen.getByText('Music')).toBeInTheDocument();
            expect(screen.queryByText('Details')).toBeNull();
            expect(screen.queryByText('Song')).toBeNull();

            unmount();
            expect(update_refs).toHaveBeenLastCalledWith();
        });
    });
});
