import { fireEvent, screen, waitFor } from '@testing-library/react';
import { useLocation } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18nMock } from '../helpers/mocks/i18n';
import { renderWithRouter } from '../helpers/render';

let PagesContainer: typeof import('../../src/component/container').PagesContainer;
let resetPagePaddingMock: ReturnType<typeof vi.fn>;
let playerStore: any;

function LocationDisplay() {
    const location = useLocation();
    return <div data-testid="location">{location.pathname}</div>;
}

describe('PagesContainer', () => {
    const createWatcherMock = (desktopMode: boolean) =>
        vi.fn((_query: string, callback: (e: any) => void) => {
            callback({ matches: !desktopMode });
            return { unsubscribe: vi.fn() };
        });

    describe('mobile mode', () => {
        beforeEach(async () => {
            vi.resetModules();
            vi.clearAllMocks();

            vi.doMock('../../src/i18n', createI18nMock);
            vi.doMock('../../src/globals', () => ({
                match_media_watcher: createWatcherMock(false),
                get_client_type: () => 'www',
                BUILD_TYPE: 'www',
                DEBUG: false,
                EVENT_SOCKET_HOST: '',
                get_uuid: () => 'test-uuid',
            }));
            vi.doMock('../../src/page-padding', () => {
                const store = { top: 0, bottom: 0, reset: vi.fn() };
                const fn = Object.assign(
                    vi.fn((selector: (s: any) => any) => selector(store)),
                    { reset: store.reset },
                );
                return { usePagePadding: fn };
            });
            vi.doMock('../../src/component/theme', () => ({
                Theme: ({ children, section }: { children: React.ReactNode; section: string }) => <div data-testid={`theme-${section}`}>{children}</div>,
            }));
            vi.doMock('../../src/component/router-link', () => ({
                Link: ({ to, children, ...props }: any) => (
                    <a href={to} {...props}>
                        {children}
                    </a>
                ),
            }));
            vi.doMock('../../src/page/edit', () => ({
                PageEditTextarea: () => <div data-testid="page-edit" />,
            }));

            const mod = await import('../../src/component/container');
            PagesContainer = mod.PagesContainer;
        });

        it('renders bottom nav in mobile mode', () => {
            renderWithRouter(<PagesContainer />);
            expect(screen.getByTestId('theme-Bottom')).toBeInTheDocument();
        });

        it('renders the bottom nav entries in the expected order with settings then help', () => {
            renderWithRouter(<PagesContainer />);
            const links = screen.getAllByRole('link');
            expect(links.map((link) => link.getAttribute('href'))).toEqual(['/set-list', '/tuner', '/', '/settings']);
            expect(links.map((link) => link.textContent)).toEqual(['', '', '', '']);
            expect(screen.getByRole('link', { name: 'Tuner' })).toHaveAttribute('href', '/tuner');
            expect(screen.queryByRole('button', { name: 'Submit New Song' })).toBeNull();
            expect(screen.queryByRole('link', { name: 'Submit New Song' })).not.toBeInTheDocument();
            expect(screen.getByRole('button', { name: 'Help' })).toBeInTheDocument();
            expect(screen.queryByRole('link', { name: 'Song list' })).not.toBeInTheDocument();
            expect(document.querySelectorAll('.bottom-tab-label')).toHaveLength(0);
        });

        it('opens Help as a dialog over the current page without changing route', async () => {
            renderWithRouter(
                <PagesContainer>
                    <LocationDisplay />
                </PagesContainer>,
                ['/settings'],
            );

            fireEvent.click(screen.getByRole('button', { name: 'Help' }));

            expect(await screen.findByRole('heading', { name: 'Help' })).toBeInTheDocument();
            expect(screen.getByTestId('location')).toHaveTextContent('/settings');
        });

        it('renders children content', () => {
            renderWithRouter(
                <PagesContainer>
                    <div data-testid="child-content">Hello</div>
                </PagesContainer>,
            );
            expect(screen.getByTestId('child-content')).toBeInTheDocument();
        });
    });

    describe('desktop mode', () => {
        beforeEach(async () => {
            vi.resetModules();
            vi.clearAllMocks();

            vi.doMock('../../src/i18n', createI18nMock);
            vi.doMock('../../src/globals', () => ({
                match_media_watcher: createWatcherMock(true),
                get_client_type: () => 'www',
                BUILD_TYPE: 'www',
                DEBUG: false,
                EVENT_SOCKET_HOST: '',
                get_uuid: () => 'test-uuid',
            }));
            vi.doMock('../../src/page-padding', () => {
                const store = { top: 60, bottom: 0, reset: vi.fn() };
                const fn = Object.assign(
                    vi.fn((selector: (s: any) => any) => selector(store)),
                    { reset: store.reset },
                );
                return { usePagePadding: fn };
            });
            vi.doMock('../../src/component/theme', () => ({
                Theme: ({ children, section }: { children: React.ReactNode; section: string }) => <div data-testid={`theme-${section}`}>{children}</div>,
            }));
            vi.doMock('../../src/component/router-link', () => ({
                Link: ({ to, children, ...props }: any) => (
                    <a href={to} {...props}>
                        {children}
                    </a>
                ),
            }));
            vi.doMock('../../src/page/edit', () => ({
                PageEditTextarea: () => <div data-testid="page-edit" />,
            }));

            const mod = await import('../../src/component/container');
            PagesContainer = mod.PagesContainer;
        });

        it('renders desktop header', () => {
            renderWithRouter(<PagesContainer />);
            expect(screen.getByTestId('theme-Top')).toBeInTheDocument();
        });

        it('shows Return to old version in the top right of the desktop header on the /new deployment', () => {
            vi.stubGlobal('location', { origin: 'https://songs.worshipleaderapp.com', pathname: '/new/' });
            try {
                renderWithRouter(<PagesContainer />);
                const link = screen.getByRole('link', { name: 'Return to old version' });
                expect(link).toHaveAttribute('href', '/');
                expect(link).toHaveClass('return-to-old-version-link');
                const nav = link.closest('.desktop-nav');
                expect(nav).not.toBeNull();
                expect(nav!.lastElementChild).toBe(link);
            } finally {
                vi.unstubAllGlobals();
            }
        });

        it('does not render bottom nav in desktop mode', () => {
            renderWithRouter(<PagesContainer />);
            expect(screen.queryByTestId('theme-Bottom')).not.toBeInTheDocument();
        });

        it('opens Submit New Song as a dialog over the current page without changing route', async () => {
            renderWithRouter(
                <PagesContainer>
                    <LocationDisplay />
                </PagesContainer>,
                ['/settings'],
            );

            fireEvent.click(screen.getByRole('button', { name: 'Submit New Song' }));

            expect(await screen.findByTestId('page-edit')).toBeInTheDocument();
            expect(screen.getByTestId('location')).toHaveTextContent('/settings');
        });

        it('opens Help from the desktop header without changing route', async () => {
            renderWithRouter(
                <PagesContainer>
                    <LocationDisplay />
                </PagesContainer>,
                ['/settings'],
            );

            fireEvent.click(screen.getByRole('button', { name: 'Help' }));

            expect(await screen.findByRole('heading', { name: 'Help' })).toBeInTheDocument();
            expect(screen.getByTestId('location')).toHaveTextContent('/settings');

            const close_buttons = screen.getAllByRole('button', { name: 'Close' });
            fireEvent.click(close_buttons[close_buttons.length - 1]);
            expect(screen.queryByRole('dialog')).toBeNull();
        });
    });

    describe('player mode', () => {
        beforeEach(async () => {
            vi.resetModules();
            vi.clearAllMocks();
            resetPagePaddingMock = vi.fn();
            vi.doMock('../../src/i18n', createI18nMock);
            vi.doMock('../../src/globals', () => ({
                match_media_watcher: createWatcherMock(true),
                get_client_type: () => 'www',
                BUILD_TYPE: 'www',
                DEBUG: false,
                EVENT_SOCKET_HOST: '',
                get_uuid: () => 'test-uuid',
            }));
            vi.doMock('../../src/page-padding', () => {
                const store = { top: 0, bottom: 136, reset: resetPagePaddingMock };
                const fn = Object.assign(
                    vi.fn((selector: (s: any) => any) => selector(store)),
                    { reset: resetPagePaddingMock },
                );
                return { usePagePadding: fn };
            });
            vi.doMock('../../src/component/theme', () => ({
                Theme: ({ children, section }: { children: React.ReactNode; section: string }) => <div data-testid={`theme-${section}`}>{children}</div>,
            }));
            vi.doMock('../../src/component/router-link', () => ({
                Link: ({ to, children, ...props }: any) => (
                    <a href={to} {...props}>
                        {children}
                    </a>
                ),
            }));
            vi.doMock('../../src/component/player-bar', () => ({
                PlayerBar: () => <div data-testid="player-bar">Player bar</div>,
            }));
            vi.doMock('../../src/player-store', async () => {
                const { create } = await import('zustand');
                playerStore = create(() => ({ current: undefined, restoreLastPlayed: vi.fn() }));
                return { usePlayerStore: playerStore };
            });
            vi.doMock('../../src/app-mode', () => ({
                useIsPlayerMode: () => true,
                useAppMode: () => 'player',
                getAppMode: () => 'player',
            }));

            const mod = await import('../../src/component/container');
            PagesContainer = mod.PagesContainer;
        });

        it('hides the player bar and spacer until a song is playing', async () => {
            renderWithRouter(<PagesContainer />);

            expect(playerStore.getState().restoreLastPlayed).toHaveBeenCalledTimes(1);
            expect(screen.queryByTestId('player-bar')).toBeNull();
            expect(document.querySelector('.player-bottom-spacer')).toBeNull();
            expect(document.querySelector('.pages-container.player-mode')).toBeTruthy();
            await waitFor(() => expect(resetPagePaddingMock).toHaveBeenLastCalledWith({ bottom: 50 }));

            playerStore.setState({ current: { song: { id: 1 }, file: { id: 1 } } });
            expect(await screen.findByTestId('player-bar')).toBeInTheDocument();
            expect(document.querySelector('.player-bottom-spacer')).toBeTruthy();
            await waitFor(() => expect(resetPagePaddingMock).toHaveBeenLastCalledWith({ bottom: 136 }));
        });

        it('shows the player bar and simplified bottom tabs without the desktop header', async () => {
            playerStore.setState({ current: { song: { id: 1 }, file: { id: 1 } } });
            renderWithRouter(<PagesContainer />);

            expect(await screen.findByTestId('player-bar')).toBeInTheDocument();
            expect(document.querySelector('.pages-container.player-mode')).toBeTruthy();
            expect(screen.queryByTestId('theme-Top')).toBeNull();
            expect(screen.queryByRole('link', { name: 'Tuner' })).toBeNull();
            expect(screen.queryByRole('link', { name: 'Song list' })).toBeNull();

            const nav = screen.getByRole('navigation', { name: 'Main navigation' });
            const links = nav.querySelectorAll('a');
            expect([...links].map((link) => [link.getAttribute('href'), link.textContent])).toEqual([
                ['/set-list', ''],
                ['/', ''],
                ['/settings', ''],
            ]);
            expect(nav.querySelectorAll('.bottom-button-label')).toHaveLength(0);
            const searchLink = screen.getByRole('link', { name: 'Search' });
            expect(searchLink.querySelector('svg')).toHaveAttribute('viewBox', '0 0 24 11.632');
            expect(searchLink.querySelector('path')).toHaveAttribute('d', expect.stringContaining('m2.4345'));
            expect(searchLink).toHaveStyle('--icon-scale: 1.6');
            expect(document.querySelector('.player-bottom-spacer')).toBeTruthy();
            await waitFor(() => expect(resetPagePaddingMock).toHaveBeenCalledWith({ bottom: 136 }));
        });

        it('marks Playlists active while viewing a playlist', async () => {
            renderWithRouter(<PagesContainer />, ['/set-view/5']);
            const playlists = await screen.findByRole('link', { name: 'Playlists' });
            expect(playlists).toHaveClass('active');
            expect(screen.getByRole('link', { name: 'Search' })).not.toHaveClass('active');
        });

        it('renders children in player mode', async () => {
            renderWithRouter(
                <PagesContainer>
                    <div data-testid="child-content">Hello</div>
                </PagesContainer>,
            );
            expect(await screen.findByTestId('child-content')).toBeInTheDocument();
        });
    });
});
