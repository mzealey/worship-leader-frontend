import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18nMock } from '../helpers/mocks/i18n';
import { renderWithRouter } from '../helpers/render';

let PagesContainer: typeof import('../../src/component/container').PagesContainer;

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

        it('renders the bottom nav entries in the expected order', () => {
            renderWithRouter(<PagesContainer />);
            const links = screen.getAllByRole('link');
            expect(links.map((link) => link.getAttribute('href'))).toEqual(['/set-list', '/tuner', '/', '/add-song', '/settings']);
            expect(screen.getByRole('link', { name: 'Tuner' })).toHaveAttribute('href', '/tuner');
            expect(screen.queryByRole('link', { name: 'Song list' })).not.toBeInTheDocument();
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

        it('does not render bottom nav in desktop mode', () => {
            renderWithRouter(<PagesContainer />);
            expect(screen.queryByTestId('theme-Bottom')).not.toBeInTheDocument();
        });
    });
});
