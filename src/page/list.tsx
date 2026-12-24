import { t } from '@lingui/core/macro';
import { Typography } from '@mui/material';
import clsx from 'clsx';
import { useEffect } from 'react';
import { useIsPlayerMode } from '../app-mode';
import { SearchArea } from '../component/search-area';
import { SongList } from '../component/song-list';
import type { DBSearch } from '../db-search';
import { useSearchStore } from '../db-search';

import { usePagePadding } from '../page-padding';
import { scroll_to } from '../util';

// Attempt to reload this page with the scroll at where we were when we left
// it, very useful for mobile devices
let _last_scroll_position = 0;
let last_search: DBSearch | undefined;
const cache_scroll_position = () => (_last_scroll_position = document.documentElement.scrollTop);

// If the search changes from another page then reset our page position here
useSearchStore.subscribe((state) => {
    const { current_search } = state;
    if (last_search != current_search) {
        last_search = current_search;
        _last_scroll_position = 0;
    }
});

export const PageList = () => {
    const isPlayer = useIsPlayerMode();
    const pagePaddingTop = usePagePadding((state) => state.top);

    useEffect(() => {
        document.addEventListener('scroll', cache_scroll_position);
        scroll_to(document.documentElement, _last_scroll_position, undefined);

        return () => {
            document.removeEventListener('scroll', cache_scroll_position);
        };
    }, []);

    return (
        <div className={clsx('list-page', isPlayer && 'player-list-page')}>
            <div className="list-main">
                <div className="list-hero">
                    <Typography component="h1" variant="h1" className="list-hero-title">
                        {t`Search`}
                    </Typography>
                </div>

                <div className="list-header" style={{ top: pagePaddingTop }}>
                    <SearchArea />
                </div>

                <div className="list-results">
                    <SongList container={document} />
                </div>
            </div>
        </div>
    );
};
