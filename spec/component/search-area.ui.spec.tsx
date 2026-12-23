import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18nMock } from '../helpers/mocks/i18n';
import { renderWithProviders, renderWithRouter } from '../helpers/render';

let SearchArea: typeof import('../../src/component/search-area').SearchArea;
const mockSetFilters = vi.fn();
const mockUpdateSetting = vi.fn();
const mockCreateSetFromUrl = vi.fn();
let mockFilters: any;
let mockTags: Record<number, number>;
let mockSources: Record<number, number>;
let mockPlayerMode: boolean;

describe('SearchArea', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        mockCreateSetFromUrl.mockReset();
        mockFilters = { search: '', order_by: '', lang: undefined };
        mockTags = {};
        mockSources = {};
        mockPlayerMode = false;

        vi.doMock('../../src/event-socket', () => ({
            eventSocket: {
                add_queue: vi.fn(() => vi.fn()),
                is_setup: vi.fn(() => Promise.resolve()),
                register_listener: vi.fn(),
            },
        }));
        vi.doMock('../../src/i18n', createI18nMock);
        vi.doMock('../../src/db-search', () => ({
            useSearchStore: Object.assign(
                vi.fn((selector: (...args: any[]) => any) => {
                    if (typeof selector === 'function') {
                        return selector({ filters: mockFilters, tags: mockTags, sources: mockSources });
                    }
                    return { filters: mockFilters, tags: mockTags, sources: mockSources };
                }),
                {
                    getState: vi.fn(() => ({
                        filters: mockFilters,
                        tags: mockTags,
                        sources: mockSources,
                        setFilters: mockSetFilters,
                    })),
                },
            ),
        }));
        vi.doMock('../../src/globals', () => ({
            DEBUG: true,
            BUILD_TYPE: 'www',
            get_client_type: () => 'www',
            APP_VERSION: '1.0.0',
            SHARE_DOMAIN: '',
            API_HOST: '',
            EVENT_SOCKET_HOST: '',
            DUMP_VERSION: 2,
            DB_PATH: '',
            get_uuid: () => 'test-uuid',
            is_firsttime: false,
            match_media_watcher: vi.fn(),
        }));
        vi.doMock('../../src/settings-store', () => ({
            updateSetting: mockUpdateSetting,
            useSetting: vi.fn(() => [undefined, vi.fn()]),
        }));
        vi.doMock('../../src/set', () => ({
            create_set_from_url: mockCreateSetFromUrl,
        }));
        vi.doMock('../../src/db', () => ({
            DB_AVAILABLE: Promise.resolve({ ideal_debounce: () => 300 }),
            DB: Promise.resolve({ ideal_debounce: () => 300, type: () => 'offline', get_song_sources: vi.fn().mockResolvedValue([]) }),
            on_db_languages_update: { subscribe: vi.fn(() => ({ unsubscribe: vi.fn() })) },
        }));
        vi.doMock('../../src/set-db', () => ({
            SET_DB: { get_set_list: vi.fn().mockResolvedValue([]) },
            on_set_db_update: { subscribe: vi.fn(() => ({ unsubscribe: vi.fn() })) },
        }));
        vi.doMock('../../src/component/search-filters', () => ({
            SearchFilters: () => <div data-testid="search-filters" />,
        }));
        vi.doMock('../../src/component/theme', () => ({
            Theme: ({ children }: { children: React.ReactNode; section: string }) => <>{children}</>,
        }));
        vi.doMock('../../src/app-mode', () => ({
            useIsPlayerMode: () => mockPlayerMode,
            useAppMode: () => (mockPlayerMode ? 'player' : 'worship'),
            getAppMode: () => (mockPlayerMode ? 'player' : 'worship'),
        }));

        const mod = await import('../../src/component/search-area');
        SearchArea = mod.SearchArea;
    });

    it('renders the search input', () => {
        renderWithProviders(<SearchArea />);

        expect(screen.getByTitle('Search by title, phrase or song number')).toBeInTheDocument();
    });

    it('renders toggle dropdown button', () => {
        renderWithProviders(<SearchArea />);

        expect(screen.getByTitle('Show more search options')).toBeInTheDocument();
    });

    it('toggles dropdown when button clicked', async () => {
        const user = userEvent.setup();

        renderWithProviders(<SearchArea />);

        const toggleBtn = screen.getByTitle('Show more search options');
        await user.click(toggleBtn);

        expect(await screen.findByTestId('search-filters')).toBeInTheDocument();
    });

    it('turns nocopyright into a settings update and clears the search', () => {
        renderWithProviders(<SearchArea />);

        const input = screen.getByRole('textbox') as HTMLInputElement;
        fireEvent.input(input, { target: { value: 'nocopyright' } });

        expect(mockUpdateSetting).toHaveBeenCalledWith('observe-copyright', false);
        expect(mockSetFilters).toHaveBeenCalledWith({ search: '' });
        expect(input.value).toBe('');
    });

    it('turns forcecopyright into a settings update and clears the search', () => {
        renderWithProviders(<SearchArea />);

        const input = screen.getByRole('textbox') as HTMLInputElement;
        fireEvent.input(input, { target: { value: 'forcecopyright' } });

        expect(mockUpdateSetting).toHaveBeenCalledWith('observe-copyright', true);
        expect(mockSetFilters).toHaveBeenCalledWith({ search: '' });
        expect(input.value).toBe('');
    });

    it('searches for song_id pasted searches', () => {
        renderWithProviders(<SearchArea />);

        const input = screen.getByRole('textbox') as HTMLInputElement;
        fireEvent.input(input, { target: { value: 'https://songs.worshipleaderapp.com/?song_id=90343' } });

        expect(mockSetFilters).toHaveBeenCalledWith({ search: 'i90343' });
        expect(input.value).toBe('i90343');
    });

    it('creates a set from a pasted set URL and clears the search', async () => {
        mockCreateSetFromUrl.mockResolvedValue(456);
        renderWithRouter(<SearchArea />);

        const input = screen.getByRole('textbox') as HTMLInputElement;
        fireEvent.input(input, { target: { value: 'https://songs.worshipleaderapp.com/#page-set-list?new_set=Test&song_ids=1,2' } });

        await waitFor(() => expect(mockCreateSetFromUrl).toHaveBeenCalled());
        expect(mockSetFilters).toHaveBeenCalledWith({ search: '' });
        expect(input.value).toBe('');
    });

    it('handles a rejected create_set_from_url promise', async () => {
        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        mockCreateSetFromUrl.mockRejectedValue(new Error('network error'));
        renderWithRouter(<SearchArea />);

        const input = screen.getByRole('textbox') as HTMLInputElement;
        fireEvent.input(input, { target: { value: 'https://songs.worshipleaderapp.com/#page-set-list?new_set=Test&song_ids=1,2' } });

        await waitFor(() => expect(errorSpy).toHaveBeenCalled());
        errorSpy.mockRestore();
    });

    it('highlights only Player-relevant custom filters', () => {
        mockPlayerMode = true;
        mockSources = { 1: 1 };
        const { rerender } = renderWithProviders(<SearchArea />);
        const button = screen.getByTitle('Show more search options');
        expect(button).not.toHaveClass('has-custom-value');

        mockTags = { 1: 1 };
        rerender(<SearchArea />);
        expect(screen.getByTitle('Show more search options')).toHaveClass('has-custom-value');

        mockTags = {};
        mockFilters = { search: '', order_by: '', lang: 'all' };
        rerender(<SearchArea />);
        expect(screen.getByTitle('Show more search options')).not.toHaveClass('has-custom-value');

        mockFilters = { search: '', order_by: '', lang: 'en' };
        rerender(<SearchArea />);
        expect(screen.getByTitle('Show more search options')).toHaveClass('has-custom-value');

        mockFilters = { search: '', order_by: '', lang: 'all', album_id: '5' };
        rerender(<SearchArea />);
        expect(screen.getByTitle('Show more search options')).toHaveClass('has-custom-value');

        mockFilters = { search: '', order_by: '', lang: 'all', album_id: '' };
        rerender(<SearchArea />);
        expect(screen.getByTitle('Show more search options')).not.toHaveClass('has-custom-value');
    });
});
