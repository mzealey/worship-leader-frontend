import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18nMock } from '../helpers/mocks/i18n';
import { renderWithProviders } from '../helpers/render';

let SearchFilters: typeof import('../../src/component/search-filters').SearchFilters;
let mockSources: Record<number, number>;
let mockTags: Record<number, number>;
let mockSourceList: { id: number; name: string }[];
let mockFilters: { search: string; order_by: string; lang?: string; songkey?: string; album_id?: string };
let mockPlayerMode: boolean;
let mockAlbums: Array<{ id: number; title: string; lang?: string }>;
let mockAlbumFetch: (() => Promise<any>) | undefined;
let mockChosenLangs: string[];
let mockSetFilters: ReturnType<typeof vi.fn>;
let mockUseHNotation: boolean;
let mockMetaDb: {
    tag_groups: Record<string, unknown>;
    tag_mappings: Record<number, unknown>;
    tags: Record<string, unknown>;
    sources: Record<string, unknown>;
    languages: Record<string, unknown>;
};
const resetSourceFilterMock = vi.fn();
const resetTagFilterMock = vi.fn();

describe('SearchFilters', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        mockSources = {};
        mockTags = {};
        mockSourceList = [];
        mockFilters = { search: '', order_by: '', lang: undefined };
        mockSetFilters = vi.fn();
        mockUseHNotation = false;
        mockPlayerMode = false;
        mockAlbums = [];
        mockAlbumFetch = undefined;
        mockChosenLangs = [];
        mockMetaDb = { tag_groups: {}, tag_mappings: {}, tags: {}, sources: {}, languages: {} };

        vi.doMock('../../src/event-socket', () => ({
            eventSocket: {
                add_queue: vi.fn(() => vi.fn()),
                is_setup: vi.fn(() => Promise.resolve()),
                register_listener: vi.fn(),
            },
        }));
        vi.doMock('../../src/i18n', createI18nMock);

        vi.doMock('../../src/db', () => ({
            on_db_languages_update: { subscribe: vi.fn(() => ({ unsubscribe: vi.fn() })) },
            DB_AVAILABLE: Promise.resolve({ ideal_debounce: () => 300, type: () => 'offline' }),
            DB: Promise.resolve({
                ideal_debounce: () => 300,
                type: () => 'offline',
                get_song_sources: vi.fn(() => Promise.resolve(mockSourceList)),
                get_albums: () => (mockAlbumFetch ? mockAlbumFetch() : Promise.resolve(mockAlbums)),
                db_suggest: vi.fn().mockResolvedValue([]),
            }),
            on_db_change: { subscribe: vi.fn(() => ({ unsubscribe: vi.fn() })) },
            on_dbload_failed: { subscribe: vi.fn(() => ({ unsubscribe: vi.fn() })) },
            db_suggest: vi.fn().mockResolvedValue([]),
        }));
        vi.doMock('../../src/db-search', () => ({
            useSearchStore: Object.assign(
                vi.fn((selector: (...args: any[]) => any) => {
                    const state = { filters: mockFilters, tags: mockTags, sources: mockSources };
                    if (typeof selector === 'function') {
                        return selector(state);
                    }
                    return state;
                }),
                {
                    getState: vi.fn(() => ({
                        filters: mockFilters,
                        tags: mockTags,
                        sources: mockSources,
                        setFilters: mockSetFilters,
                        updateTagFilter: vi.fn(),
                        updateSourceFilter: vi.fn(),
                        resetSourceFilter: resetSourceFilterMock,
                        resetTagFilter: resetTagFilterMock,
                    })),
                },
            ),
        }));
        vi.doMock('../../src/meta-db', () => ({
            get_meta_db: vi.fn(() => Promise.resolve(mockMetaDb)),
        }));
        vi.doMock('../../src/settings-store', () => ({
            useSetting: (key: string) => [key === 'use-h-notation' ? mockUseHNotation : undefined, vi.fn()],
        }));
        vi.doMock('../../src/page/source-select', () => ({
            PageSourceSelect: () => <div data-testid="source-select" />,
        }));
        vi.doMock('../../src/page/tag_select', () => ({
            PageTagSelect: ({ onClose }: any) => (
                <div data-testid="tag-select">
                    <button onClick={onClose}>close-tag-select</button>
                </div>
            ),
        }));
        vi.doMock('../../src/page/album_select', () => ({
            PageAlbumSelect: ({ onClose }: any) => (
                <div data-testid="album-select">
                    <button onClick={onClose}>close-album-select</button>
                </div>
            ),
        }));
        vi.doMock('../../src/page/language_select', () => ({
            PageLanguageSelect: ({ value, languages, onSelect, onEnableMoreLanguages, onClose }: any) => (
                <div data-testid="language-select" data-value={value ?? ''} data-languages={languages.join(',')}>
                    <button onClick={() => onSelect('tr')}>select-tr</button>
                    <button
                        onClick={() => {
                            onEnableMoreLanguages?.();
                            onClose?.();
                        }}
                    >
                        enable-more-languages
                    </button>
                    <button onClick={onClose}>close-language-select</button>
                </div>
            ),
        }));
        vi.doMock('../../src/page/db-langs', () => ({
            DialogDbLangs: ({ onClose }: any) => (
                <div data-testid="db-langs-dialog">
                    <button onClick={onClose}>close-db-langs</button>
                </div>
            ),
        }));
        vi.doMock('../../src/app-mode', () => ({
            useIsPlayerMode: () => mockPlayerMode,
            useAppMode: () => (mockPlayerMode ? 'player' : 'worship'),
            getAppMode: () => (mockPlayerMode ? 'player' : 'worship'),
        }));
        vi.doMock('../../src/db/common', () => ({
            get_db_chosen_langs: vi.fn(() => mockChosenLangs),
        }));

        const mod = await import('../../src/component/search-filters');
        SearchFilters = mod.SearchFilters;
    });

    it('renders without crashing', () => {
        renderWithProviders(<SearchFilters />);
        expect(document.body).toBeInTheDocument();
    });

    it('renders sort dropdown', async () => {
        renderWithProviders(<SearchFilters />);

        const sortSelect = await screen.findByTitle('Sort Order: Default');
        expect(sortSelect).toBeInTheDocument();
    });

    it('renders language filter', () => {
        renderWithProviders(<SearchFilters />);

        const languageButton = screen.getByTitle('Choose Song Languages');
        expect(languageButton.tagName).toBe('BUTTON');
        expect(languageButton).toHaveTextContent('All Languages');
    });

    it('opens the searchable language picker and can enable more languages from it', async () => {
        mockChosenLangs = ['en', 'tr'];
        renderWithProviders(<SearchFilters />);

        fireEvent.click(screen.getByTitle('Choose Song Languages'));
        const dialog = await screen.findByTestId('language-select');
        expect(dialog).toHaveAttribute('data-languages', 'en,tr');

        fireEvent.click(screen.getByText('enable-more-languages'));
        expect(mockSetFilters).not.toHaveBeenCalled();
        expect(await screen.findByTestId('db-langs-dialog')).toBeInTheDocument();
        expect(screen.queryByTestId('language-select')).toBeNull();
        fireEvent.click(screen.getByText('close-db-langs'));
        expect(screen.queryByTestId('db-langs-dialog')).toBeNull();
    });

    it('selects a language from the language picker', async () => {
        mockChosenLangs = ['en', 'tr'];
        renderWithProviders(<SearchFilters />);

        fireEvent.click(screen.getByTitle('Choose Song Languages'));
        fireEvent.click(await screen.findByText('select-tr'));
        expect(mockSetFilters).toHaveBeenCalledWith({ lang: 'tr' });
        expect(screen.queryByTestId('language-select')).toBeNull();
    });

    it('shows a clear X on a selected language filter and resets it to all languages', () => {
        mockFilters.lang = 'tr';
        renderWithProviders(<SearchFilters />);

        expect(screen.getByTitle('Choose Song Languages')).toHaveTextContent('tr');
        const clear = screen.getByTitle('Clear text');
        expect(clear).toBeInTheDocument();
        fireEvent.click(clear);
        expect(mockSetFilters).toHaveBeenCalledWith({ lang: 'all' });
    });

    it('shows the language clear X in Player mode too', () => {
        mockPlayerMode = true;
        mockFilters.lang = 'en';
        renderWithProviders(<SearchFilters />);

        const clear = screen.getByTitle('Clear text');
        fireEvent.click(clear);
        expect(mockSetFilters).toHaveBeenCalledWith({ lang: 'all' });
    });

    it('highlights selected tags and sources and allows clearing them', async () => {
        mockSources = { 2: 1 };
        mockTags = { 1: 1 };
        mockSourceList = [{ id: 2, name: 'Source B' }];
        mockMetaDb = {
            tag_groups: {},
            tag_mappings: { 1: { id: 1, tag_group: 'theme', tag_code: 'praise' } },
            tags: { praise: { en: 'Praise' } },
            sources: {},
            languages: {},
        };

        renderWithProviders(<SearchFilters />);

        expect(await screen.findByText('Choose Song Books: Source B')).toBeInTheDocument();
        expect(screen.getByText('Tags: Praise')).toBeInTheDocument();

        const clearButtons = screen.getAllByTitle('Clear text');
        expect(clearButtons).toHaveLength(2);
        fireEvent.click(clearButtons[0]);
        fireEvent.click(clearButtons[1]);

        expect(resetTagFilterMock).toHaveBeenCalledTimes(1);
        expect(resetSourceFilterMock).toHaveBeenCalledTimes(1);
    });

    function getKeySelect(): HTMLSelectElement {
        const title = screen.getByTitle('Select Key');
        const select = title.tagName === 'SELECT' ? title : title.querySelector('select');
        expect(select).not.toBeNull();
        expect(select!.tagName).toBe('SELECT');
        return select as HTMLSelectElement;
    }

    it('renders the song key as a dropdown and preserves the selected key', () => {
        mockFilters.songkey = 'Bb';
        renderWithProviders(<SearchFilters />);

        const keySelect = getKeySelect();
        expect(keySelect.value).toBe('Bb');

        fireEvent.change(keySelect, { target: { value: 'B' } });
        expect(mockSetFilters).toHaveBeenCalledWith({ songkey: 'B' });

        fireEvent.change(keySelect, { target: { value: '' } });
        expect(mockSetFilters).toHaveBeenCalledWith({ songkey: undefined });
    });

    it('accepts H keys and shows H labels when H notation is enabled', () => {
        mockUseHNotation = true;
        mockFilters.songkey = 'H';
        renderWithProviders(<SearchFilters />);

        const keySelect = getKeySelect();
        expect(keySelect.value).toBe('B');
        const options = [...keySelect.options].map((option) => [option.value, option.textContent]);
        expect(options).toContainEqual(['B', 'H']);
        expect(options).toContainEqual(['Bb', 'B']);
        expect(options).toContainEqual(['Bm', 'Hm']);
        expect(options).toContainEqual(['Bbm', 'Bm']);

        fireEvent.change(keySelect, { target: { value: 'Bb' } });
        expect(mockSetFilters).toHaveBeenCalledWith({ songkey: 'Bb' });
    });

    it('includes theoretical keys and a previously entered custom key', () => {
        mockFilters.songkey = 'G#m';
        const { unmount } = renderWithProviders(<SearchFilters />);
        const keySelect = getKeySelect();
        expect(keySelect.value).toBe('G#m');
        expect([...keySelect.options].map((option) => option.value)).toContain('Abm');
        unmount();

        mockFilters.songkey = 'Cb';
        renderWithProviders(<SearchFilters />);
        const customSelect = getKeySelect();
        expect(customSelect.value).toBe('Cb');
    });

    it('renders only the Player mode filters', async () => {
        mockPlayerMode = true;
        renderWithProviders(<SearchFilters />);

        const languageButton = screen.getByTitle('Choose Song Languages');
        expect(languageButton).toHaveTextContent('All Languages');
        expect(screen.getByRole('button', { name: 'Tags' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Album' })).toBeInTheDocument();
        expect(screen.queryByTitle('Sort Order: Default')).toBeNull();
        expect(screen.queryByTitle('Select Key')).toBeNull();
        expect(screen.queryByText('Choose Song Books')).toBeNull();
        expect(screen.queryByText('Has Chords')).toBeNull();
        expect(document.querySelector('.player-search-filters')).toBeTruthy();
    });

    it('updates language, tags and albums in Player mode', async () => {
        mockPlayerMode = true;
        mockAlbums = [
            { id: 5, title: 'Album Five', lang: 'en' },
            { id: 6, title: 'Album Six', lang: 'en' },
        ];
        mockMetaDb = {
            tag_groups: {},
            tag_mappings: { 1: { id: 1, tag_group: 'theme', tag_code: 'praise' } },
            tags: { praise: { en: 'Praise' } },
            sources: {},
            languages: {},
        };
        mockTags = { 1: 1 };
        mockChosenLangs = ['en', 'tr'];
        mockFilters.album_id = '5,6';
        renderWithProviders(<SearchFilters />);

        fireEvent.click(screen.getByTitle('Choose Song Languages'));
        fireEvent.click(await screen.findByText('select-tr'));
        expect(mockSetFilters).toHaveBeenCalledWith({ lang: 'tr' });

        expect(await screen.findByText('Tags: Praise')).toBeInTheDocument();
        expect(await screen.findByText('Album: Album Five, Album Six')).toBeInTheDocument();

        const tagsButton = screen.getByText('Tags: Praise');
        fireEvent.click(tagsButton);
        expect(await screen.findByTestId('tag-select')).toBeInTheDocument();
        fireEvent.click(screen.getByText('close-tag-select'));
        expect(screen.queryByTestId('tag-select')).toBeNull();

        const albumButton = screen.getByText('Album: Album Five, Album Six');
        fireEvent.click(albumButton);
        expect(await screen.findByTestId('album-select')).toBeInTheDocument();
        fireEvent.click(screen.getByText('close-album-select'));
        expect(screen.queryByTestId('album-select')).toBeNull();

        const clearButtons = screen.getAllByTitle('Clear text');
        fireEvent.click(clearButtons[0]);
        fireEvent.click(clearButtons[1]);
        expect(resetTagFilterMock).toHaveBeenCalledTimes(1);
        expect(mockSetFilters).toHaveBeenCalledWith({ album_id: undefined });
    });

    it('handles Player album load failures without crashing', async () => {
        mockPlayerMode = true;
        mockAlbumFetch = vi.fn().mockRejectedValue(new Error('no albums'));
        renderWithProviders(<SearchFilters />);
        expect(await screen.findByRole('button', { name: 'Album' })).toBeInTheDocument();
        expect(screen.getByTitle('Choose Song Languages')).toBeInTheDocument();
    });
});
