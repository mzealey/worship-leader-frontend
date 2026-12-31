import './main.scss';

import { send_error_report, setup_error_catcher } from './error-catcher';
import { setup_fake_audio } from './fake-audio';
import { BUILD_TYPE, DEBUG } from './globals';
setup_error_catcher();

import { I18nProvider } from '@lingui/react';
import { createRoot } from 'react-dom/client';
import { setup_feedback_prompt } from './app-feedback';
import { App } from './component/app';
import { AppFeedbackDialogHost } from './component/app-feedback';
import { ErrorBoundary } from './component/error-boundary';
import { NotificationWidget } from './component/notification';
import { ThemeApp } from './component/theme';
import { YouTubeMiniPlayer } from './component/youtube-player';
import { cordova_setup } from './cordova-setup';
import { init_db } from './db-init';
import { get_presentation } from './dual-present';
import { setup_feedback_sender } from './feedback-sender';
import { useAppLang } from './i18n';
import { i18n } from './i18n/runtime';
import { init_install_prompt } from './install-prompt';
import { persistentStorage } from './persistent-storage.es5';
import { load_song_languages } from './song-languages';
import { setup_visual_viewport_css } from './visual-viewport';

function update_usage_counter() {
    const uses = persistentStorage.getObj('uses', 0);
    persistentStorage.setObj('uses', uses + 1);
}

let _main_setup_done = false;

function register_service_worker() {
    if (!import.meta.env.PROD || BUILD_TYPE !== 'www' || !('serviceWorker' in navigator)) return;

    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js', { scope: './' }).catch((e) => {
            if (DEBUG) console.warn('Service worker registration failed', e);
        });
    });
}

function main_setup() {
    if (_main_setup_done) return;
    _main_setup_done = true;

    // Pre-React initialization: these services must be set up before the React tree
    // mounts. Consider moving stateful services (lang detection, abc2svg) into React
    // context or Zustand stores where possible.
    const setup_fns: (() => void)[] = [
        // Key init functions
        init_install_prompt,
        cordova_setup,
        init_db,

        load_song_languages,
        setup_visual_viewport_css,

        // Set up some other services
        setup_feedback_sender,
        setup_feedback_prompt,

        // Initialise casting/presentation early so cast availability is known
        // before the settings/song pages render.
        () => {
            void get_presentation().catch((e) => {
                if (DEBUG) console.warn('presentation init failed', e);
            });
        },

        // Any other fns that need calling
        setup_fake_audio,
        register_service_worker,
    ];

    // Catch and report any setup issues
    setup_fns.forEach((fn) => {
        try {
            fn();
        } catch (e) {
            if (DEBUG) throw e;
            send_error_report('startup', e);
        }
    });

    const elem = document.getElementById('app');
    if (!elem) throw new Error('Could not find app element');

    elem.innerHTML = '';

    let root = (elem as Element & { _reactRoot?: ReturnType<typeof createRoot> })._reactRoot;
    if (!root) {
        root = createRoot(elem);
        (elem as Element & { _reactRoot?: ReturnType<typeof createRoot> })._reactRoot = root;
    }

    // Preact's compat createRoot().render() renders synchronously. Deferring it
    // to a new task avoids extending the main module-evaluation task with the
    // initial render/layout, which otherwise shows up as extra total blocking time.
    setTimeout(() => root.render(<Root />), 0);

    update_usage_counter();
}

function Root() {
    // Re-render the React tree whenever the UI language changes so that all
    // components using the Lingui `t` macro pick up the new catalog.
    useAppLang((state) => state.appLang);

    return (
        <I18nProvider i18n={i18n}>
            <ThemeApp>
                <ErrorBoundary>
                    <App />
                </ErrorBoundary>
                <YouTubeMiniPlayer />
                <NotificationWidget />
                <AppFeedbackDialogHost />
            </ThemeApp>
        </I18nProvider>
    );
}

//window.fetch = undefined;     // for testing XHR fallbacks
main_setup();
