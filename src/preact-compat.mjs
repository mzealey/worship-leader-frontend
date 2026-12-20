// Local React compatibility entrypoint. Preact's compat layer covers almost
// everything the app and its dependencies need, but React Router 8 calls the
// React 19 `useOptimistic` hook which Preact 11 does not export yet.
import { useCallback, useState } from 'preact/hooks';

export * from 'preact/compat';
export { default } from 'preact/compat';

/**
 * Minimal implementation of React 19's useOptimistic for Preact. Preact's
 * startTransition is synchronous, so optimistic updates simply overlay the
 * latest passthrough value until the base state catches up.
 *
 * @template S, A
 * @param {S} passthrough
 * @param {(state: S, action: A) => S} [reducer]
 * @returns {[S, (action: A) => void]}
 */
export function useOptimistic(passthrough, reducer) {
    const [optimistic, set_optimistic] = useState(() => ({
        source: passthrough,
        value: passthrough,
    }));
    const current = Object.is(optimistic.source, passthrough) ? optimistic.value : passthrough;

    const update = useCallback(
        (action) => {
            set_optimistic((previous) => {
                const base = Object.is(previous.source, passthrough) ? previous.value : passthrough;
                const value = reducer ? reducer(base, action) : typeof action === 'function' ? action(base) : action;
                return { source: passthrough, value };
            });
        },
        [passthrough, reducer],
    );

    return [current, update];
}
