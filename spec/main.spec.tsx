import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let debugMode = false;
let setupError: Error | undefined;
let presentationReject = false;
let rootRender: ReturnType<typeof vi.fn>;
let createRootMock: ReturnType<typeof vi.fn>;
let errorReport: ReturnType<typeof vi.fn>;
let setupCalls: Record<string, ReturnType<typeof vi.fn>>;
let appElement: HTMLDivElement | null;

async function loadMain({ wait_for_render = true }: { wait_for_render?: boolean } = {}) {
    vi.resetModules();
    vi.clearAllMocks();
    errorReport = vi.fn();
    rootRender = vi.fn();
    createRootMock = vi.fn(() => ({ render: rootRender }));
    setupCalls = {
        setup_error_catcher: vi.fn(),
        init_install_prompt: vi.fn(),
        cordova_setup: vi.fn(),
        init_db: vi.fn(),
        load_song_languages: vi.fn(),
        setup_feedback_sender: vi.fn(),
        setup_feedback_prompt: vi.fn(),
        setup_fake_audio: vi.fn(),
    };
    if (setupError)
        setupCalls[setupError.message]?.mockImplementation(() => {
            throw setupError;
        });
    const presentation: ReturnType<typeof vi.fn> = vi.fn(() => (presentationReject ? Promise.reject(new Error('cast failed')) : Promise.resolve({})));

    vi.doMock('react-dom/client', () => ({ createRoot: createRootMock }));
    vi.doMock('../src/error-catcher', () => ({
        send_error_report: errorReport,
        setup_error_catcher: setupCalls.setup_error_catcher,
    }));
    vi.doMock('../src/globals', () => ({ BUILD_TYPE: 'www', DEBUG: debugMode }));
    vi.doMock('../src/fake-audio', () => ({ setup_fake_audio: setupCalls.setup_fake_audio }));
    vi.doMock('../src/component/app', () => ({ App: () => <div data-testid="app" /> }));
    vi.doMock('../src/component/error-boundary', () => ({
        ErrorBoundary: ({ children }: any) => <div data-testid="error-boundary">{children}</div>,
    }));
    vi.doMock('../src/component/notification', () => ({
        NotificationWidget: () => <div data-testid="notifications" />,
    }));
    vi.doMock('../src/component/app-feedback', () => ({
        AppFeedbackDialogHost: () => <div data-testid="feedback-dialog-host" />,
    }));
    vi.doMock('../src/component/youtube-player', () => ({
        YouTubeMiniPlayer: () => <div data-testid="youtube-mini-player" />,
    }));
    vi.doMock('../src/component/theme', () => ({
        ThemeApp: ({ children }: any) => <div data-testid="theme-app">{children}</div>,
    }));
    vi.doMock('../src/cordova-setup', () => ({ cordova_setup: setupCalls.cordova_setup }));
    vi.doMock('../src/db-init', () => ({ init_db: setupCalls.init_db }));
    vi.doMock('../src/dual-present', () => ({ get_presentation: presentation }));
    vi.doMock('../src/feedback-sender', () => ({ setup_feedback_sender: setupCalls.setup_feedback_sender }));
    vi.doMock('../src/app-feedback', () => ({ setup_feedback_prompt: setupCalls.setup_feedback_prompt }));
    vi.doMock('../src/i18n', () => ({
        useAppLang: (selector: (state: { appLang: string }) => unknown) => selector({ appLang: 'en' }),
    }));
    vi.doMock('../src/i18n/runtime', () => ({ i18n: { marker: 'i18n' } }));
    vi.doMock('@lingui/react', () => ({
        I18nProvider: ({ children }: any) => <div data-testid="i18n-provider">{children}</div>,
    }));
    vi.doMock('../src/install-prompt', () => ({ init_install_prompt: setupCalls.init_install_prompt }));
    vi.doMock('../src/persistent-storage.es5', () => {
        const store: Record<string, unknown> = { uses: 4 };
        return {
            persistentStorage: {
                getObj: vi.fn((key: string, def: unknown) => (key in store ? store[key] : def)),
                setObj: vi.fn((key: string, value: unknown) => {
                    store[key] = value;
                }),
                __store: store,
            },
        };
    });
    vi.doMock('../src/song-languages', () => ({ load_song_languages: setupCalls.load_song_languages }));

    const mod = await import('../src/main');
    if (wait_for_render) {
        await new Promise((resolve) => setTimeout(resolve, 0));
    }
    const storage = (await import('../src/persistent-storage.es5')).persistentStorage as unknown as { __store: Record<string, unknown> };
    return { mod, presentation, storage };
}

function ensureAppElement() {
    const existing = document.getElementById('app');
    if (existing) existing.remove();
    appElement = document.createElement('div');
    appElement.id = 'app';
    document.body.appendChild(appElement);
}

describe('main entry point', () => {
    beforeEach(() => {
        vi.resetModules();
        vi.clearAllMocks();
        debugMode = false;
        setupError = undefined;
        presentationReject = false;
        ensureAppElement();
    });

    afterEach(() => {
        vi.restoreAllMocks();
        document.body.innerHTML = '';
    });

    it('runs startup services, creates the React root and increments the usage counter', async () => {
        const { presentation, storage } = await loadMain();

        expect(setupCalls.setup_error_catcher).toHaveBeenCalledTimes(1);
        expect(setupCalls.init_install_prompt).toHaveBeenCalledTimes(1);
        expect(setupCalls.cordova_setup).toHaveBeenCalledTimes(1);
        expect(setupCalls.init_db).toHaveBeenCalledTimes(1);
        expect(setupCalls.load_song_languages).toHaveBeenCalledTimes(1);
        expect(setupCalls.setup_feedback_sender).toHaveBeenCalledTimes(1);
        expect(setupCalls.setup_feedback_prompt).toHaveBeenCalledTimes(1);
        expect(setupCalls.setup_fake_audio).toHaveBeenCalledTimes(1);
        expect(presentation).toHaveBeenCalledTimes(1);

        expect(createRootMock).toHaveBeenCalledWith(appElement);
        expect(rootRender).toHaveBeenCalledTimes(1);
        expect((appElement as any)._reactRoot).toBeDefined();
        expect(appElement!.innerHTML).toBe('');
        expect(storage.__store.uses).toBe(5);
    });

    it('renders the root tree with providers and app components', async () => {
        await loadMain();

        const element = rootRender.mock.calls[0][0];
        render(element);

        expect(await screen.findByTestId('i18n-provider')).toBeInTheDocument();
        expect(screen.getByTestId('theme-app')).toBeInTheDocument();
        expect(screen.getByTestId('error-boundary')).toBeInTheDocument();
        expect(screen.getByTestId('app')).toBeInTheDocument();
        expect(screen.getByTestId('youtube-mini-player')).toBeInTheDocument();
        expect(screen.getByTestId('notifications')).toBeInTheDocument();
        expect(screen.getByTestId('feedback-dialog-host')).toBeInTheDocument();
    });

    it('defers the initial render out of module evaluation', async () => {
        await loadMain({ wait_for_render: false });

        expect(rootRender).not.toHaveBeenCalled();
        await new Promise((resolve) => setTimeout(resolve, 0));
        expect(rootRender).toHaveBeenCalledTimes(1);
    });

    it('reuses an existing React root on the app element', async () => {
        const existingRoot = { render: vi.fn() };
        (appElement as any)._reactRoot = existingRoot;

        await loadMain();

        expect(createRootMock).not.toHaveBeenCalled();
        expect(existingRoot.render).toHaveBeenCalledTimes(1);
        expect(rootRender).not.toHaveBeenCalled();
    });

    it('reports setup errors and continues in non-debug mode', async () => {
        debugMode = false;
        setupError = new Error('init_db');
        const errorSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

        await loadMain();

        expect(errorReport).toHaveBeenCalledWith('startup', setupError);
        expect(rootRender).toHaveBeenCalledTimes(1);
        expect(errorSpy).not.toHaveBeenCalled();
    });

    it('rethrows setup errors in debug mode', async () => {
        debugMode = true;
        setupError = new Error('init_db');

        await expect(loadMain()).rejects.toThrow('init_db');
        expect(errorReport).not.toHaveBeenCalled();
    });

    it('warns about presentation initialization errors in debug mode', async () => {
        debugMode = true;
        presentationReject = true;
        const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

        await loadMain();
        await Promise.resolve();
        await Promise.resolve();

        expect(warnSpy).toHaveBeenCalledWith('presentation init failed', expect.any(Error));
    });

    it('ignores presentation initialization errors outside debug mode', async () => {
        debugMode = false;
        presentationReject = true;
        const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

        await loadMain();
        await Promise.resolve();
        await Promise.resolve();

        expect(warnSpy).not.toHaveBeenCalled();
    });

    it('throws when the app element is missing', async () => {
        appElement!.remove();

        await expect(loadMain()).rejects.toThrow('Could not find app element');
    });
});
