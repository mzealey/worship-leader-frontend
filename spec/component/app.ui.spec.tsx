import { act, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18nMock } from '../helpers/mocks/i18n';

let App: typeof import('../../src/component/app').App;
let isBot = false;
let chosenLangs: string[] = ['en'];
let gupResult: string | null = null;
let dbloadFailedSubscriber: (() => void) | undefined;
const populateDb = vi.fn().mockResolvedValue(undefined);
const saveChosenLangs = vi.fn();

describe('App', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        isBot = false;
        chosenLangs = ['en'];
        gupResult = null;
        dbloadFailedSubscriber = undefined;
        window.history.replaceState({}, '', '/');
        populateDb.mockReset();
        populateDb.mockResolvedValue(undefined);
        saveChosenLangs.mockClear();

        vi.doMock('../../src/i18n', createI18nMock);
        vi.doMock('../../src/db', () => ({
            DB: Promise.resolve({
                type: () => 'offline',
                get_song: vi.fn().mockResolvedValue({}),
                get_songs: vi.fn().mockResolvedValue([]),
                populate_db: vi.fn().mockResolvedValue(undefined),
                ideal_debounce: () => 300,
                get_version_string: () => '1.0',
            }),
            DB_AVAILABLE: Promise.resolve({
                type: () => 'offline',
                get_chosen_langs: vi.fn().mockResolvedValue(['en']),
                populate_db: populateDb,
                ideal_debounce: () => 300,
            }),
            on_db_change: { subscribe: vi.fn(() => ({ unsubscribe: vi.fn() })) },
            on_db_languages_update: { subscribe: vi.fn(() => ({ unsubscribe: vi.fn() })) },
            on_dbload_failed: {
                subscribe: vi.fn((fn: () => void) => {
                    dbloadFailedSubscriber = fn;
                    return { unsubscribe: vi.fn() };
                }),
            },
        }));
        vi.doMock('../../src/db/common', () => ({
            get_db_chosen_langs: vi.fn(() => chosenLangs),
            save_db_chosen_langs: saveChosenLangs,
        }));
        vi.doMock('../../src/globals', () => ({
            is_firsttime: false,
            BUILD_TYPE: 'www',
            DEBUG: false,
            APP_VERSION: '1.0',
            EVENT_SOCKET_HOST: '',
            get_client_type: () => 'www',
            get_uuid: () => 'test-uuid',
        }));
        vi.doMock('../../src/langdetect.es5', () => ({
            get_app_languages: vi.fn(() => [{ code: 'en' }]),
        }));
        vi.doMock('../../src/splash-util.es5', () => ({
            gup: vi.fn(() => gupResult),
            is_bot: vi.fn(() => isBot),
            detect_bot: vi.fn(async () => isBot),
            parse_search: vi.fn(() => ({})),
        }));
        vi.doMock('../../src/song-languages', () => ({
            get_default_db_languages: vi.fn(() => ['en']),
        }));
        vi.doMock('../../src/set', () => ({
            create_set_from_url: vi.fn(),
        }));
        vi.doMock('../../src/component/analytics', () => ({
            GATracker: ({ children }: any) => <>{children}</>,
        }));
        vi.doMock('../../src/component/container', () => ({
            PagesContainer: ({ children }: any) => <div data-testid="pages-container">{children}</div>,
        }));
        vi.doMock('../../src/component/spinner', () => ({
            Spinner: () => <div data-testid="spinner" />,
        }));
        vi.doMock('../../src/page/firsttime-welcome', () => ({
            PageFirsttimeWelcome: () => <div data-testid="firsttime-welcome" />,
        }));
        vi.doMock('../../src/page/db-langs', () => ({
            DialogDbLangs: () => <div data-testid="db-langs" />,
            PageDbLangs: () => <div data-testid="db-langs-page" />,
        }));
        vi.doMock('../../src/page/songinfo', () => ({
            PageSongInfo: () => <div data-testid="song-info" />,
        }));
        vi.doMock('../../src/page/set-view', () => ({
            PageSetView: () => <div data-testid="set-view" />,
        }));
        vi.doMock('../../src/page/page-print-songbook', () => ({
            PagePrintSongbook: () => <div data-testid="print-songbook" />,
        }));
        vi.doMock('../../src/page/set-list', () => ({
            PageSetList: () => <div data-testid="set-list" />,
        }));
        vi.doMock('../../src/page/settings', () => ({
            PageSettings: () => <div data-testid="settings" />,
        }));
        vi.doMock('../../src/page/edit', () => ({
            PageEditTextarea: () => <div data-testid="edit" />,
            PageEditSong: () => <div data-testid="edit-song" />,
        }));
        vi.doMock('../../src/page/native-prompter', () => ({
            PageNativePrompter: () => <div data-testid="native-prompter" />,
        }));
        vi.doMock('../../src/page/list', () => ({
            PageList: () => <div data-testid="page-list" />,
        }));
        vi.doMock('../../src/page/dbload-failed', () => ({
            PageDbLoadFailed: () => <div data-testid="db-load-failed" />,
        }));

        const mod = await import('../../src/component/app');
        App = mod.App;
    });

    it('renders the app shell', () => {
        const { container } = render(<App />);
        expect(container).toBeTruthy();
    });

    it('stops initialising after unmount', async () => {
        isBot = true;
        chosenLangs = [];

        const { unmount } = render(<App />);
        unmount();
        await new Promise((resolve) => setTimeout(resolve, 0));

        expect(saveChosenLangs).not.toHaveBeenCalled();
        expect(populateDb).not.toHaveBeenCalled();
    });

    it('populates the database for bots that have no chosen languages', async () => {
        isBot = true;
        chosenLangs = [];

        render(<App />);

        await waitFor(() => {
            expect(saveChosenLangs).toHaveBeenCalledWith(['en']);
            expect(populateDb).toHaveBeenCalledWith(true, expect.any(Function));
        });
    });

    it('shows the loading percentage on the splash screen only once a foreground database reload reports progress', async () => {
        const splash = document.createElement('div');
        splash.id = 'load-splash-screen';
        splash.innerHTML = '<div class="splash-progress-wrap"><div class="splash-progress"><span></span></div><div class="splash-percent"></div></div>';
        document.body.appendChild(splash);
        populateDb.mockImplementationOnce((_background: boolean, on_progress: (progress: number) => void) => {
            on_progress(0.37);
            return Promise.resolve();
        });

        render(<App />);

        const progress = splash.querySelector('.splash-progress-wrap')!;
        await waitFor(() => expect(progress).toHaveClass('active'));
        expect(splash.querySelector('.splash-percent')).toHaveTextContent('37%');
        expect(splash.querySelector<HTMLElement>('.splash-progress > span')!.style.width).toBe('37%');
        splash.remove();
    });

    it('preserves legacy hash query routes', async () => {
        window.history.replaceState({}, '', '/#songinfo?song_id=123');

        render(<App />);

        await waitFor(() => {
            expect(window.location.hash).toBe('#/song/123');
        });
    });

    it('redirects ?song_id referrals to the song route', async () => {
        gupResult = '123';
        window.history.replaceState({}, '', '/?song_id=123');

        render(<App />);

        await waitFor(() => {
            expect(window.location.hash).toBe('#/song/123');
        });
    });

    it('redirects /title-i123 paths to the song route', async () => {
        window.history.replaceState({}, '', '/some-title-i123');

        render(<App />);

        await waitFor(() => {
            expect(window.location.hash).toBe('#/song/123');
        });
    });

    it('shows the database load failed page when db initialization reports failure', async () => {
        render(<App />);

        await waitFor(() => expect(dbloadFailedSubscriber).toBeDefined());
        act(() => dbloadFailedSubscriber!());

        expect(await screen.findByTestId('db-load-failed')).toBeInTheDocument();
    });

    it('shows the database load failed page when population fails', async () => {
        populateDb.mockRejectedValueOnce(new Error('populate failed'));

        render(<App />);

        expect(await screen.findByTestId('db-load-failed')).toBeInTheDocument();
    });
});
