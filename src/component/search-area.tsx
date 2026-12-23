import { t } from '@lingui/core/macro';
import { IconButton, InputAdornment } from '@mui/material';
import clsx from 'clsx';
import { lazy, Suspense, useEffect, useState } from 'react';
import { Navigate } from 'react-router';
import { create } from 'zustand';
import { useIsPlayerMode } from '../app-mode';
import { DelayedDBInput } from '../component/delayed-db-input';
import { DropDownIcon } from '../component/dropdown-icon';
import { useSearchStore } from '../db-search';
import { DEBUG } from '../globals';

import type { CreateSetOptions } from '../set';
import { create_set_from_url } from '../set';
import { updateSetting } from '../settings-store';
import { parse_search } from '../splash-util.es5';
import * as Icon from './icons';
import { Theme } from './theme';

const LazySearchFilters = lazy(() => import('../component/search-filters').then((m) => ({ default: m.SearchFilters })));

// Zustand store survives HMR reloads during development but resets on full page reload
const useSearchDropdownStore = create<{ open: boolean; toggle: () => void }>((set) => ({
    open: false,
    toggle: () => set((s) => ({ open: !s.open })),
}));

export interface SearchAreaProps {
    thin?: boolean;
}

function SearchAreaBase(props: SearchAreaProps) {
    const { thin } = props;

    const search = useSearchStore((state) => state.filters.search);
    const isPlayer = useIsPlayerMode();
    const has_custom_value = useSearchStore((state) => {
        const { lang } = state.filters;
        const hasNonDefaultLang = lang !== undefined && lang !== 'all';
        if (isPlayer) {
            return Object.keys(state.tags).length > 0 || hasNonDefaultLang || (!!state.filters.album_id && state.filters.album_id !== '');
        }
        // Check if any non-default filters are set
        const { order_by: _order_by, search: _search, lang: _lang, ...otherFilters } = state.filters;
        const hasOtherFilters = Object.values(otherFilters).some((value) => value !== undefined);

        return Object.keys(state.sources).length > 0 || Object.keys(state.tags).length > 0 || hasOtherFilters || hasNonDefaultLang;
    });

    const [cur_value, setCurValue] = useState('');
    const show_dropdown = useSearchDropdownStore((s) => s.open);
    const toggleDropdown = useSearchDropdownStore((s) => s.toggle);
    const [redirect, setRedirect] = useState<{ to: string } | undefined>(undefined);

    useEffect(() => {
        setCurValue(search || '');
    }, [search]);

    const immediate_search = (input: string) => {
        setCurValue(input);

        if (/^nocopyright$/i.test(input)) {
            updateSetting('observe-copyright', false);
            setCurValue('');
            useSearchStore.getState().setFilters({ search: '' });
            return true;
        } else if (DEBUG && /^forcecopyright$/i.test(input)) {
            updateSetting('observe-copyright', true);
            setCurValue('');
            useSearchStore.getState().setFilters({ search: '' });
            return true;
        } else if (/\bsong_id=\d+/i.test(input)) {
            // someone pasted a url of a single song
            const [, song_id] = input.match(/song_id=(\d+)/i) || [];
            const songSearch = `i${song_id}`;
            setCurValue(songSearch);
            useSearchStore.getState().setFilters({ search: songSearch });
            return true;
        } else if (/^\s*http.*#page-set-list.*/i.test(input)) {
            // Someone pasted set url in to the search box...
            const search = input.replace(/^\s+|\s+$/g, '').replace(/^\s*http.*#page-set-list/, '');
            const details = parse_search(search) as CreateSetOptions;

            // TODO: Merge this code with OldSetList component
            if ((details.new_set && details.song_ids) || details.set_uuid) {
                setCurValue('');
                useSearchStore.getState().setFilters({ search: '' });
                create_set_from_url(details)
                    .then((set_id) => setRedirect({ to: `/set-view/${set_id}` }))
                    .catch((err) => {
                        if (err?.message !== 'Debounced') console.error('Failed to create set from URL', err);
                    });
                return true;
            }
        }
        return false;
    };

    const updateSearch = (v: string) => {
        useSearchStore.getState().setFilters({ search: v });
        setCurValue(v);
    };

    return (
        <div className="search-area">
            {redirect ? <Navigate {...redirect} /> : null}
            <DelayedDBInput
                placeholder={t`Search by title, phrase or song number`}
                title={t`Search by title, phrase or song number`}
                value={cur_value}
                immediateOnChange={immediate_search}
                onChange={updateSearch}
                fullWidth
                startAdornment={
                    <InputAdornment position="start">
                        <Icon.Search />
                    </InputAdornment>
                }
                endAdornment={
                    <IconButton
                        onClick={toggleDropdown}
                        color="inherit"
                        title={t`Show more search options`}
                        aria-label={t`Show more search options`}
                        size="small"
                        className={clsx('search-options-btn', has_custom_value && 'has-custom-value')}
                    >
                        <DropDownIcon collapsed={!show_dropdown} />
                    </IconButton>
                }
            />

            {show_dropdown ? (
                <Suspense fallback={null}>
                    <LazySearchFilters thin={thin} />
                </Suspense>
            ) : null}
        </div>
    );
}

export function SearchArea(props: SearchAreaProps) {
    return (
        <Theme section="Inverted">
            <SearchAreaBase {...props} />
        </Theme>
    );
}
