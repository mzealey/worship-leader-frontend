import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createLangpackMock } from '../helpers/mocks/langpack';
import { renderWithRouter } from '../helpers/render';

let PageSourceSelect: typeof import('../../src/page/source-select').PageSourceSelect;
const toggleFilterSourceMock = vi.fn();
let mockSources: Record<number, number> = {};

describe('PageSourceSelect', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        mockSources = {};

        vi.doMock('../../src/langpack', createLangpackMock);
        vi.doMock('../../src/db', () => ({
            DB: Promise.resolve({
                get_song_sources: vi.fn().mockResolvedValue([
                    { id: 1, name: 'Source A', lang: 'en' },
                    { id: 2, name: 'Source B', lang: 'en' },
                    { id: 3, name: 'Source C', lang: 'fr' },
                ]),
            }),
            on_db_languages_update: {
                subscribe: vi.fn(() => ({ unsubscribe: vi.fn() })),
            },
        }));
        vi.doMock('../../src/db-search', () => ({
            useSearchStore: (selector?: (state: any) => any) => {
                const state = { sources: mockSources };
                return typeof selector === 'function' ? selector(state) : state;
            },
        }));
        vi.doMock('../../src/filter-sources', () => ({
            toggle_filter_source: toggleFilterSourceMock,
        }));

        const mod = await import('../../src/page/source-select');
        PageSourceSelect = mod.PageSourceSelect;
    });

    it('renders source select dialog', async () => {
        renderWithRouter(<PageSourceSelect />);

        expect(await screen.findByText('Choose Song Books')).toBeInTheDocument();
        expect(screen.getByText('Continue')).toBeInTheDocument();
    });

    it('renders language headings for each source language', async () => {
        renderWithRouter(<PageSourceSelect />);

        // lang_name mock returns the code as-is
        expect(await screen.findByText('en')).toBeInTheDocument();
        expect(screen.getByText('fr')).toBeInTheDocument();
    });

    it('shows selected sources and expands language groups to reveal others', async () => {
        mockSources = { 2: 1 };
        renderWithRouter(<PageSourceSelect />);

        expect(await screen.findByText('Source B')).toBeInTheDocument();
        expect(screen.queryByText('Source A')).toBeNull();

        fireEvent.click(screen.getByText('en'));
        expect(screen.getByText('Source A')).toBeInTheDocument();
        expect(screen.getByText('Source B')).toBeInTheDocument();
    });

    it('toggles a source when clicked', async () => {
        renderWithRouter(<PageSourceSelect />);

        await screen.findByText('en');
        fireEvent.click(screen.getByText('en'));
        fireEvent.click(screen.getByText('Source A'));

        expect(toggleFilterSourceMock).toHaveBeenCalledWith(1, undefined);
    });
});
