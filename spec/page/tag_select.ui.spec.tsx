import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18nMock } from '../helpers/mocks/i18n';
import { renderWithProviders } from '../helpers/render';

const updateTagFilterMock = vi.fn();
const getTagCountsMock = vi.fn();
let storedTags: Record<number, 0 | 1> = {};
let playerMode = false;
let dbLangsCallback: (() => void) | undefined;

let PageTagSelect: typeof import('../../src/page/tag_select').PageTagSelect;

describe('PageTagSelect', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        storedTags = {};
        playerMode = false;
        dbLangsCallback = undefined;
        getTagCountsMock.mockReset();
        getTagCountsMock.mockResolvedValue({ 1: 5, 2: 3, 3: 4 });

        vi.doMock('../../src/i18n', createI18nMock);
        vi.doMock('../../src/app-mode', () => ({
            useIsPlayerMode: () => playerMode,
            useAppMode: () => (playerMode ? 'player' : 'worship'),
            getAppMode: () => (playerMode ? 'player' : 'worship'),
        }));
        vi.doMock('../../src/db', () => ({
            DB: Promise.resolve({
                get_tag_counts: getTagCountsMock,
            }),
            on_db_languages_update: {
                subscribe: vi.fn((callback: () => void) => {
                    dbLangsCallback = callback;
                    return { unsubscribe: vi.fn() };
                }),
            },
        }));
        vi.doMock('../../src/db-search', () => ({
            useSearchStore: Object.assign(
                vi.fn((selector: (state: any) => any) => selector({ tags: storedTags })),
                {
                    getState: () => ({
                        tags: storedTags,
                        updateTagFilter: updateTagFilterMock,
                    }),
                },
            ),
        }));
        vi.doMock('../../src/meta-db', () => ({
            get_meta_db: vi.fn().mockResolvedValue({
                tag_mappings: {
                    1: { id: 1, tag_group: 'theme', tag_code: 'worship' },
                    2: { id: 2, tag_group: 'theme', tag_code: 'praise' },
                    3: { id: 3, tag_group: 'season', tag_code: 'easter' },
                },
                tag_groups: {
                    theme: { en: 'Theme' },
                    season: { en: 'Season' },
                },
                tags: {
                    worship: { en: 'Worship' },
                    praise: { en: 'Praise' },
                    easter: { en: 'Easter' },
                },
            }),
        }));

        const mod = await import('../../src/page/tag_select');
        PageTagSelect = mod.PageTagSelect;
    });

    it('shows selected tags and expands groups to reveal the others', async () => {
        storedTags = { 2: 1 };
        renderWithProviders(<PageTagSelect />);

        expect(await screen.findByText('Theme')).toBeInTheDocument();
        expect(screen.getByText('Praise')).toBeInTheDocument();
        expect(screen.queryByText('Worship')).toBeNull();

        fireEvent.click(screen.getByText('Theme'));
        expect(screen.getByText('Worship')).toBeInTheDocument();
    });

    it('toggles tags without mutating stored filters until close', async () => {
        storedTags = { 2: 1 };
        renderWithProviders(<PageTagSelect />);

        await screen.findByText('Theme');
        fireEvent.click(screen.getByText('Theme'));

        fireEvent.click(screen.getByText('Worship'));
        fireEvent.click(screen.getByText('Praise'));

        expect(storedTags).toEqual({ 2: 1 });
        expect(updateTagFilterMock).not.toHaveBeenCalled();

        fireEvent.click(screen.getByText('Continue'));

        await waitFor(() => {
            expect(updateTagFilterMock).toHaveBeenCalledWith({ 2: 0, 1: 1 });
        });
        expect(storedTags).toEqual({ 2: 1 });
    });

    it('cycles through positive, negative and unset states', async () => {
        storedTags = { 1: 1 };
        renderWithProviders(<PageTagSelect />);

        await screen.findByText('Worship');
        fireEvent.click(screen.getByText('Worship'));
        fireEvent.click(screen.getByText('Worship'));

        fireEvent.click(screen.getByText('Continue'));

        await waitFor(() => {
            expect(updateTagFilterMock).toHaveBeenCalledWith({});
        });
    });

    it('refreshes tag counts when the database languages update', async () => {
        renderWithProviders(<PageTagSelect />);
        await screen.findByText('Theme');
        await waitFor(() => expect(getTagCountsMock).toHaveBeenCalledTimes(1));

        getTagCountsMock.mockResolvedValue({ 1: 25 });
        dbLangsCallback?.();

        await waitFor(() => expect(getTagCountsMock).toHaveBeenCalledTimes(2));
        fireEvent.click(screen.getByText('Theme'));
        expect(await screen.findByText('25')).toBeInTheDocument();
    });

    it('requests quality-filtered tag counts in Player mode', async () => {
        playerMode = true;
        getTagCountsMock.mockResolvedValue({ 1: 25 });
        renderWithProviders(<PageTagSelect />);
        await screen.findByText('Theme');
        await waitFor(() => expect(getTagCountsMock).toHaveBeenCalledWith(true));
        expect(screen.queryByText('Praise')).toBeNull();
        fireEvent.click(screen.getByText('Theme'));
        expect(screen.getByText('Worship')).toBeInTheDocument();
        expect(screen.getByText('25')).toBeInTheDocument();
    });

    it('searches tags by translated name across collapsed groups and keeps selections hidden by the search', async () => {
        storedTags = { 2: 1 };
        renderWithProviders(<PageTagSelect />);
        await screen.findByText('Theme');

        const search = screen.getByLabelText('Search');
        fireEvent.input(search, { target: { value: 'wors' } });

        expect(screen.getByText('Worship')).toBeInTheDocument();
        expect(screen.queryByText('Praise')).toBeNull();
        expect(screen.queryByText('Easter')).toBeNull();
        expect(screen.queryByText('Season')).toBeNull();

        fireEvent.click(screen.getByText('Worship'));
        fireEvent.click(screen.getByText('Continue'));

        await waitFor(() => {
            expect(updateTagFilterMock).toHaveBeenCalledWith({ 2: 1, 1: 1 });
        });
    });

    it('searches tags by tag code and shows a no results message', async () => {
        renderWithProviders(<PageTagSelect />);
        await screen.findByText('Theme');

        const search = screen.getByLabelText('Search');
        fireEvent.input(search, { target: { value: 'east' } });
        expect(screen.getByText('Easter')).toBeInTheDocument();
        expect(screen.queryByText('Theme')).toBeNull();

        fireEvent.input(search, { target: { value: 'missing-tag' } });
        expect(screen.getByText('No results found')).toBeInTheDocument();
        expect(screen.queryByText('Theme')).toBeNull();
        expect(screen.queryByText('Season')).toBeNull();

        fireEvent.input(search, { target: { value: '' } });
        expect(await screen.findByText('Theme')).toBeInTheDocument();
        expect(screen.queryByText('Praise')).toBeNull();
        fireEvent.click(screen.getByText('Theme'));
        expect(screen.getByText('Praise')).toBeInTheDocument();
    });
});
