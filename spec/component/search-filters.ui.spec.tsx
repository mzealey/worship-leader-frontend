import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createLangpackMock } from '../helpers/mocks/langpack';
import { renderWithProviders } from '../helpers/render';

let SearchFilters: typeof import('../../src/component/search-filters').SearchFilters;
let mockSources: Record<number, number>;
let mockTags: Record<number, number>;
let mockSourceList: { id: number; name: string }[];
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
        mockMetaDb = { tag_groups: {}, tag_mappings: {}, tags: {}, sources: {}, languages: {} };

        vi.doMock('../../src/event-socket', () => ({
            eventSocket: {
                add_queue: vi.fn(() => vi.fn()),
                is_setup: vi.fn(() => Promise.resolve()),
                register_listener: vi.fn(),
            },
        }));
        vi.doMock('../../src/langpack', createLangpackMock);

        vi.doMock('../../src/db', () => ({
            on_db_languages_update: { subscribe: vi.fn(() => ({ unsubscribe: vi.fn() })) },
            DB_AVAILABLE: Promise.resolve({ ideal_debounce: () => 300, type: () => 'offline' }),
            DB: Promise.resolve({
                ideal_debounce: () => 300,
                type: () => 'offline',
                get_song_sources: vi.fn(() => Promise.resolve(mockSourceList)),
                db_suggest: vi.fn().mockResolvedValue([]),
            }),
            on_db_change: { subscribe: vi.fn(() => ({ unsubscribe: vi.fn() })) },
            on_dbload_failed: { subscribe: vi.fn(() => ({ unsubscribe: vi.fn() })) },
            db_suggest: vi.fn().mockResolvedValue([]),
        }));
        vi.doMock('../../src/db-search', () => ({
            useSearchStore: Object.assign(
                vi.fn((selector: (...args: any[]) => any) => {
                    if (typeof selector === 'function') {
                        return selector({ filters: { search: '', order_by: '', lang: undefined }, tags: mockTags, sources: mockSources });
                    }
                    return { filters: { search: '', order_by: '', lang: undefined }, tags: mockTags, sources: mockSources };
                }),
                {
                    getState: vi.fn(() => ({
                        filters: { search: '', order_by: '', lang: undefined },
                        tags: mockTags,
                        sources: mockSources,
                        setFilters: vi.fn(),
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
            useSetting: vi.fn(() => [undefined, vi.fn()]),
        }));
        vi.doMock('../../src/page/source-select', () => ({
            PageSourceSelect: () => <div data-testid="source-select" />,
        }));
        vi.doMock('../../src/page/tag_select', () => ({
            PageTagSelect: () => <div data-testid="tag-select" />,
        }));
        vi.doMock('../../src/db/common', () => ({
            get_db_chosen_langs: vi.fn(() => []),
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

        expect(screen.getByTitle('Choose Song Languages')).toBeInTheDocument();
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
});
