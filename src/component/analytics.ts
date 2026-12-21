import type { PropsWithChildren, ReactNode } from 'react';
import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import { BUILD_TYPE, DEBUG } from '../globals';

type TrackerProps = PropsWithChildren<unknown>;

const GA_MEASUREMENT_ID = 'G-GV9FDRPHKZ';

// Map React routes to the page paths used by the old JQM app so existing
// analytics reports keep the same page dimensions.
export function get_analytics_path(pathname: string): string {
    if (pathname === '/' || pathname === '' || pathname === '/page-list') return '/page-list';

    const song_match = pathname.match(/^\/song\/(\d+)(?:\/\d+)?$/);
    if (song_match) return `/songinfo/${song_match[1]}`;

    if (pathname === '/settings') return '/page-settings';
    if (pathname === '/set-list') return '/page-set-list';
    if (pathname === '/tuner') return '/page-tuner';
    if (/^\/set-view\/\d+$/.test(pathname)) return '/page-set-view';
    if (/^\/print-songbook\/\d+$/.test(pathname)) return '/page-print-songbook';
    if (pathname === '/add-song' || /^\/edit-song\/\d+$/.test(pathname)) return '/page-edit-textarea';

    return pathname;
}

let _GATracker: (props: TrackerProps) => ReactNode;
if (BUILD_TYPE == 'www') {
    _GATracker = function GATrackerWrapper({ children }: TrackerProps) {
        const location = useLocation();
        const lastLocationRef = useRef<string | null>(null);
        const analytics_path = get_analytics_path(location.pathname);

        const sendLocation = (path: string) => {
            lastLocationRef.current = path;

            if (DEBUG) {
                console.log('sending ga for', path);
            } else {
                window.gtag?.('event', 'page_view', { page_path: path });
            }
        };

        const loadGA = () => {
            window.dataLayer = window.dataLayer || [];
            window.gtag = function gtag() {
                // GA4 expects the Arguments object pushed into dataLayer

                window.dataLayer.push(arguments);
            };
            window.gtag('js', new Date());
            window.gtag('config', GA_MEASUREMENT_ID, { send_page_view: false });

            const script = document.createElement('script');
            script.async = true;
            script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
            document.head.appendChild(script);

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
