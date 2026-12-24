import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { createHashRouter, RouterProvider } from 'react-router';
import { Spinner } from '../component/spinner';
import { DB, DB_AVAILABLE, on_dbload_failed } from '../db';
import { get_db_chosen_langs, save_db_chosen_langs } from '../db/common';
import { is_firsttime } from '../globals';
import { is_locale, useAppLang } from '../i18n';
import { get_app_languages } from '../langdetect.es5';

import { set_navigator } from '../navigation';
import { routes } from '../routes';
import { get_default_db_languages } from '../song-languages';
import { detect_bot, gup, is_bot } from '../splash-util.es5';

const LazyPageDbLoadFailed = lazy(() => import('../page/dbload-failed').then((m) => ({ default: m.PageDbLoadFailed })));
const LazyPageDbLangs = lazy(() => import('../page/db-langs').then((m) => ({ default: m.PageDbLangs })));
const LazyPageFirsttimeWelcome = lazy(() => import('../page/firsttime-welcome').then((m) => ({ default: m.PageFirsttimeWelcome })));

let resolveFirsttimeShown!: () => void;
const firsttime_shown = new Promise<void>((resolve) => {
    resolveFirsttimeShown = resolve;
});

enum AppState {
    Loading,
    FirsttimeScreenRequired,
    DbInitializing,
    DbInitialized,
    NeedsLanguageSelection,
    Running,
    DbLoadFailed,
}

const hide_splash = () => {
    // Remove the non-React splash screen
    if (!document.documentElement.classList.contains('show-splash')) return;

    document.documentElement.classList.remove('show-splash'); // Reveal the app

    setTimeout(() => {
        document.documentElement.classList.remove('splash-available'); // Enable scrolling etc

        // Free up some DOM
        const elem = document.getElementById('load-splash-screen');
        if (elem && elem.parentNode) elem.parentNode.removeChild(elem);
    }, 500);
};

const update_splash_progress = (progress: number) => {
    const elem = document.getElementById('load-splash-screen');
    if (!elem) return;
    const clamped = Math.max(0, Math.min(1, progress));
    const percent = Math.round(clamped * 100);
    elem.querySelector<HTMLElement>('.splash-progress-wrap')?.classList.add('active');
    const label = elem.querySelector<HTMLElement>('.splash-percent');
    if (label) label.textContent = `${percent}%`;
    const bar = elem.querySelector<HTMLElement>('.splash-progress > span');
    if (bar) bar.style.width = `${percent}%`;
};

export const App = () => {
    const [appState, setAppState] = useState<AppState>(AppState.Loading);
    const [db_updating, setDbUpdating] = useState(false);
    const [db_progress, setDbProgress] = useState<number | undefined>(undefined);
    const { setLanguage } = useAppLang.getState();
    const failedRef = useRef(false);

    // Track startup process and set the state of the view accordingly
    useEffect(() => {
        let cancelled = false;
        const dbload_failed_sub = on_dbload_failed.subscribe(() => {
            if (cancelled) return;
            failedRef.current = true;
            setAppState(AppState.DbLoadFailed);
        });

        (async () => {
            // Legacy location handling: detect referral URLs. This predates the React Router setup
            // and runs before it initialises. Do not strip query strings from hashes as legacy routes
            // such as #songinfo?song_id=... and #page-set-list?... need them.
            if (!window.location.hash) {
                // Check to see if we came via sitemap or share with a ?song_id= normal search parameter
                const fake_search_hash = '#' + window.location.search;
                let start_song_id = gup('song_id', fake_search_hash);

                // Check to see if we came via /title-i123
                if (!start_song_id) [, start_song_id] = window.location.pathname.match(/^\/.*-i(\d+)$/) || [];

                // Probably came from a search engine referral, only use online db.
                if (start_song_id) {
                    window.location.hash = `#/song/${start_song_id}`; // this is pre any Router setup so should be fine
                }
            }

            // Ensure UI language pack is loaded
            const first_valid_lang = get_app_languages().find((lang) => is_locale(lang));
            await setLanguage(first_valid_lang || 'en');
            if (cancelled) return;

            // Wait for async bot detection so the first screen and the database
            // choice are consistent (bots must always use the online DB).
            const bot = await detect_bot();
            if (cancelled) return;

            // Figure out the state we need to set. Don't show firsttime page to bots
            if (!bot && is_firsttime) {
                setAppState(AppState.FirsttimeScreenRequired);
                hide_splash();
                await firsttime_shown;
                if (cancelled) return;
            }
            console.log('firsttime shown');

            setAppState(AppState.DbInitializing);

            const db = await DB_AVAILABLE;
            if (cancelled || failedRef.current) return;
            console.log('db available');
            setAppState(AppState.DbInitialized);
            const on_db_progress = (progress: number) => {
                if (cancelled) return;
                update_splash_progress(progress);
                setDbUpdating(true);
                setDbProgress(progress);
            };

            if (get_db_chosen_langs().length) {
                // Update the database before showing the main UI. Progress is
                // reported to the startup spinner so users see what is happening.
                setDbUpdating(true);
                db.populate_db(true, on_db_progress).catch((e) => {
                    console.error('Failed to populate database:', e);
                    if (cancelled) return;
                    failedRef.current = true;
                    setAppState(AppState.DbLoadFailed);
                });
            } else {
                // If we were called from a bot or direct from the web, then don't prompt the user for language selection;
                // rather pull a default list from the browser and set it to that, and assume that we will fall-through to
                // online db
                if (bot || is_bot()) {
                    save_db_chosen_langs(get_default_db_languages());
                    setDbUpdating(true);
                    await db.populate_db(true, on_db_progress);
                    if (cancelled) return;
                } else {
                    // Default case on first load is to show db-langs page so user can select them. Once the languages are
                    // selected, populate_db() will be called from that page and app initialization sequence will continue.
                    setAppState(AppState.NeedsLanguageSelection);
                    hide_splash();
                }
            }
            console.log('db initialized');
            await DB; // This blocks until the user has chosen DB languages and the DB is correctly populated
            if (cancelled || failedRef.current) return;
            setAppState(AppState.Running);
            hide_splash();
        })().catch((e) => {
            console.error('Failed to initialise app:', e);
            if (cancelled) return;
            failedRef.current = true;
            setAppState(AppState.DbLoadFailed);
        });

        return () => {
            cancelled = true;
            dbload_failed_sub.unsubscribe();
        };
    }, [setLanguage]);

    // Go through the various startup phases of the app showing the
    // appropriate page without modifying the hash at the correct times.
    // Once all startup is done then we can go into the router.
    if (appState == AppState.FirsttimeScreenRequired) {
        return (
            <Suspense fallback={<Spinner message_code="initializing" />}>
                <LazyPageFirsttimeWelcome onComplete={() => resolveFirsttimeShown()} />
            </Suspense>
        );
    }

    if (appState < AppState.DbInitialized) {
        return <Spinner message_code="initializing" />;
    }

    if (appState == AppState.NeedsLanguageSelection) {
        return (
            <Suspense fallback={<Spinner message_code="initializing" />}>
                <LazyPageDbLangs onClose={() => setAppState(AppState.Running)} />
            </Suspense>
        );
    }

    if (appState == AppState.DbLoadFailed) {
        return (
            <Suspense fallback={<Spinner />}>
                <LazyPageDbLoadFailed />
            </Suspense>
        );
    }

    if (appState != AppState.Running) {
        return db_updating ? <Spinner message_code="updating" progress={db_progress} /> : <Spinner message_code="initializing" />;
    }

    return <AppRouter />;
};

function AppRouter() {
    const router = useMemo(() => createHashRouter(routes), []);

    useEffect(() => {
        set_navigator((to) => router.navigate(to));
        return () => set_navigator(undefined);
    }, [router]);

    return <RouterProvider router={router} />;
}
