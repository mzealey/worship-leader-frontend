import { useSearchStore } from './db-search';
import { force_song_list_page } from './navigation';

// Set the search text, run the search straight away, and switch the site to song listing page if required
export function set_search_text(search: string) {
    useSearchStore.getState().setFilters({ search });
    force_song_list_page();
}
