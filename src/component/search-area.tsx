import { Box, IconButton, InputAdornment } from '@mui/material';
import { useEffect, useState } from 'react';
import { Navigate } from 'react-router';
import { create } from 'zustand';
import { DropDownIcon } from '../component/basic';
import { DelayedDBInput } from '../component/delayed-db-input';
import { SearchFilters } from '../component/search-filters';
import { useSearchStore } from '../db-search';
import { DEBUG } from '../globals';
import { useTranslation } from '../langpack';
import type { CreateSetOptions } from '../set';
import { create_set_from_url } from '../set';
import { updateSetting } from '../settings-store';
import { parse_search } from '../splash-util.es5';
import * as Icon from './icons';
import { Theme } from './theme';

// Zustand store survives HMR reloads during development but resets on full page reload
const useSearchDropdownStore = create<{ open: boolean; toggle: () => void }>((set) => ({
    open: false,
    toggle: () => set((s) => ({ open: !s.open })),
}));

export interface SearchAreaProps {
    thin?: boolean;
}

function SearchAreaBase(props: SearchAreaProps) {
    const { t } = useTranslation();
    const { thin } = props;

    const search = useSearchStore((state) => state.filters.search);
    const has_custom_value = useSearchStore((state) => {
        // Check if any non-default filters are set
        const { order_by: _order_by, search: _search, lang, ...otherFilters } = state.filters;
        const hasOtherFilters = Object.values(otherFilters).some((value) => value !== undefined);
        const hasNonDefaultLang = lang !== undefined && lang !== 'all';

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
        <Box
            sx={(theme) => ({
                background: theme.palette.background.gradient,
                px: 1.25,
            })}
        >
            {redirect ? <Navigate {...redirect} /> : null}
            <DelayedDBInput
                placeholder={t('search_placeholder')}
                title={t('search_placeholder')}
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
                        title={t('more_search_options')}
                        size="small"
                        sx={
                            has_custom_value
                                ? {
                                      backgroundColor: 'rgba(255, 255, 255, 0.15)',
                                      animation: 'filter_pulse 2s ease-in-out infinite',
                                      '&:hover': { backgroundColor: 'rgba(255, 255, 255, 0.35)', animation: 'none' },
                                      '@keyframes filter_pulse': {
                                          '0%': { backgroundColor: 'rgba(255, 255, 255, 0.1)' },
                                          '50%': { backgroundColor: 'rgba(255, 255, 255, 0.3)' },
                                          '100%': { backgroundColor: 'rgba(255, 255, 255, 0.1)' },
                                      },
                                  }
                                : undefined
                        }
                    >
                        <DropDownIcon collapsed={!show_dropdown} />
                    </IconButton>
                }
            />

            {show_dropdown ? <SearchFilters thin={thin} /> : null}
        </Box>
    );
}

export function SearchArea(props: SearchAreaProps) {
    return (
        <Theme section="Inverted">
            <SearchAreaBase {...props} />
        </Theme>
    );
}
