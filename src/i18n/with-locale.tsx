import type { ComponentType } from 'react';
import { useSyncExternalStore } from 'react';
import { i18n } from './runtime';

function subscribe(on_change: () => void) {
    return i18n.on('change', on_change);
}

function get_locale() {
    return i18n.locale;
}

/**
 * Wrap a route component so it re-renders when the active Lingui locale changes.
 *
 * React Router memoizes route trees, while Lingui's `t` macro reads the shared
 * i18n instance directly. Subscribing to locale changes here makes the route
 * respond without remounting the page.
 */
export function withLocale<P extends object>(Component: ComponentType<P>): ComponentType<P> {
    function LocaleAwareRoute(props: P) {
        useSyncExternalStore(subscribe, get_locale);
        return <Component {...props} />;
    }

    return LocaleAwareRoute;
}
