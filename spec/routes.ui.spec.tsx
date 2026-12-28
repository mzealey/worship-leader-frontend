import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { useEffect } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

let createSetFromUrl: ReturnType<typeof vi.fn>;
let parseSearch: ReturnType<typeof vi.fn>;
let routes: typeof import('../src/routes').routes;
let songInfoMounts = 0;
let songInfoUnmounts = 0;
let playerMode = false;

async function importRoutes() {
    vi.resetModules();
    vi.clearAllMocks();

    createSetFromUrl = vi.fn();
    parseSearch = vi.fn(() => ({}));
    songInfoMounts = 0;
    songInfoUnmounts = 0;
    playerMode = false;

    vi.doMock('../src/page/list', () => ({
        PageList: () => <div data-testid="page-list" />,
    }));
    vi.doMock('../src/page/songinfo', () => ({
        PageSongInfo: ({ requested_song_id, set_id }: { requested_song_id?: number; set_id?: number }) => {
            useEffect(() => {
                songInfoMounts++;
                return () => {
                    songInfoUnmounts++;
                };
            }, []);
            return <div data-testid="song-info" data-song={requested_song_id} data-set={set_id} />;
        },
    }));
    vi.doMock('../src/page/settings', () => ({
        PageSettings: () => <div data-testid="settings" />,
    }));
    vi.doMock('../src/page/set-list', () => ({
        PageSetList: () => <div data-testid="set-list" />,
    }));
    vi.doMock('../src/page/tuner', () => ({
        PageTuner: () => <div data-testid="tuner" />,
    }));
    vi.doMock('../src/page/set-view', () => ({
        PageSetView: ({ set_id }: { set_id: number }) => <div data-testid="set-view" data-set={set_id} />,
    }));
    vi.doMock('../src/page/page-print-songbook', () => ({
        PagePrintSongbook: ({ set_id }: { set_id: number }) => <div data-testid="print-songbook" data-set={set_id} />,
    }));
    vi.doMock('../src/page/edit', () => ({
        PageEditTextarea: ({ type }: { type: string }) => <div data-testid="edit-textarea" data-type={type} />,
        PageEditSong: () => <div data-testid="edit-song" />,
    }));
    vi.doMock('../src/page/native-prompter', () => ({
        PageNativePrompter: () => <div data-testid="native-prompter" />,
    }));
    vi.doMock('../src/component/analytics', () => ({
        GATracker: ({ children }: any) => <div data-testid="ga-tracker">{children}</div>,
    }));
    vi.doMock('../src/component/container', () => ({
        PagesContainer: ({ children }: any) => <div data-testid="pages-container">{children}</div>,
    }));
    vi.doMock('../src/component/error-boundary', () => ({
        ErrorBoundary: ({ children }: any) => <>{children}</>,
        RouteErrorBoundary: () => <div data-testid="route-error-boundary" />,
    }));
    vi.doMock('../src/i18n/with-locale', () => ({
        withLocale: (Component: any) => Component,
    }));
    vi.doMock('../src/set', () => ({
        create_set_from_url: createSetFromUrl,
    }));
    vi.doMock('../src/splash-util.es5', () => ({
        is_bot: vi.fn(() => false),
        parse_search: parseSearch,
    }));
    vi.doMock('../src/app-mode', () => ({
        useIsPlayerMode: () => playerMode,
        useAppMode: () => (playerMode ? 'player' : 'worship'),
        getAppMode: () => (playerMode ? 'player' : 'worship'),
    }));

    ({ routes } = await import('../src/routes'));
}

function renderRoute(path: string) {
    cleanup();
    const router = createMemoryRouter(routes, { initialEntries: [path] });
    render(<RouterProvider router={router} />);
    return router;
}

describe('routes', () => {
    beforeEach(async () => {
        await importRoutes();
    });

    it('renders the index and page-list routes', async () => {
        renderRoute('/');
        expect(await screen.findByTestId('page-list')).toBeInTheDocument();
        expect(screen.getByTestId('ga-tracker')).toBeInTheDocument();
        expect(screen.getByTestId('pages-container')).toBeInTheDocument();
        expect(await screen.findByTestId('native-prompter')).toBeInTheDocument();
    });

    it('renders the explicit page-list route', async () => {
        renderRoute('/page-list');
        expect(await screen.findByTestId('page-list')).toBeInTheDocument();
    });

    it('renders song info with parsed song id and optional set id', async () => {
        renderRoute('/song/123');
        const first = await screen.findByTestId('song-info');
        expect(first).toHaveAttribute('data-song', '123');

        renderRoute('/song/456/789');
        const withSet = await screen.findByTestId('song-info');
        expect(withSet).toHaveAttribute('data-song', '456');
        expect(withSet).toHaveAttribute('data-set', '789');
    });

    it('keeps the song page mounted when navigating between songs', async () => {
        const router = createMemoryRouter(routes, { initialEntries: ['/song/123'] });
        render(<RouterProvider router={router} />);
        const first = await screen.findByTestId('song-info');
        expect(first).toHaveAttribute('data-song', '123');
        await waitFor(() => expect(songInfoMounts).toBe(1));

        await act(async () => {
            await router.navigate('/song/456');
        });

        const second = await screen.findByTestId('song-info');
        expect(second).toBe(first);
        expect(second).toHaveAttribute('data-song', '456');
        expect(songInfoMounts).toBe(1);
        expect(songInfoUnmounts).toBe(0);
    });

    it('renders settings, set list and set view routes', async () => {
        renderRoute('/settings');
        expect(await screen.findByTestId('settings')).toBeInTheDocument();

        renderRoute('/set-list');
        expect(await screen.findByTestId('set-list')).toBeInTheDocument();

        renderRoute('/set-view/42');
        expect(await screen.findByTestId('set-view')).toHaveAttribute('data-set', '42');

        renderRoute('/tuner');
        expect(await screen.findByTestId('tuner')).toBeInTheDocument();
    });

    it('renders print songbook, add song and edit song routes', async () => {
        renderRoute('/print-songbook/7');
        expect(await screen.findByTestId('print-songbook')).toHaveAttribute('data-set', '7');

        renderRoute('/add-song');
        expect(await screen.findByTestId('edit-textarea')).toHaveAttribute('data-type', 'new');

        renderRoute('/edit-song/55');
        expect(await screen.findByTestId('edit-song')).toBeInTheDocument();
    });

    it('redirects unknown paths to the index', async () => {
        renderRoute('/does-not-exist');
        expect(await screen.findByTestId('page-list')).toBeInTheDocument();
    });

    describe('legacy page-set-list redirect', () => {
        it('creates a set from a new_set url and redirects to it', async () => {
            parseSearch.mockReturnValue({ new_set: '1', song_ids: '1,2', name: 'My Set' });
            createSetFromUrl.mockResolvedValue(99);

            renderRoute('/page-set-list?new_set=1&song_ids=1,2&name=My%20Set');

            expect(await screen.findByTestId('set-view')).toHaveAttribute('data-set', '99');
            expect(parseSearch).toHaveBeenCalledWith('?new_set=1&song_ids=1%2C2&name=My+Set');
            expect(createSetFromUrl).toHaveBeenCalledWith({ new_set: '1', song_ids: '1,2', name: 'My Set' });
        });

        it('creates a set from a set_uuid url', async () => {
            parseSearch.mockReturnValue({ set_uuid: 'abc' });
            createSetFromUrl.mockResolvedValue(7);

            renderRoute('/page-set-list?set_uuid=abc');

            expect(await screen.findByTestId('set-view')).toHaveAttribute('data-set', '7');
        });

        it('does not redirect when there is nothing to create', async () => {
            parseSearch.mockReturnValue({});
            renderRoute('/page-set-list');
            await vi.waitFor(() => expect(parseSearch).toHaveBeenCalled());
            expect(createSetFromUrl).not.toHaveBeenCalled();
            expect(screen.queryByTestId('set-view')).toBeNull();
        });

        it('silently ignores debounced errors and logs other failures', async () => {
            const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
            parseSearch.mockReturnValue({ set_uuid: 'abc' });
            createSetFromUrl.mockRejectedValueOnce(new Error('Debounced'));

            renderRoute('/page-set-list?set_uuid=abc');
            await vi.waitFor(() => expect(createSetFromUrl).toHaveBeenCalledTimes(1));
            await Promise.resolve();
            expect(errorSpy).not.toHaveBeenCalled();

            createSetFromUrl.mockRejectedValueOnce(new Error('server error'));
            renderRoute('/page-set-list?set_uuid=abc');
            await vi.waitFor(() => expect(errorSpy).toHaveBeenCalledWith('Failed to create set from URL', expect.any(Error)));
            expect(await screen.findByTestId('page-list')).toBeInTheDocument();
        });
    });

    describe('Player mode redirects', () => {
        it('redirects worship-only routes back to search', async () => {
            playerMode = true;
            renderRoute('/tuner');
            expect(await screen.findByTestId('page-list')).toBeInTheDocument();

            renderRoute('/add-song');
            expect(await screen.findByTestId('page-list')).toBeInTheDocument();

            renderRoute('/edit-song/55');
            expect(await screen.findByTestId('page-list')).toBeInTheDocument();
            expect(screen.queryByTestId('edit-song')).toBeNull();
        });

        it('redirects print songbook to the playlist', async () => {
            playerMode = true;
            renderRoute('/print-songbook/7');
            expect(await screen.findByTestId('set-view')).toHaveAttribute('data-set', '7');
            expect(screen.queryByTestId('print-songbook')).toBeNull();
        });

        it('still renders playlists, song pages and settings', async () => {
            playerMode = true;
            renderRoute('/set-view/42');
            expect(await screen.findByTestId('set-view')).toHaveAttribute('data-set', '42');

            renderRoute('/song/12/42');
            expect(await screen.findByTestId('song-info')).toHaveAttribute('data-set', '42');

            renderRoute('/settings');
            expect(await screen.findByTestId('settings')).toBeInTheDocument();
        });
    });
});
