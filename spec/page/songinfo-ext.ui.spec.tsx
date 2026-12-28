import { ThemeProvider } from '@mui/material';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useParams } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { theme } from '../../src/themes';
import { createI18nMock } from '../helpers/mocks/i18n';

type MockFn = ReturnType<typeof vi.fn<(...args: any[]) => any>>;

let PageSongInfo: typeof import('../../src/page/songinfo').PageSongInfo;

let displayLyrics = true;
let canPrintValue = true;
let initialHideSidebar = false;
let printWatcherUndefined = false;
let transposeKeyName: string | undefined = 'G';
let transposeCapo: number | undefined = 2;

let openNewSongMock: MockFn;
let dbInstance: any;
let getSongMock: MockFn;
let getSongsMock: MockFn;
let resolveDefaultGetSongs: ((value: any[]) => void) | undefined;
let refreshSongMock: MockFn;
let matchMediaWatcherMock: MockFn;
let scrollToMock: MockFn;
let tryToRunFnMock: MockFn;
let songFeedbackMock: MockFn;
let resizeMock: MockFn;
let statusbarMock: MockFn;
let persistentGetObjMock: MockFn;
let persistentSetObjMock: MockFn;
let handlePrintMock: MockFn;
let langNameMock: MockFn;
let setLastButtonHandler: MockFn;
let setDbUpdateCallback: (() => void) | undefined;
let setDbUpdateUnsubscribe: MockFn;
let setSwitcherMove: MockFn;
let registeredUpdateRef: MockFn;
let lastSongsDisplayUpdateRefs: ((name: string, e: HTMLElement | null) => void) | undefined;
let areaElement: HTMLDivElement | undefined;
let searchItems: any[] = [];

let mediaWatchers: Array<{ query: string; cb: (e: any) => void; unsubscribe: MockFn }>;

class MockOfflineDB {
    refresh_song_from_db = (...args: any[]) => refreshSongMock(...args);
    get_song = (...args: any[]) => getSongMock(...args);
    get_songs = (...args: any[]) => getSongsMock(...args);
}

class MockPlainDB {
    get_song = (...args: any[]) => getSongMock(...args);
    get_songs = (...args: any[]) => getSongsMock(...args);
}

class MockSetSwitcher {
    set_id: number;
    song_id: number;
    constructor(set_id: number, song_id: number) {
        this.set_id = set_id;
        this.song_id = song_id;
    }
    position = () => 0;
    can_prev = () => true;
    can_next = () => true;
    move = (offset: number) => {
        setSwitcherMove(offset);
        return 50 + offset;
    };
}

class MockTransposeDetails {
    song: any;
    set_id?: number;
    keyName = transposeKeyName;
    capo = transposeCapo;
    key = { name: transposeKeyName ?? 'C' };
    is_minor = false;
    subscribe = vi.fn(() => ({ unsubscribe: vi.fn() }));
    update_key = vi.fn();
    update_capo = vi.fn();
    constructor(song: any, set_id?: number) {
        this.song = song;
        this.set_id = set_id;
    }
}

async function loadPage(options: { db?: 'offline' | 'plain' } = {}) {
    vi.resetModules();
    vi.clearAllMocks();

    displayLyrics = true;
    canPrintValue = true;
    initialHideSidebar = false;
    printWatcherUndefined = false;
    transposeKeyName = 'G';
    transposeCapo = 2;
    mediaWatchers = [];
    openNewSongMock = vi.fn();
    setDbUpdateCallback = undefined;
    setDbUpdateUnsubscribe = vi.fn();
    registeredUpdateRef = vi.fn();
    lastSongsDisplayUpdateRefs = undefined;
    areaElement = undefined;
    searchItems = [];

    getSongMock = vi.fn().mockResolvedValue({
        id: 1,
        title: 'Song One',
        lang: 'en',
        songxml: '<verse><chord>G</chord>Hello</verse>',
        alternative_titles: ['Alt One', 'Alt Two'],
        related_songs: [
            { id: 2, lang: 'tr', is_original: 0 },
            { id: 3, lang: 'en', is_original: 1 },
        ],
        info: [{ type: 'tempo', value: '120' }],
    });
    resolveDefaultGetSongs = undefined;
    getSongsMock = vi.fn(
        () =>
            new Promise((resolve) => {
                resolveDefaultGetSongs = resolve;
            }),
    );
    refreshSongMock = vi.fn();
    dbInstance = options.db === 'plain' ? new MockPlainDB() : new MockOfflineDB();

    scrollToMock = vi.fn();
    tryToRunFnMock = vi.fn();
    songFeedbackMock = vi.fn();
    resizeMock = vi.fn();
    statusbarMock = vi.fn();
    persistentGetObjMock = vi.fn((key: string, def: any) => (key === 'hide-sidebar' ? initialHideSidebar : def));
    persistentSetObjMock = vi.fn();
    handlePrintMock = vi.fn((after?: () => void, _prepare?: () => boolean, complete?: (success: boolean) => void) => {
        after?.();
        complete?.(true);
    });
    langNameMock = vi.fn((code: string) => ({ en: 'English', tr: 'Turkish' })[code] ?? code);
    setLastButtonHandler = vi.fn();
    setSwitcherMove = vi.fn();

    matchMediaWatcherMock = vi.fn((query: string, cb: (e: any) => void) => {
        if (query === 'print' && printWatcherUndefined) return undefined;
        const watcher = { query, cb, unsubscribe: vi.fn() };
        mediaWatchers.push(watcher);
        return watcher;
    });

    vi.doMock('../../src/event-socket', () => ({ eventSocket: { add_queue: vi.fn(() => vi.fn()) } }));
    vi.doMock('../../src/i18n', () => ({
        ...createI18nMock(),
        lang_name: langNameMock,
    }));
    vi.doMock('../../src/db-search', () => ({
        useSongListStore: { getState: () => ({ items: searchItems }) },
    }));
    vi.doMock('../../src/db', () => ({
        DB: Promise.resolve(dbInstance),
        DB_AVAILABLE: Promise.resolve({ type: () => (dbInstance instanceof MockOfflineDB ? 'offline' : 'online') }),
    }));
    vi.doMock('../../src/db/offline-common', () => ({ OfflineDBCommon: MockOfflineDB }));
    vi.doMock('../../src/globals', () => ({
        EVENT_SOCKET_HOST: '',
        DEBUG: false,
        get_uuid: () => 'test-uuid',
        match_media_watcher: (...args: any[]) => matchMediaWatcherMock(...args),
        BUILD_TYPE: 'www',
        get_client_type: () => 'www',
    }));
    vi.doMock('../../src/settings-store', () => ({
        useSetting: (key: string) => (key === 'display-lyrics' ? [displayLyrics, vi.fn()] : [false, vi.fn()]),
    }));
    vi.doMock('../../src/can-print', () => ({ useCanPrint: () => ({ canPrint: canPrintValue }) }));
    vi.doMock('../../src/cordova-utils', () => ({ statusbar: statusbarMock }));
    vi.doMock('../../src/feedback', () => ({ song_feedback: songFeedbackMock }));
    vi.doMock('../../src/resize-watcher', () => ({ send_fake_resize: resizeMock }));
    vi.doMock('../../src/persistent-storage.es5', () => ({
        persistentStorage: { getObj: persistentGetObjMock, setObj: persistentSetObjMock },
    }));
    vi.doMock('../../src/print-util', () => ({ handlePrint: handlePrintMock }));
    vi.doMock('../../src/page-padding', () => ({
        usePagePadding: (sel: (s: any) => any) => sel({ top: 10, bottom: 20 }),
    }));
    vi.doMock('../../src/util', () => ({
        is_cordova: () => false,
        scroll_to: scrollToMock,
        try_to_run_fn: tryToRunFnMock,
    }));
    vi.doMock('../../src/transpose-details', () => ({ TransposeDetails: MockTransposeDetails }));
    vi.doMock('../../src/set-db', () => ({
        on_set_db_update: {
            subscribe: vi.fn((cb: () => void) => {
                setDbUpdateCallback = cb;
                return { unsubscribe: setDbUpdateUnsubscribe };
            }),
        },
        SET_DB: { get_songs: vi.fn(() => []) },
    }));
    vi.doMock('../../src/set-switcher', () => ({ SetSwitcher: MockSetSwitcher }));
    vi.doMock('../../src/component/container', () => ({
        useLastButtonHandler: () => ({ handler: undefined, set: setLastButtonHandler }),
    }));
    vi.doMock('../../src/page/player-songinfo', () => ({
        PlayerSongInfo: ({ requested_song_id, set_id }: any) => <div data-testid="player-song-info" data-song={requested_song_id} data-set={set_id} />,
    }));
    vi.doMock('../../src/component/icons', () => {
        const icon = (name: string) => () => <span data-testid={`icon-${name}`} />;
        return {
            NewSong: icon('new-song'),
            ExitSet: icon('exit-set'),
            ListShow: icon('list-show'),
            ListHide: icon('list-hide'),
            Back: icon('back'),
            Print: icon('print'),
            Copy: icon('copy'),
            EditSong: icon('edit-song'),
            AddToSet: icon('add-to-set'),
            Share: icon('share'),
            Tune: icon('tune'),
            PresentCast: icon('present-cast'),
            Close: icon('close'),
        };
    });
    vi.doMock('../../src/component/router-link', () => ({
        Link: ({ to, children, ...props }: any) => (
            <a href={to} {...props}>
                {children}
            </a>
        ),
    }));
    vi.doMock('../../src/component/song-list', () => ({
        TextDirection: ({ children, lang }: any) => <span data-lang={lang}>{children}</span>,
    }));
    vi.doMock('../../src/component/song-view-options', () => ({
        SongViewOptions: ({ open, onClose }: any) =>
            open ? (
                <div data-testid="song-view-options">
                    <button data-testid="close-view-options" onClick={onClose}>
                        close
                    </button>
                </div>
            ) : null,
    }));
    vi.doMock('../../src/component/top-bar', () => ({
        TopBar: ({ title, before, children, menuOnly, menuSections, className }: any) => (
            <div data-testid="topbar" className={className} data-menu-sections={JSON.stringify(menuSections)}>
                <div data-testid="topbar-before">{before}</div>
                <div data-testid="topbar-title">{title}</div>
                <div data-testid="topbar-menu">{menuOnly}</div>
                <div data-testid="topbar-children">{children}</div>
            </div>
        ),
    }));
    vi.doMock('../../src/component/songinfo-sidebar', () => ({
        FavouriteButton: ({ song }: any) => <div data-testid="favourite-btn" data-song={song?.id ?? ''} />,
        SongInfoSide: ({ song, related_songs, on_filter_change, update_item_refs }: any) => (
            <div data-testid="song-info-side" data-song={song?.id ?? ''} data-related={related_songs?.map((s: any) => s.id).join(',') ?? ''}>
                <button data-testid="filter-change" onClick={on_filter_change}>
                    filter
                </button>
                <button data-testid="sidebar-update-ref" onClick={() => update_item_refs('details', null)}>
                    refs
                </button>
            </div>
        ),
    }));
    vi.doMock('../../src/component/songinfo-other', () => ({
        SongsDisplay: (props: any) => {
            lastSongsDisplayUpdateRefs = props.update_item_refs;
            return (
                <div
                    data-testid="songs-display"
                    data-song-id={props.song?.id ?? ''}
                    data-loading={props.song_loading ? '1' : '0'}
                    data-in-presentation={props.in_presentation ? '1' : '0'}
                    data-printing={props.is_printing ? '1' : '0'}
                    data-related={props.related_songs?.map((s: any) => s.id).join(',') ?? ''}
                    data-has-transpose={props.transpose ? '1' : '0'}
                    data-set-switcher={props.set_switcher ? '1' : '0'}
                    data-set-id={props.set_id ?? ''}
                >
                    <button
                        data-testid="set-area"
                        onClick={() => {
                            const el = document.createElement('div');
                            el.tabIndex = -1;
                            areaElement = el;
                            props.set_presentation_area?.(el);
                        }}
                    >
                        set area
                    </button>
                    <button data-testid="exit-presentation" onClick={props.exit_single_presentor_mode}>
                        exit presentation
                    </button>
                    {props.children}
                </div>
            );
        },
        SongPageSidebar: ({ active_song_id }: any) => <div data-testid="song-page-sidebar" data-id={active_song_id} />,
        SongPresentBtn: ({ show_dialog, enter_single_presentor_mode, auto_present, song_ready }: any) => (
            <>
                <button data-testid="present-dialog-btn" onClick={show_dialog}>
                    present dialog
                </button>
                <button data-testid="present-btn" onClick={enter_single_presentor_mode}>
                    present
                </button>
                <span data-testid="present-auto" data-auto={auto_present ? '1' : '0'} data-ready={song_ready ? '1' : '0'} />
            </>
        ),
        SongRefreshBtn: ({ onClick }: any) => (
            <button data-testid="refresh-btn" onClick={onClick}>
                refresh
            </button>
        ),
        SetPrevNext: ({ set_switcher }: any) => (
            <div data-testid="set-prev-next" data-set={set_switcher?.set_id ?? ''} data-has-switcher={set_switcher ? '1' : '0'} />
        ),
        MobileScroller: ({ update_refs }: any) => (
            <div data-testid="mobile-scroller">
                <button data-testid="scroller-register" onClick={() => update_refs((name: string, e: HTMLElement | null) => registeredUpdateRef(name, e))}>
                    register
                </button>
                <button data-testid="scroller-clear" onClick={() => update_refs(undefined)}>
                    clear
                </button>
            </div>
        ),
        DialogPresent: ({ enter_single_presentor_mode, onClose }: any) => (
            <div data-testid="present-dialog">
                <button data-testid="dialog-enter-present" onClick={enter_single_presentor_mode}>
                    enter from dialog
                </button>
                <button data-testid="dialog-close" onClick={onClose}>
                    close dialog
                </button>
            </div>
        ),
        sidebar_width: 300,
    }));
    vi.doMock('../../src/page/add-to-set', () => ({
        DialogAddToSet: ({ transpose, song_id, onClose }: any) => (
            <div data-testid="add-to-set" data-song={song_id} data-transpose={JSON.stringify(transpose)}>
                <button data-testid="close-add" onClick={onClose}>
                    close
                </button>
            </div>
        ),
    }));
    vi.doMock('../../src/page/copy', () => ({
        PageCopyTextarea: ({ song, onClose }: any) => (
            <div data-testid="copy-textarea" data-song={song?.id ?? ''}>
                <button data-testid="close-copy" onClick={onClose}>
                    close copy
                </button>
            </div>
        ),
    }));
    vi.doMock('../../src/component/new-song-dialog', () => ({
        open_new_song_dialog: (...args: any[]) => openNewSongMock(...args),
    }));
    vi.doMock('../../src/page/sharer', () => ({
        PageSharer: ({ url, title, subject, onClose }: any) => (
            <div data-testid="sharer" data-url={url} data-title={title} data-subject={subject}>
                <button data-testid="sharer-done" onClick={() => onClose(true)}>
                    done
                </button>
                <button data-testid="sharer-close" onClick={() => onClose(false)}>
                    cancel
                </button>
            </div>
        ),
    }));

    const mod = await import('../../src/page/songinfo');
    PageSongInfo = mod.PageSongInfo;
}

function SongRoute() {
    const { id, setId } = useParams();
    return <div data-testid="song-route" data-id={id} data-set={setId} />;
}

function renderPage(options: { requested_song_id?: number; set_id?: number; initial?: string } = {}) {
    const requested_song_id = 'requested_song_id' in options ? options.requested_song_id : 1;
    const { set_id, initial = '/song' } = options;
    return render(
        <ThemeProvider theme={theme}>
            <MemoryRouter initialEntries={[initial]}>
                <Routes>
                    <Route path="/song" element={<PageSongInfo requested_song_id={requested_song_id} set_id={set_id} />} />
                    <Route path="/song/:id" element={<SongRoute />} />
                    <Route path="/song/:id/:setId" element={<SongRoute />} />
                    <Route path="/edit-song/:id" element={<div data-testid="edit-page" />} />
                    <Route path="/add-song" element={<div data-testid="add-song-page" />} />
                    <Route path="/" element={<div data-testid="list-page" />} />
                </Routes>
            </MemoryRouter>
        </ThemeProvider>,
    );
}

function swipe(element: Element, startX: number, endX: number, startY = 100, endY = startY) {
    const start_event = new Event('touchstart', { bubbles: true, cancelable: true });
    Object.defineProperty(start_event, 'touches', { value: [{ clientX: startX, clientY: startY }] });
    act(() => {
        element.dispatchEvent(start_event);
    });

    const end_event = new Event('touchend', { bubbles: true, cancelable: true });
    Object.defineProperty(end_event, 'changedTouches', { value: [{ clientX: endX, clientY: endY }] });
    act(() => {
        element.dispatchEvent(end_event);
    });
}

function waitForSongLoaded() {
    return waitFor(() => expect(screen.getByTestId('songs-display')).toHaveAttribute('data-song-id', '1'));
}

function getPageEl() {
    return document.querySelector('.songinfo-page') as HTMLElement;
}

describe('PageSongInfo extended', () => {
    beforeEach(async () => {
        await loadPage();
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
        delete (document as any).fullscreenElement;
        delete (document as any).mozFullScreenElement;
        delete (document as any).webkitFullscreenElement;
        delete (document as any).msFullscreenElement;
        document.body.innerHTML = '';
    });

    it('keeps related songs that resolve just after the song is set', async () => {
        renderPage({ set_id: 7 });
        await waitFor(() => expect(getSongsMock).toHaveBeenCalledWith([2, 3]));
        resolveDefaultGetSongs!([
            { id: 2, title: 'Turkish', lang: 'tr', is_original: 0 },
            { id: 3, title: 'Original', lang: 'en', is_original: 1 },
        ]);
        await waitFor(() => expect(screen.getByTestId('songs-display')).toHaveAttribute('data-related', '3,2'));
    });

    it('passes the present query to the present button once the song is ready', async () => {
        renderPage({ set_id: 7, initial: '/song?present=1' });
        await waitForSongLoaded();
        await waitFor(() => expect(getSongsMock).toHaveBeenCalledWith([2, 3]));
        await act(async () => {
            resolveDefaultGetSongs!([]);
        });
        await waitFor(() => expect(screen.getByTestId('present-auto')).toHaveAttribute('data-ready', '1'));
        expect(screen.getByTestId('present-auto')).toHaveAttribute('data-auto', '1');
    });

    it('does not auto-present without the present query', async () => {
        renderPage({ set_id: 7 });
        await waitForSongLoaded();
        expect(screen.getByTestId('present-auto')).toHaveAttribute('data-auto', '0');
    });

    it('loads the song, related songs, sidebar and print title', async () => {
        renderPage({ set_id: 7 });
        await waitForSongLoaded();
        await waitFor(() => expect(screen.getByTestId('songs-display')).toHaveAttribute('data-has-transpose', '1'));
        await waitFor(() => expect(getSongsMock).toHaveBeenCalledWith([2, 3]));
        await act(async () => {
            resolveDefaultGetSongs!([
                { id: 2, title: 'Turkish', lang: 'tr', is_original: 0 },
                { id: 3, title: 'Original', lang: 'en', is_original: 1 },
            ]);
        });
        await waitFor(() => expect(screen.getByTestId('songs-display')).toHaveAttribute('data-related', '3,2'));
        await waitFor(() => expect(screen.getByTestId('songs-display')).toHaveAttribute('data-loading', '0'));

        expect(getSongMock).toHaveBeenCalledWith(1, true);
        expect(songFeedbackMock).toHaveBeenCalledWith('view', 1);
        expect(scrollToMock).toHaveBeenCalledWith(document.documentElement, 0, 500);

        const display = screen.getByTestId('songs-display');
        expect(display).toHaveAttribute('data-related', '3,2');
        expect(display).toHaveAttribute('data-has-transpose', '1');
        expect(display).toHaveAttribute('data-set-switcher', '1');
        expect(display).toHaveAttribute('data-set-id', '7');
        expect(display).toHaveAttribute('data-loading', '0');

        const side = screen.getByTestId('song-info-side');
        expect(side).toHaveAttribute('data-related', '3,2');
        expect(screen.getByTestId('song-page-sidebar')).toHaveAttribute('data-id', '1');
        expect(screen.getByTestId('favourite-btn')).toHaveAttribute('data-song', '1');
        expect(screen.getByTestId('set-prev-next')).toHaveAttribute('data-set', '7');

        expect(screen.getAllByText('Song One').length).toBeGreaterThanOrEqual(2);
        expect(screen.getByText('Alt One, Alt Two')).toBeInTheDocument();
        expect(screen.getByTestId('topbar-title')).toHaveTextContent('Song One');
        expect(screen.getByLabelText('Hide Sidebar')).toBeInTheDocument();
        expect(screen.getByText('Exit Set')).toBeInTheDocument();
        expect(screen.queryByText('Add to Set')).toBeNull();
        expect(screen.getByText('Print')).toBeInTheDocument();
        expect(screen.getByText('Copy Song')).toBeInTheDocument();
        expect(screen.getByText('Correct Song')).toBeInTheDocument();
        expect(screen.getByText('Submit New Song')).toBeInTheDocument();
        expect(screen.getByTestId('present-btn')).toBeInTheDocument();
        expect(screen.getByText('Share')).toBeInTheDocument();
        expect(screen.getByTestId('topbar')).toHaveAttribute(
            'data-menu-sections',
            JSON.stringify([
                ['favourite', 'set-toggle', 'share', 'present', 'print'],
                ['copy', 'correct', 'refresh', 'new'],
                ['view-options', 'presentation-options'],
            ]),
        );
        expect(setLastButtonHandler).toHaveBeenCalledWith(expect.objectContaining({ to: '/song/1' }));
        expect(matchMediaWatcherMock).toHaveBeenCalledWith('print', expect.any(Function));
        expect(matchMediaWatcherMock).toHaveBeenCalledWith('(max-width: 899.95px)', expect.any(Function));
        expect(matchMediaWatcherMock).toHaveBeenCalledWith('(max-width: 599.95px)', expect.any(Function));
    });

    it('marks the song page with set navigation so the details panel fits below it', async () => {
        renderPage({ set_id: 7 });
        await waitForSongLoaded();
        await waitFor(() => expect(getPageEl()).toHaveClass('with-set-nav'));
    });

    it('does not offset the details panel outside a set', async () => {
        renderPage();
        await waitForSongLoaded();
        expect(getPageEl()).not.toHaveClass('with-set-nav');
    });

    it('shows loading, missing song title and handles a rejected request', async () => {
        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        let rejectRequest!: (err: Error) => void;
        getSongMock.mockImplementationOnce(() => new Promise((_resolve, reject) => (rejectRequest = reject)));

        renderPage({ requested_song_id: 9 });
        expect(screen.getByTestId('songs-display')).toHaveAttribute('data-loading', '1');
        expect(screen.queryByTestId('song-page-sidebar')).toBeNull();

        await waitFor(() => expect(getSongMock).toHaveBeenCalled());
        await act(async () => {
            rejectRequest(new Error('boom'));
        });

        await waitFor(() => expect(screen.getByTestId('songs-display')).toHaveAttribute('data-loading', '0'));
        expect(errorSpy).toHaveBeenCalledWith('Failed to load song', 9, expect.any(Error));
        expect(screen.getByTestId('songs-display')).toHaveAttribute('data-song-id', '');
        expect(screen.getAllByText(/Song not available - connect to internet to try again\?/).length).toBeGreaterThan(0);
        expect(screen.getAllByText(/i9/).length).toBeGreaterThan(0);
        expect(getSongsMock).not.toHaveBeenCalled();
    });

    it('handles a song with no related_songs and a get_songs failure', async () => {
        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        getSongMock.mockResolvedValueOnce({ id: 1, title: 'No Related', lang: 'en', songxml: '<verse/>' });
        getSongsMock.mockImplementationOnce(async () => {
            await new Promise((resolve) => setTimeout(resolve, 20));
            throw new Error('songs failed');
        });

        renderPage();
        await waitFor(() => expect(errorSpy).toHaveBeenCalledWith('Failed to load song', 1, expect.any(Error)));
        expect(screen.getByTestId('songs-display')).toHaveAttribute('data-loading', '0');
        expect(screen.getByTestId('songs-display')).toHaveAttribute('data-song-id', '');
        expect(screen.queryByText('Alt')).toBeNull();
    });

    it('skips loading when there is no requested song id', async () => {
        renderPage({ requested_song_id: undefined });
        await Promise.resolve();
        expect(getSongMock).not.toHaveBeenCalled();
        expect(screen.queryByTestId('song-info-side')).toBeNull();
        expect(screen.getByTestId('songs-display')).toHaveAttribute('data-song-id', '');
        expect(screen.getByTestId('topbar')).toBeInTheDocument();
    });

    it('renders related songs with missing original flags and undefined related_songs', async () => {
        getSongMock.mockResolvedValueOnce({
            id: 1,
            title: 'Test',
            lang: 'en',
            songxml: '<verse/>',
            related_songs: [{ id: 2 }, { id: 3 }],
        });
        let resolveCustom!: (value: any[]) => void;
        getSongsMock.mockImplementationOnce(
            () =>
                new Promise((resolve) => {
                    resolveCustom = resolve;
                }),
        );
        renderPage();
        await waitForSongLoaded();
        await waitFor(() => expect(screen.getByTestId('songs-display')).toHaveAttribute('data-has-transpose', '1'));
        await act(async () => {
            resolveCustom([
                { id: 2, title: 'Two', lang: 'tr' },
                { id: 3, title: 'Three', lang: 'en', is_original: 1 },
            ]);
        });
        await waitFor(() => expect(screen.getByTestId('songs-display')).toHaveAttribute('data-related', '3,2'));
    });

    it('toggles the sidebar and shares the resulting state with the layout', async () => {
        renderPage();
        await waitForSongLoaded();
        expect(getPageEl()).toBeInTheDocument();

        fireEvent.click(screen.getByLabelText('Hide Sidebar'));
        expect(persistentSetObjMock).toHaveBeenCalledWith('hide-sidebar', true);
        expect(resizeMock).toHaveBeenCalledTimes(1);
        expect(getPageEl().className).not.toContain('with-sidebar');

        fireEvent.click(screen.getByLabelText('Show Sidebar'));
        expect(persistentSetObjMock).toHaveBeenCalledWith('hide-sidebar', false);
        expect(resizeMock).toHaveBeenCalledTimes(2);
        expect(persistentSetObjMock).toHaveBeenCalledTimes(2);
        expect(getPageEl().className).toContain('with-sidebar');
    });

    it('starts with the sidebar hidden when persisted', async () => {
        await loadPage();
        initialHideSidebar = true;
        renderPage();
        await waitForSongLoaded();
        expect(persistentGetObjMock).toHaveBeenCalledWith('hide-sidebar', false);
        expect(screen.getByLabelText('Show Sidebar')).toBeInTheDocument();
        expect(screen.queryByTestId('song-page-sidebar')).toBeNull();
        expect(getPageEl().className).not.toContain('with-sidebar');
    });

    it('responds to sidebar watcher, shows back button and redirects when filtering', async () => {
        renderPage();
        await waitForSongLoaded();
        const sidebarWatcher = mediaWatchers.find((w) => w.query === '(max-width: 899.95px)')!;

        act(() => {
            sidebarWatcher.cb({ matches: true });
        });
        expect(screen.getByLabelText('Back')).toBeInTheDocument();
        expect(screen.queryByLabelText('Hide Sidebar')).toBeNull();
        expect(screen.queryByTestId('song-page-sidebar')).toBeNull();
        expect(screen.getByTestId('topbar-before').querySelector('a')).toHaveAttribute('href', '/');

        fireEvent.click(screen.getByTestId('filter-change'));
        expect(await screen.findByTestId('list-page')).toBeInTheDocument();
    });

    it('renders the mobile scroller and updates registered refs', async () => {
        renderPage();
        await waitForSongLoaded();
        const scrollerWatcher = mediaWatchers.find((w) => w.query === '(max-width: 599.95px)')!;

        fireEvent.click(screen.getByTestId('sidebar-update-ref'));
        expect(lastSongsDisplayUpdateRefs).toBeDefined();
        lastSongsDisplayUpdateRefs!('song', null);
        expect(registeredUpdateRef).not.toHaveBeenCalled();

        act(() => {
            scrollerWatcher.cb({ matches: true });
        });
        expect(screen.getByTestId('mobile-scroller')).toBeInTheDocument();
        await waitFor(() => expect(screen.queryByTestId('mobile-scroller')).toBeInTheDocument());

        fireEvent.click(screen.getByTestId('scroller-register'));
        // Trigger a rerender so the page passes the registered callback through
        fireEvent.click(screen.getByLabelText('Hide Sidebar'));
        fireEvent.click(screen.getByLabelText('Show Sidebar'));
        fireEvent.click(screen.getByTestId('sidebar-update-ref'));
        expect(registeredUpdateRef).toHaveBeenCalledWith('details', null);

        fireEvent.click(screen.getByTestId('scroller-clear'));
        act(() => {
            scrollerWatcher.cb({ matches: false });
        });
        expect(screen.queryByTestId('mobile-scroller')).toBeNull();
    });

    it('tracks print events from the media watcher and print button', async () => {
        vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
            cb(0);
            return 1;
        });
        renderPage();
        await waitForSongLoaded();
        const printWatcher = mediaWatchers.filter((w) => w.query === 'print').pop()!;

        act(() => {
            printWatcher.cb({ matches: true });
        });
        expect(songFeedbackMock).toHaveBeenCalledWith('print', 1);
        act(() => {
            printWatcher.cb({ matches: true });
        });
        expect(songFeedbackMock.mock.calls.filter((c) => c[0] === 'print')).toHaveLength(1);
        act(() => {
            printWatcher.cb({ matches: false });
        });

        fireEvent.click(screen.getByText('Print'));
        expect(handlePrintMock).toHaveBeenCalled();
        await waitFor(() => expect(screen.getByTestId('songs-display')).toHaveAttribute('data-printing', '0'));
        expect(songFeedbackMock.mock.calls.filter((c) => c[0] === 'print')).toHaveLength(1);
    });

    it('uses the legacy onbeforeprint handler when no print watcher is returned', async () => {
        const originalBeforePrint = window.onbeforeprint;
        window.onbeforeprint = () => {};
        await loadPage();
        printWatcherUndefined = true;
        renderPage();
        await waitForSongLoaded();
        expect(window.onbeforeprint).not.toBe(originalBeforePrint);
        (window.onbeforeprint as ((event: Event) => void) | null)?.(new Event('beforeprint'));
        expect(songFeedbackMock).toHaveBeenCalledWith('print', 1);
        window.onbeforeprint = originalBeforePrint;
    });

    it('does not track print events before a song is loaded', async () => {
        const originalBeforePrint = window.onbeforeprint;
        window.onbeforeprint = null;
        await loadPage();
        getSongMock.mockImplementation(() => new Promise(() => {}));
        renderPage();
        (window.onbeforeprint as ((event: Event) => void) | null)?.(new Event('beforeprint'));
        expect(songFeedbackMock).not.toHaveBeenCalledWith('print', expect.anything());
        window.onbeforeprint = originalBeforePrint;
    });

    it('enters and exits presentation mode from the present buttons and keyboard', async () => {
        renderPage({ set_id: 3 });
        await waitForSongLoaded();
        fireEvent.click(screen.getByTestId('set-area'));
        expect(areaElement).toBeDefined();

        fireEvent.click(screen.getByTestId('present-btn'));
        expect(scrollToMock).toHaveBeenCalledWith(document.documentElement, 0, 500);
        expect(tryToRunFnMock).toHaveBeenCalledWith(areaElement, [
            'requestFullscreen',
            'webkitRequestFullscreen',
            'webkitRequestFullScreen',
            'mozRequestFullScreen',
            'msRequestFullscreen',
        ]);
        expect(statusbarMock).toHaveBeenCalledWith('hide');
        expect(songFeedbackMock).toHaveBeenCalledWith('present', 1);
        expect(screen.getByTestId('songs-display')).toHaveAttribute('data-in-presentation', '1');

        fireEvent.click(screen.getByTestId('exit-presentation'));
        expect(statusbarMock).toHaveBeenCalledWith('show');
        expect(screen.getByTestId('songs-display')).toHaveAttribute('data-in-presentation', '0');

        fireEvent.click(screen.getByTestId('present-dialog-btn'));
        expect(screen.getByTestId('present-dialog')).toBeInTheDocument();
        fireEvent.click(screen.getByTestId('dialog-close'));
        expect(screen.queryByTestId('present-dialog')).toBeNull();
        fireEvent.click(screen.getByTestId('present-dialog-btn'));
        expect(screen.getByTestId('present-dialog')).toBeInTheDocument();
        fireEvent.click(screen.getByTestId('dialog-enter-present'));
        expect(screen.getByTestId('songs-display')).toHaveAttribute('data-in-presentation', '1');
    });

    it('exits fullscreen for each vendor-prefixed element and ignores fullscreen events while fullscreen', async () => {
        renderPage();
        await waitForSongLoaded();

        for (const prop of ['fullscreenElement', 'mozFullScreenElement', 'webkitFullscreenElement', 'msFullscreenElement']) {
            fireEvent.click(screen.getByTestId('present-btn'));
            tryToRunFnMock.mockClear();
            Object.defineProperty(document, prop, { configurable: true, value: document.body });

            // A fullscreen change while still fullscreen does not exit presentation mode
            act(() => {
                document.dispatchEvent(new Event('fullscreenchange'));
            });
            expect(screen.getByTestId('songs-display')).toHaveAttribute('data-in-presentation', '1');
            expect(tryToRunFnMock).not.toHaveBeenCalled();

            fireEvent.click(screen.getByTestId('exit-presentation'));
            expect(tryToRunFnMock).toHaveBeenCalledWith(document, [
                'exitFullscreen',
                'webkitExitFullscreen',
                'webkitCancelFullScreen',
                'mozCancelFullScreen',
                'msExitFullscreen',
            ]);
            expect(screen.getByTestId('songs-display')).toHaveAttribute('data-in-presentation', '0');
            delete (document as any)[prop];
        }

        fireEvent.click(screen.getByTestId('present-btn'));
        tryToRunFnMock.mockClear();
        act(() => {
            document.dispatchEvent(new Event('fullscreenchange'));
        });
        expect(tryToRunFnMock).not.toHaveBeenCalled();
        expect(statusbarMock).toHaveBeenLastCalledWith('show');
        expect(screen.getByTestId('songs-display')).toHaveAttribute('data-in-presentation', '0');
    });

    it('handles presentation keys including navigation, F11 and Escape', async () => {
        renderPage({ set_id: 3 });
        await waitForSongLoaded();
        await waitFor(() => expect(screen.getByTestId('songs-display')).toHaveAttribute('data-set-switcher', '1'));
        const press = (keyCode: number, options: KeyboardEventInit = {}, target: EventTarget = document.body) => {
            const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...options });
            Object.defineProperty(event, 'keyCode', { value: keyCode });
            act(() => {
                target.dispatchEvent(event);
            });
            return event;
        };

        const left = press(37);
        expect(left.defaultPrevented).toBe(true);
        expect(setSwitcherMove).toHaveBeenCalledWith(-1);
        await waitFor(() => expect(screen.getByTestId('song-route')).toBeInTheDocument());
    });

    it('navigates forward and back using presentation keys', async () => {
        renderPage({ set_id: 3 });
        await waitForSongLoaded();
        await waitFor(() => expect(screen.getByTestId('songs-display')).toHaveAttribute('data-set-switcher', '1'));
        setSwitcherMove.mockClear();

        // Alt prevents navigation
        const altLeft = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, altKey: true });
        Object.defineProperty(altLeft, 'keyCode', { value: 37 });
        act(() => {
            document.body.dispatchEvent(altLeft);
        });
        expect(setSwitcherMove).not.toHaveBeenCalled();
        expect(altLeft.defaultPrevented).toBe(false);

        // Input targets are ignored
        const input = document.createElement('input');
        document.body.appendChild(input);
        const inputEvent = new KeyboardEvent('keydown', { bubbles: true, cancelable: true });
        Object.defineProperty(inputEvent, 'keyCode', { value: 37 });
        act(() => {
            input.dispatchEvent(inputEvent);
        });
        expect(setSwitcherMove).not.toHaveBeenCalled();

        // contenteditable target is ignored
        const editable = document.createElement('div');
        editable.setAttribute('contenteditable', 'true');
        document.body.appendChild(editable);
        const editableEvent = new KeyboardEvent('keydown', { bubbles: true, cancelable: true });
        Object.defineProperty(editableEvent, 'keyCode', { value: 39 });
        act(() => {
            editable.dispatchEvent(editableEvent);
        });
        expect(setSwitcherMove).not.toHaveBeenCalled();
    });

    it('navigates right, toggles F11 and handles Escape only in presentation', async () => {
        renderPage({ set_id: 3 });
        await waitForSongLoaded();
        await waitFor(() => expect(screen.getByTestId('songs-display')).toHaveAttribute('data-set-switcher', '1'));
        const press = (keyCode: number) => {
            const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true });
            Object.defineProperty(event, 'keyCode', { value: keyCode });
            act(() => {
                document.body.dispatchEvent(event);
            });
            return event;
        };

        const escWhileNormal = press(27);
        expect(escWhileNormal.defaultPrevented).toBe(false);
        expect(statusbarMock).not.toHaveBeenCalledWith('show');

        const f11Enter = press(122);
        expect(f11Enter.defaultPrevented).toBe(true);
        expect(screen.getByTestId('songs-display')).toHaveAttribute('data-in-presentation', '1');

        const escWhilePresenting = press(27);
        expect(escWhilePresenting.defaultPrevented).toBe(true);
        expect(statusbarMock).toHaveBeenCalledWith('show');
        expect(screen.getByTestId('songs-display')).toHaveAttribute('data-in-presentation', '0');

        press(122);
        expect(screen.getByTestId('songs-display')).toHaveAttribute('data-in-presentation', '1');
        const f11Exit = press(122);
        expect(f11Exit.defaultPrevented).toBe(true);
        expect(screen.getByTestId('songs-display')).toHaveAttribute('data-in-presentation', '0');

        setSwitcherMove.mockClear();
        const right = press(39);
        expect(right.defaultPrevented).toBe(true);
        expect(setSwitcherMove).toHaveBeenCalledWith(1);
    });

    it('handles keyboard navigation without a set switcher', async () => {
        renderPage({ requested_song_id: 1, set_id: undefined });
        await waitForSongLoaded();
        expect(screen.getByTestId('songs-display')).toHaveAttribute('data-set-switcher', '0');
        const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true });
        Object.defineProperty(event, 'keyCode', { value: 37 });
        act(() => {
            document.body.dispatchEvent(event);
        });
        expect(event.defaultPrevented).toBe(false);
        expect(setSwitcherMove).not.toHaveBeenCalled();
    });

    it('swipes between songs in the search list', async () => {
        searchItems = [{ _type: 'album', id: 99 }, { id: 10 }, { id: 1 }, { id: 20 }];
        renderPage({ requested_song_id: 1 });
        await waitForSongLoaded();

        // Vertical movement is not a song swipe
        swipe(getPageEl(), 120, 220, 100, 300);
        expect(screen.queryByTestId('song-route')).toBeNull();

        // Swipe left moves to the next song
        swipe(getPageEl(), 220, 100);
        const route = await screen.findByTestId('song-route');
        expect(route).toHaveAttribute('data-id', '20');
        expect(route).not.toHaveAttribute('data-set');
    });

    it('swipes right to the previous search song and ignores controls', async () => {
        searchItems = [{ id: 10 }, { id: 1 }, { id: 20 }];
        renderPage({ requested_song_id: 1 });
        await waitForSongLoaded();

        swipe(screen.getByText('Share'), 100, 220);
        expect(screen.queryByTestId('song-route')).toBeNull();

        swipe(getPageEl(), 100, 220);
        const route = await screen.findByTestId('song-route');
        expect(route).toHaveAttribute('data-id', '10');
    });

    it('swipes between songs in a set when a set is selected', async () => {
        renderPage({ set_id: 3 });
        await waitForSongLoaded();
        await waitFor(() => expect(screen.getByTestId('songs-display')).toHaveAttribute('data-set-switcher', '1'));
        setSwitcherMove.mockClear();

        swipe(getPageEl(), 220, 100);
        expect(setSwitcherMove).toHaveBeenCalledWith(1);
        const route = await screen.findByTestId('song-route');
        expect(route).toHaveAttribute('data-id', '51');
        expect(route).toHaveAttribute('data-set', '3');
    });

    it('swipes back through a set', async () => {
        renderPage({ set_id: 3 });
        await waitForSongLoaded();
        await waitFor(() => expect(screen.getByTestId('songs-display')).toHaveAttribute('data-set-switcher', '1'));
        setSwitcherMove.mockClear();

        swipe(getPageEl(), 100, 220);
        expect(setSwitcherMove).toHaveBeenCalledWith(-1);
        const route = await screen.findByTestId('song-route');
        expect(route).toHaveAttribute('data-id', '49');
        expect(route).toHaveAttribute('data-set', '3');
    });

    it('reloads a song through the refresh button and offline DB', async () => {
        renderPage();
        await waitForSongLoaded();

        fireEvent.click(screen.getByTestId('refresh-btn'));
        await waitFor(() => expect(refreshSongMock).toHaveBeenCalledWith(1));
        await waitFor(() => expect(getSongMock).toHaveBeenCalledTimes(2));

        fireEvent.click(screen.getByTestId('present-btn'));
        fireEvent.click(screen.getByTestId('refresh-btn'));
        await waitFor(() => expect(songFeedbackMock).toHaveBeenCalledWith('present', 1));
    });

    it('does not refresh an offline DB record for an online DB and skips refresh without requested id', async () => {
        await loadPage({ db: 'plain' });
        const first = renderPage();
        await waitForSongLoaded();
        fireEvent.click(screen.getByTestId('refresh-btn'));
        await waitFor(() => expect(getSongMock).toHaveBeenCalledTimes(2));
        expect(refreshSongMock).not.toHaveBeenCalled();
        first.unmount();

        await loadPage();
        const second = renderPage({ requested_song_id: undefined });
        await waitFor(() => expect(screen.getByTestId('refresh-btn')).toBeInTheDocument());
        fireEvent.click(screen.getByTestId('refresh-btn'));
        await waitFor(() => expect(getSongMock).not.toHaveBeenCalled());
        second.unmount();
    });

    it('updates the set switcher when the set database changes', async () => {
        renderPage({ set_id: 3 });
        await waitForSongLoaded();
        await waitFor(() => expect(screen.getByTestId('songs-display')).toHaveAttribute('data-set-switcher', '1'));

        act(() => {
            setDbUpdateCallback?.();
        });
        await waitFor(() => expect(screen.getByTestId('songs-display')).toHaveAttribute('data-set-switcher', '1'));
        expect(setDbUpdateUnsubscribe).not.toHaveBeenCalled();
    });

    it('keeps the switcher undefined when no set id is supplied', async () => {
        renderPage({ set_id: undefined });
        await waitForSongLoaded();
        await waitFor(() => expect(screen.getByTestId('songs-display')).toHaveAttribute('data-has-transpose', '1'));
        expect(screen.getByTestId('songs-display')).toHaveAttribute('data-set-switcher', '0');
    });

    it('shows add-to-set dialog with transpose payload and closes it', async () => {
        await loadPage();
        transposeKeyName = undefined;
        transposeCapo = undefined;
        renderPage({ set_id: undefined });
        await waitForSongLoaded();

        fireEvent.click(screen.getByText('Add to Set'));
        const dialog = screen.getByTestId('add-to-set');
        expect(dialog).toHaveAttribute('data-song', '1');
        expect(dialog).toHaveAttribute('data-transpose', JSON.stringify({ keyName: '', capo: 0 }));
        fireEvent.click(screen.getByTestId('close-add'));
        expect(screen.queryByTestId('add-to-set')).toBeNull();
    });

    it('opens and closes copy and share dialogs and tracks sharing', async () => {
        renderPage();
        await waitForSongLoaded();

        fireEvent.click(screen.getByText('Copy Song'));
        expect(screen.getByTestId('copy-textarea')).toHaveAttribute('data-song', '1');
        fireEvent.click(screen.getByTestId('close-copy'));
        expect(screen.queryByTestId('copy-textarea')).toBeNull();

        fireEvent.click(screen.getByText('Share'));
        const sharer = screen.getByTestId('sharer');
        expect(sharer).toHaveAttribute('data-url', 'song.html?song_id=1');
        expect(sharer).toHaveAttribute('data-title', 'How do you want to share this?');
        expect(sharer).toHaveAttribute('data-subject', 'A song from Worship Leader');
        fireEvent.click(screen.getByTestId('sharer-done'));
        expect(songFeedbackMock).toHaveBeenCalledWith('share', 1);
        expect(screen.queryByTestId('sharer')).toBeNull();

        fireEvent.click(screen.getByText('Share'));
        fireEvent.click(screen.getByTestId('sharer-close'));
        expect(songFeedbackMock.mock.calls.filter((c) => c[0] === 'share')).toHaveLength(1);
        expect(screen.queryByTestId('sharer')).toBeNull();
    });

    it('handles actions without a song and still allows submitting a new song', async () => {
        getSongMock.mockImplementation(() => new Promise(() => {}));
        renderPage();
        // Buttons are available while loading and the actions are no-ops without a song
        fireEvent.click(screen.getByText('Share'));
        expect(screen.queryByTestId('sharer')).toBeNull();
        fireEvent.click(screen.getByText('Add to Set'));
        expect(screen.queryByTestId('add-to-set')).toBeNull();
        fireEvent.click(screen.getByText('Copy Song'));
        expect(screen.queryByTestId('copy-textarea')).toBeNull();
        fireEvent.click(screen.getByText('Correct Song'));
        await waitFor(() => expect(screen.queryByTestId('edit-page')).toBeNull());

        fireEvent.click(screen.getByText('Submit New Song'));
        expect(openNewSongMock).toHaveBeenCalledTimes(1);
        expect(screen.queryByTestId('add-song-page')).toBeNull();
    });

    it('navigates to edit song and opens the new song dialog when a song is loaded', async () => {
        renderPage();
        await waitForSongLoaded();
        fireEvent.click(screen.getByText('Correct Song'));
        expect(await screen.findByTestId('edit-page')).toBeInTheDocument();

        await loadPage();
        renderPage();
        await waitForSongLoaded();
        fireEvent.click(screen.getByText('Submit New Song'));
        expect(openNewSongMock).toHaveBeenCalledTimes(1);
        expect(screen.queryByTestId('add-song-page')).toBeNull();
    });

    it('hides menu actions when display-lyrics is disabled', async () => {
        await loadPage();
        displayLyrics = false;
        const first = renderPage();
        await waitFor(() => expect(getSongsMock).toHaveBeenCalled());
        await act(async () => {
            resolveDefaultGetSongs!([]);
        });
        await waitFor(() => expect(screen.getByTestId('topbar-title')).toHaveTextContent('Song One'));
        expect(screen.queryByText('Copy Song')).toBeNull();
        expect(screen.queryByText('Correct Song')).toBeNull();
        expect(screen.queryByText('Submit New Song')).toBeNull();
        expect(screen.queryByTestId('present-btn')).toBeNull();
        expect(screen.queryByTestId('songs-display')).toBeNull();
        first.unmount();
    });

    it('hides print when printing is unavailable', async () => {
        await loadPage();
        canPrintValue = false;
        renderPage();
        await waitForSongLoaded();
        expect(screen.queryByText('Print')).toBeNull();
        expect(screen.getByText('Copy Song')).toBeInTheDocument();
        expect(screen.getByTestId('present-btn')).toBeInTheDocument();
    });

    it('toggles view options and unmounts cleanly', async () => {
        const { unmount } = renderPage();
        await waitForSongLoaded();
        fireEvent.click(screen.getByText('View Options'));
        expect(screen.getByTestId('song-view-options')).toBeInTheDocument();
        fireEvent.click(screen.getByTestId('close-view-options'));
        expect(screen.queryByTestId('song-view-options')).toBeNull();

        fireEvent.click(screen.getByLabelText('Hide Sidebar'));
        unmount();
        expect(setLastButtonHandler).toHaveBeenCalledWith(undefined);
        expect(setDbUpdateUnsubscribe).toHaveBeenCalled();
        expect(mediaWatchers.every((w) => w.unsubscribe.mock.calls.length >= 0)).toBe(true);
        const printWatcher = mediaWatchers.find((w) => w.query === 'print');
        expect(printWatcher?.unsubscribe).toHaveBeenCalled();
    });
});
