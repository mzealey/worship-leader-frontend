import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18nMock } from '../helpers/mocks/i18n';
import { renderWithProviders } from '../helpers/render';

let PageList: typeof import('../../src/page/list').PageList;
let playerMode = false;

describe('PageList', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        playerMode = false;

        vi.doMock('../../src/event-socket', () => ({
            eventSocket: {
                add_queue: vi.fn(() => vi.fn()),
                is_setup: vi.fn(() => Promise.resolve()),
                register_listener: vi.fn(),
            },
        }));

        vi.doMock('../../src/util', () => ({
            scroll_to: vi.fn(),
        }));

        vi.doMock('../../src/i18n', createI18nMock);
        vi.doMock('../../src/component/search-area', () => ({
            SearchArea: () => <div data-testid="search-area" />,
        }));
        vi.doMock('../../src/component/song-list', () => ({
            SongList: () => <div data-testid="song-list" />,
        }));
        vi.doMock('../../src/app-mode', () => ({
            useIsPlayerMode: () => playerMode,
            useAppMode: () => (playerMode ? 'player' : 'worship'),
        }));

        const mod = await import('../../src/page/list');
        PageList = mod.PageList;
    });

    it('renders the search area and results without a search heading', () => {
        const { container } = renderWithProviders(<PageList />);

        expect(screen.queryByRole('heading', { name: 'Search' })).not.toBeInTheDocument();
        expect(container.querySelector('.list-hero')).toBeNull();
        expect(screen.getByTestId('search-area')).toBeInTheDocument();
        expect(screen.getByTestId('song-list')).toBeInTheDocument();
        expect(container.querySelector('.side-section')).toBeNull();
    });

    it('marks the player list layout in Player mode', () => {
        playerMode = true;
        const { container } = renderWithProviders(<PageList />);
        expect(container.querySelector('.list-page.player-list-page')).toBeTruthy();
        expect(container.querySelector('.side-section')).toBeNull();
        expect(screen.getByTestId('search-area')).toBeInTheDocument();
        expect(screen.getByTestId('song-list')).toBeInTheDocument();
    });

    it('shows the Return to old version link in the list header on the /new deployment', () => {
        vi.stubGlobal('location', { origin: 'https://songs.worshipleaderapp.com', pathname: '/new/' });
        try {
            renderWithProviders(<PageList />);
            const link = screen.getByRole('link', { name: 'Return to old version' });
            expect(link).toHaveAttribute('href', '/');
            expect(link.closest('.list-header-return')).not.toBeNull();
        } finally {
            vi.unstubAllGlobals();
        }
    });
});
