import type { PropsWithChildren, ReactNode } from 'react';
import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import { BUILD_TYPE, DEBUG } from '../globals';

type TrackerProps = PropsWithChildren<unknown>;
type GaArgs = unknown[];

// Map React routes to the page paths used by the old JQM app so existing
// analytics reports keep the same page dimensions.
export function get_analytics_path(pathname: string): string {
    if (pathname === '/' || pathname === '' || pathname === '/page-list') return '/page-list';

    const song_match = pathname.match(/^\/song\/(\d+)(?:\/\d+)?$/);
    if (song_match) return `/songinfo/${song_match[1]}`;

    if (pathname === '/settings') return '/page-settings';
    if (pathname === '/set-list') return '/page-set-list';
    if (/^\/set-view\/\d+$/.test(pathname)) return '/page-set-view';
    if (/^\/print-songbook\/\d+$/.test(pathname)) return '/page-print-songbook';
    if (pathname === '/add-song' || /^\/edit-song\/\d+$/.test(pathname)) return '/page-edit-textarea';

    return pathname;
}

let _GATracker: (props: TrackerProps) => ReactNode;
if (BUILD_TYPE == 'www') {
    delete window.ga; // in case has already been polluted by something

    _GATracker = function GATrackerWrapper({ children }: TrackerProps) {
        const location = useLocation();
        const gaRef = useRef<((...args: GaArgs) => void) | null>(() => {});
        const lastLocationRef = useRef<string | null>(null);
        const analytics_path = get_analytics_path(location.pathname);

        const sendLocation = (path: string) => {
            lastLocationRef.current = path;

            if (DEBUG) {
                console.log('sending ga for', path);
            } else {
                gaRef.current?.('set', 'page', path);
                gaRef.current?.('send', 'pageview');
            }
        };

        const loadGA = () => {
            // TODO: Should be a better way to bind to just the local scope rather than
            // requiring window.ga
            (function (i: unknown, s: unknown, o: unknown, g: unknown, r: unknown, a?: unknown, m?: unknown) {
                const win = i as Window & { GoogleAnalyticsObject: unknown; [key: string]: unknown };
                const doc = s as Document;
                const scriptStr = o as string;
                const gaStr = r as string;
                win['GoogleAnalyticsObject'] = gaStr;
                // eslint-disable-next-line @typescript-eslint/no-unused-expressions
                ((win[gaStr] =
                    win[gaStr] ||
                    function () {
                        ((win[gaStr] as any).q = (win[gaStr] as any).q || []).push(arguments);
                    }),
                    ((win[gaStr] as any).l = 1 * (new Date() as unknown as number)));
                // eslint-disable-next-line @typescript-eslint/no-unused-expressions
                ((a = doc.createElement(scriptStr)), (m = doc.getElementsByTagName(scriptStr)[0]));
                const scriptElem = a as HTMLScriptElement;
                scriptElem.async = true;
                scriptElem.src = g as string;
                (m as HTMLElement).parentNode!.insertBefore(scriptElem, m as HTMLElement);
            })(window, document, 'script', 'https://www.google-analytics.com/analytics.js', 'ga');

            gaRef.current = window.ga;
            gaRef.current?.('create', 'UA-104898800-1', 'auto');
            sendLocation(analytics_path);
        };

        const loadGARef = useRef(loadGA);
        loadGARef.current = loadGA;

        useEffect(() => {
            const timer = window.setTimeout(() => loadGARef.current(), 2000); // Load after the page started up
            return () => window.clearTimeout(timer);
        }, []);

        useEffect(() => {
            if (lastLocationRef.current !== analytics_path) {
                sendLocation(analytics_path);
            }
        }, [analytics_path]);

        return children ?? null;
    };
} else _GATracker = ({ children }: TrackerProps) => children ?? null;

export const GATracker = _GATracker;
