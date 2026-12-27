import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18nMock } from '../helpers/mocks/i18n';
import { renderWithProviders } from '../helpers/render';

const getAlbumsMock = vi.fn();
const setFiltersMock = vi.fn();
let chosenLangs: string[] = [];
let currentAlbumId: string | undefined;
let albums: any[] = [];

describe('PageAlbumSelect', () => {
    let PageAlbumSelect: typeof import('../../src/page/album_select').PageAlbumSelect;

    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        getAlbumsMock.mockReset();
        setFiltersMock.mockReset();
        chosenLangs = [];
        currentAlbumId = undefined;
        albums = [
            { id: 3, title: 'Zion Songs', lang: 'en', searchdata: 'zion songs' },
            { id: 1, title: 'Alpha Hymns', lang: 'en', searchdata: 'alpha hymns' },
            { id: 2, title: 'Turkish Album', lang: 'tr', searchdata: 'turkce album' },
        ];
        getAlbumsMock.mockResolvedValue(albums);

        vi.doMock('../../src/i18n', createI18nMock);
        vi.doMock('../../src/db', () => ({
            DB: Promise.resolve({ get_albums: getAlbumsMock }),
        }));
        vi.doMock('../../src/db/common', () => ({
            get_db_chosen_langs: () => chosenLangs,
        }));
        vi.doMock('../../src/db-search', () => ({
            useSearchStore: Object.assign(
                vi.fn((selector: (state: any) => any) => selector({ filters: { album_id: currentAlbumId } })),
                { getState: () => ({ setFilters: setFiltersMock }) },
            ),
        }));

        const mod = await import('../../src/page/album_select');
        PageAlbumSelect = mod.PageAlbumSelect;
    });

    it('loads, filters and selects albums', async () => {
        const onClose = vi.fn();
        renderWithProviders(<PageAlbumSelect onClose={onClose} />);

        expect(document.querySelector('.MuiDialogContent-root')).toHaveClass('dialog-input-content');
        expect(await screen.findByText('Alpha Hymns')).toBeInTheDocument();
        expect(screen.getByText('Zion Songs')).toBeInTheDocument();
        expect(screen.getByText('Turkish Album')).toBeInTheDocument();
        const items = document.querySelectorAll('.album-select-list .MuiListItemText-root');
        expect([...items].map((el) => el.querySelector('.MuiListItemText-primary')?.textContent)).toEqual(['Alpha Hymns', 'Turkish Album', 'Zion Songs']);

        fireEvent.input(screen.getByLabelText('Search albums'), { target: { value: 'zion' } });
        expect(screen.getByText('Zion Songs')).toBeInTheDocument();
        expect(screen.queryByText('Alpha Hymns')).toBeNull();

        fireEvent.input(screen.getByLabelText('Search albums'), { target: { value: 'turkce' } });
        expect(screen.getByText('Turkish Album')).toBeInTheDocument();

        fireEvent.click(screen.getByText('Turkish Album'));
        expect(setFiltersMock).toHaveBeenCalledWith({ album_id: '2' });
        expect(onClose).toHaveBeenCalled();
    });

    it('filters albums to the chosen song languages', async () => {
        chosenLangs = ['tr'];
        renderWithProviders(<PageAlbumSelect />);
        expect(await screen.findByText('Turkish Album')).toBeInTheDocument();
        expect(screen.queryByText('Alpha Hymns')).toBeNull();
        expect(screen.queryByText('Zion Songs')).toBeNull();
    });

    it('highlights the currently selected album and closes with cancel', async () => {
        currentAlbumId = '1';
        const onClose = vi.fn();
        renderWithProviders(<PageAlbumSelect onClose={onClose} />);
        await screen.findByText('Alpha Hymns');
        expect(screen.getByText('Alpha Hymns').closest('.MuiListItemButton-root')).toHaveClass('Mui-selected');

        fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
        expect(onClose).toHaveBeenCalled();
        expect(setFiltersMock).not.toHaveBeenCalled();
    });

    it('handles databases without get_albums and failed album loads', async () => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.doMock('../../src/db', () => ({ DB: Promise.resolve({}) }));
        vi.resetModules();
        vi.doMock('../../src/i18n', createI18nMock);
        vi.doMock('../../src/db/common', () => ({ get_db_chosen_langs: () => [] }));
        vi.doMock('../../src/db-search', () => ({
            useSearchStore: Object.assign(
                vi.fn((selector: (state: any) => any) => selector({ filters: {} })),
                {
                    getState: () => ({ setFilters: setFiltersMock }),
                },
            ),
        }));
        const mod = await import('../../src/page/album_select');
        const { unmount } = renderWithProviders(<mod.PageAlbumSelect />);
        await waitFor(() => expect(document.querySelector('.album-select-list')).toBeInTheDocument());
        unmount();

        vi.resetModules();
        vi.doMock('../../src/i18n', createI18nMock);
        vi.doMock('../../src/db', () => ({
            DB: Promise.resolve({ get_albums: vi.fn().mockRejectedValue(new Error('fail')) }),
        }));
        vi.doMock('../../src/db/common', () => ({ get_db_chosen_langs: () => [] }));
        vi.doMock('../../src/db-search', () => ({
            useSearchStore: Object.assign(
                vi.fn((selector: (state: any) => any) => selector({ filters: {} })),
                {
                    getState: () => ({ setFilters: setFiltersMock }),
                },
            ),
        }));
        const mod2 = await import('../../src/page/album_select');
        renderWithProviders(<mod2.PageAlbumSelect />);
        await waitFor(() => expect(document.querySelector('.album-select-list')).toBeInTheDocument());
        expect(screen.queryByRole('listitem')).toBeNull();
        log.mockRestore();
    });

    it('handles albums with missing titles', async () => {
        getAlbumsMock.mockResolvedValue([
            { id: 9, title: '', lang: 'en' },
            { id: 8, title: 'Has Title', lang: 'en' },
        ]);
        renderWithProviders(<PageAlbumSelect />);
        expect(await screen.findByText('Has Title')).toBeInTheDocument();
        expect(document.querySelectorAll('.album-select-list .MuiListItem-root')).toHaveLength(2);
    });
});
