import { Box } from '@mui/material';
import { useEffect } from 'react';
import * as Icon from '../component/icons';
import { SearchArea } from '../component/search-area';
import { SongList } from '../component/song-list';
import { TopBar } from '../component/top-bar';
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
    const verticalPagePadding = usePagePadding((state) => state.bottom + state.top);
    const pagePaddingTop = usePagePadding((state) => state.top);

    useEffect(() => {
        document.addEventListener('scroll', cache_scroll_position);
        scroll_to(document.documentElement, _last_scroll_position, undefined);

        return () => {
            document.removeEventListener('scroll', cache_scroll_position);
        };
    }, []);

    return (
        <div className="list-page">
            <div className="side-section" style={{ height: `calc(100vh - ${verticalPagePadding}px)` }}>
                <Box component="img" src="img/search-page-side-img.svg" width={350} height={611} alt="" className="side-image" loading="eager" />
                <Icon.Search className="side-icon" />
            </div>

            <div className="list-main">
                <div className="list-header" style={{ top: pagePaddingTop }}>
                    <TopBar title="" noMenu noSpacer />
                    <SearchArea />
                </div>

                <SongList container={document} />
            </div>
        </div>
    );
};
