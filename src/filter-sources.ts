import { useSearchStore } from './db-search';
import { force_song_list_page } from './navigation';

export function toggle_filter_source(source_id: number, with_reset?: boolean, state?: boolean) {
    if (with_reset) useSearchStore.getState().resetSourceFilter();

    // If state is explicitly provided, use it; otherwise toggle based on current presence
    const currentSources = useSearchStore.getState().sources;
    const targetState = state !== undefined ? state : !(source_id in currentSources);

    useSearchStore.getState().updateSourceFilter({ [source_id]: targetState ? 1 : undefined });
}

// Set the search to a single source, clearing the search text and any other
// source filters, and switch to the list page if it isn't visible.
export function set_filter_source(source_id: number, state?: boolean) {
    const currentSources = useSearchStore.getState().sources;
    const targetState = state !== undefined ? state : !(source_id in currentSources);

    useSearchStore.getState().setFiltersAndSources({ search: '' }, targetState ? { [source_id]: 1 } : {});
    force_song_list_page();
}
