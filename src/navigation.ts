let navigate_fn: ((to: string) => void) | undefined;

export function set_navigator(fn?: (to: string) => void) {
    navigate_fn = fn;
}

export function navigate_to(to: string): void {
    if (navigate_fn) navigate_fn(to);
    else window.location.hash = '#' + to;
}

export function is_song_list_visible(): boolean {
    const path = window.location.hash.replace(/^#/, '').split('?')[0] || '/';
    if (path === '/' || path === '/page-list') return true;
    if (path.startsWith('/song/')) return !!document.getElementById('sidebar');
    return false;
}

// Switch to the song list page if a search/filter change cannot be shown on
// the current page. The old JQM app behaved the same way, but kept the song
// page open when its list sidebar was visible.
export function force_song_list_page(): void {
    if (is_song_list_visible()) return;

    if (navigate_fn) navigate_fn('/');
    else window.location.hash = '#/';
}
