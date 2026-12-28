import { lazy, Suspense, useEffect, useState } from 'react';
import type { RouteObject } from 'react-router';
import { Navigate, Outlet, useLocation, useParams, useSearchParams } from 'react-router';
import { useIsPlayerMode } from './app-mode';
import { GATracker } from './component/analytics';
import { PagesContainer } from './component/container';
import { ErrorBoundary, RouteErrorBoundary } from './component/error-boundary';
import { BUILD_TYPE, get_client_type } from './globals';
import { withLocale } from './i18n/with-locale';
import { PageList } from './page/list';
import type { CreateSetOptions } from './set';
import { create_set_from_url } from './set';
import { is_bot, parse_search } from './splash-util.es5';

const LazyPageNativePrompter = lazy(() => import('./page/native-prompter').then((m) => ({ default: m.PageNativePrompter })));

function NativePrompterGate() {
    // The prompter is a no-op outside the web app and for bots, so avoid
    // fetching its chunk at all in those cases.
    if (BUILD_TYPE !== 'www' || get_client_type() !== 'www' || is_bot()) return null;
    return (
        <Suspense fallback={null}>
            <LazyPageNativePrompter />
        </Suspense>
    );
}

function AppShell() {
    const location = useLocation();
    return (
        <GATracker>
            <NativePrompterGate />
            <PagesContainer>
                <ErrorBoundary resetKey={location.pathname + location.search} className="page-error-boundary">
                    <Suspense fallback={null}>
                        <Outlet />
                    </Suspense>
                </ErrorBoundary>
            </PagesContainer>
        </GATracker>
    );
}

// Exported for testing legacy URL redirects
export function OldSongInfo() {
    const [searchParams] = useSearchParams();
    let song_path = searchParams.get('song_id');
    if (!song_path) return <Navigate to="/" />;

    const set_id = searchParams.get('set_id');
    if (set_id) song_path += '/' + set_id;
    return <Navigate to={`/song/${song_path}`} />;
}

function OldSetList() {
    const [searchParams] = useSearchParams();
    const [redirect, setRedirect] = useState<string | null>(null);

    useEffect(() => {
        const search = '?' + searchParams.toString();
        const details = parse_search(search) as unknown as CreateSetOptions;
        if ((details.new_set && details.song_ids) || details.set_uuid) {
            create_set_from_url(details)
                .then((set_id: number) => setRedirect(`/set-view/${set_id}`))
                .catch((err) => {
                    if (err?.message !== 'Debounced') {
                        console.error('Failed to create set from URL', err);
                        setRedirect('/');
                    }
                });
        }
    }, [searchParams]);

    return redirect ? <Navigate to={redirect} /> : null;
}

export const routes: RouteObject[] = [
    {
        Component: withLocale(AppShell),
        errorElement: <RouteErrorBoundary />,
        children: [
            { index: true, Component: withLocale(PageList) },
            { path: 'page-list', Component: withLocale(PageList) },
            {
                path: 'song/:song_id',
                lazy: async () => {
                    const { PageSongInfo } = await import('./page/songinfo');
                    return {
                        Component: withLocale(function PageSongInfoRoute() {
                            const { song_id, set_id } = useParams();
                            return <PageSongInfo requested_song_id={song_id ? parseInt(song_id) : undefined} set_id={set_id ? parseInt(set_id) : undefined} />;
                        }),
                    };
                },
            },
            {
                path: 'song/:song_id/:set_id',
                lazy: async () => {
                    const { PageSongInfo } = await import('./page/songinfo');
                    return {
                        Component: withLocale(function PageSongInfoRoute() {
                            const { song_id, set_id } = useParams();
                            return <PageSongInfo requested_song_id={song_id ? parseInt(song_id) : undefined} set_id={set_id ? parseInt(set_id) : undefined} />;
                        }),
                    };
                },
            },
            {
                path: 'settings',
                lazy: async () => {
                    const { PageSettings } = await import('./page/settings');
                    return { Component: withLocale(PageSettings) };
                },
            },
            {
                path: 'tuner',
                lazy: async () => {
                    const { PageTuner } = await import('./page/tuner');
                    return {
                        Component: withLocale(function PageTunerRoute() {
                            const isPlayer = useIsPlayerMode();
                            if (isPlayer) return <Navigate to="/" replace />;
                            return <PageTuner />;
                        }),
                    };
                },
            },
            {
                path: 'set-list',
                lazy: async () => {
                    const { PageSetList } = await import('./page/set-list');
                    return { Component: withLocale(PageSetList) };
                },
            },
            {
                path: 'set-view/:set_id',
                lazy: async () => {
                    const { PageSetView } = await import('./page/set-view');
                    return {
                        Component: withLocale(function PageSetViewRoute() {
                            const { set_id } = useParams();
                            return <PageSetView set_id={set_id ? parseInt(set_id) : 0} />;
                        }),
                    };
                },
            },
            {
                path: 'print-songbook/:set_id',
                lazy: async () => {
                    const m = await import('./page/page-print-songbook');
                    const P = m.PagePrintSongbook;
                    return {
                        Component: withLocale(function PagePrintSongbookRoute() {
                            const { set_id: sid } = useParams();
                            const isPlayer = useIsPlayerMode();
                            if (isPlayer) return <Navigate to={`/set-view/${sid ? parseInt(sid) : 0}`} replace />;
                            return <P set_id={sid ? parseInt(sid) : 0} />;
                        }),
                    };
                },
            },
            {
                path: 'add-song',
                lazy: async () => {
                    const m = await import('./page/edit');
                    return {
                        Component: withLocale(function PageNewSongRoute() {
                            const isPlayer = useIsPlayerMode();
                            if (isPlayer) return <Navigate to="/" replace />;
                            return <m.PageEditTextarea type="new" />;
                        }),
                    };
                },
            },
            {
                path: 'edit-song/:song_id',
                lazy: async () => {
                    const m = await import('./page/edit');
                    const PageEditSong = m.PageEditSong;
                    return {
                        Component: withLocale(function PageEditSongRoute() {
                            const isPlayer = useIsPlayerMode();
                            if (isPlayer) return <Navigate to="/" replace />;
                            return <PageEditSong />;
                        }),
                    };
                },
            },
            { path: 'songinfo', Component: OldSongInfo },
            { path: 'page-set-list', Component: OldSetList },
            { path: '*', element: <Navigate to="/" replace /> },
        ],
    },
];
