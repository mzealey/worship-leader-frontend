import { beforeEach, describe, expect, it, vi } from 'vitest';
import { force_song_list_page, is_song_list_visible, set_navigator } from '../src/navigation';

describe('navigation', () => {
    beforeEach(() => {
        document.body.innerHTML = '';
        window.history.replaceState({}, '', '/');
        set_navigator(undefined);
    });

    it('treats list routes as visible', () => {
        window.location.hash = '#/';
        expect(is_song_list_visible()).toBe(true);

        window.location.hash = '#/page-list';
        expect(is_song_list_visible()).toBe(false);
    });

    it('keeps the song page open when the sidebar is visible', () => {
        window.location.hash = '#/song/1';
        document.body.innerHTML = '<div id="sidebar"></div>';

        expect(is_song_list_visible()).toBe(true);

        const navigate = vi.fn();
        set_navigator(navigate);
        force_song_list_page();
        expect(navigate).not.toHaveBeenCalled();
    });

    it('navigates to the list page when the sidebar is not visible', () => {
        window.location.hash = '#/song/1';
        const navigate = vi.fn();
        set_navigator(navigate);

        force_song_list_page();

        expect(navigate).toHaveBeenCalledWith('/');
    });

    it('falls back to updating the hash without a router', () => {
        window.location.hash = '#/settings';

        force_song_list_page();

        expect(window.location.hash).toBe('#/');
    });
});
