import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18nMock } from '../helpers/mocks/i18n';
import { renderWithRouter } from '../helpers/render';

let PageSetImportExport: typeof import('../../src/page/dialog-set-import-export').PageSetImportExport;
let mockSET_DB: {
    export_sets: ReturnType<typeof vi.fn>;
    import_sets: ReturnType<typeof vi.fn>;
};
let mockFAVOURITE_DB: {
    export_favourites: ReturnType<typeof vi.fn>;
    import_favourites: ReturnType<typeof vi.fn>;
};
let parseFavouritesExport: ReturnType<typeof vi.fn>;
let exportSettingsDump: ReturnType<typeof vi.fn>;
let parseSettingsDump: ReturnType<typeof vi.fn>;
let applySettingsDump: ReturnType<typeof vi.fn>;
let playerMode = false;

describe('PageSetImportExport', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        playerMode = false;

        mockSET_DB = {
            export_sets: vi.fn(() => ({ version: 1, sets: [{ uuid: 'set-1', name: 'Set One', create: 100, songs: [] }] })),
            import_sets: vi.fn().mockResolvedValue({ added: 1, updated: 2, skipped: 3 }),
        };
        mockFAVOURITE_DB = {
            export_favourites: vi.fn(() => [5, 2]),
            import_favourites: vi.fn().mockResolvedValue({ added: 4, skipped: 5 }),
        };
        parseFavouritesExport = vi.fn((raw: unknown) => (Array.isArray(raw) ? raw : []));
        exportSettingsDump = vi.fn(() => ({ version: 12, state: { settings: { theme: 'dark' } } }));
        parseSettingsDump = vi.fn((raw: unknown) => {
            if (!raw || typeof raw !== 'object') throw new Error('Invalid settings in data file');
            return { theme: 'dark' };
        });
        applySettingsDump = vi.fn();

        vi.doMock('../../src/i18n', createI18nMock);
        vi.doMock('../../src/settings-store', () => ({
            export_settings_dump: exportSettingsDump,
            parse_settings_dump: parseSettingsDump,
            apply_settings_dump: applySettingsDump,
        }));
        vi.doMock('../../src/set-db', () => ({ SET_DB: mockSET_DB }));
        vi.doMock('../../src/favourite-db', () => ({
            FAVOURITE_DB: mockFAVOURITE_DB,
            parse_favourites_export: parseFavouritesExport,
        }));
        vi.doMock('../../src/app-mode', () => ({
            useIsPlayerMode: () => playerMode,
            useAppMode: () => (playerMode ? 'player' : 'worship'),
        }));

        const mod = await import('../../src/page/dialog-set-import-export');
        PageSetImportExport = mod.PageSetImportExport;
    });

    it('renders export and import controls', () => {
        renderWithRouter(<PageSetImportExport />);

        expect(screen.getByText('Import/Export')).toBeInTheDocument();
        expect(screen.getByText(/Download all your sets, favourites and settings as a Worship Leader data file/)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Export Sets and Favourites' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Import Sets and Favourites' })).toBeInTheDocument();
    });

    it('exports sets and favourites as a downloaded json file', async () => {
        const createObjectUrl = vi.fn((_blob: Blob) => 'blob:wl-data');
        const revokeObjectUrl = vi.fn();
        Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectUrl });
        Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revokeObjectUrl });
        const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

        renderWithRouter(<PageSetImportExport />);
        fireEvent.click(screen.getByRole('button', { name: 'Export Sets and Favourites' }));

        expect(mockSET_DB.export_sets).toHaveBeenCalled();
        expect(mockFAVOURITE_DB.export_favourites).toHaveBeenCalled();
        expect(createObjectUrl).toHaveBeenCalledWith(expect.any(Blob));
        const blob = createObjectUrl.mock.calls[0][0] as Blob;
        expect(JSON.parse(await blob.text())).toEqual({
            version: 1,
            sets: [{ uuid: 'set-1', name: 'Set One', create: 100, songs: [] }],
            favourites: [5, 2],
            settings: { version: 12, state: { settings: { theme: 'dark' } } },
        });
        expect(clickSpy).toHaveBeenCalled();
        expect(screen.getByText('Downloaded')).toBeInTheDocument();
    });

    it('imports a selected json file and shows the results', async () => {
        renderWithRouter(<PageSetImportExport />);

        const settings = { version: 12, state: { settings: { theme: 'dark' } } };
        const data = { version: 1, sets: [{ uuid: 'set-1', name: 'Set One', create: 100, songs: [] }], favourites: [1, 2], settings };
        const file = new File([JSON.stringify(data)], 'wl-data.json', { type: 'application/json' });
        const input = document.querySelector('#set-import-file') as HTMLInputElement;
        fireEvent.change(input, { target: { files: [file] } });

        expect(await screen.findByText('Import Complete')).toBeInTheDocument();
        expect(screen.getByText('Sets: 1 added, 2 updated, 3 skipped')).toBeInTheDocument();
        expect(screen.getByText('Favourites: 4 added, 5 skipped')).toBeInTheDocument();
        expect(parseFavouritesExport).toHaveBeenCalledWith([1, 2]);
        expect(parseSettingsDump).toHaveBeenCalledWith(settings);
        expect(applySettingsDump).toHaveBeenCalledWith({ theme: 'dark' });
        expect(mockSET_DB.import_sets).toHaveBeenCalledWith(data);
        expect(mockFAVOURITE_DB.import_favourites).toHaveBeenCalledWith([1, 2]);
    });

    it('rejects invalid settings before importing sets or favourites', async () => {
        renderWithRouter(<PageSetImportExport />);

        const file = new File([JSON.stringify({ version: 1, sets: [], favourites: [], settings: 'bad' })], 'wl-data.json', { type: 'application/json' });
        const input = document.querySelector('#set-import-file') as HTMLInputElement;
        fireEvent.change(input, { target: { files: [file] } });

        expect(await screen.findByRole('alert')).toHaveTextContent('Could not import data - check that the file is a valid export');
        expect(mockSET_DB.import_sets).not.toHaveBeenCalled();
        expect(mockFAVOURITE_DB.import_favourites).not.toHaveBeenCalled();
        expect(applySettingsDump).not.toHaveBeenCalled();
    });

    it('imports a dropped json file from anywhere on the screen', async () => {
        renderWithRouter(<PageSetImportExport />);

        const data = { version: 1, sets: [], favourites: [] };
        const file = new File([JSON.stringify(data)], 'wl-data.json', { type: 'application/json' });
        const dataTransfer = { files: [file], dropEffect: '' };

        fireEvent.dragEnter(document.body, { dataTransfer });
        expect(screen.getByText('Import Sets and Favourites').closest('#set-import-drop-zone')).toHaveClass('drag-over');

        fireEvent.drop(document.body, { dataTransfer });

        expect(await screen.findByText('Import Complete')).toBeInTheDocument();
        expect(screen.getByText('Sets: 1 added, 2 updated, 3 skipped')).toBeInTheDocument();
    });

    it('shows an error for invalid json files', async () => {
        renderWithRouter(<PageSetImportExport />);

        const file = new File(['not json'], 'bad.json', { type: 'application/json' });
        const input = document.querySelector('#set-import-file') as HTMLInputElement;
        fireEvent.change(input, { target: { files: [file] } });

        expect(await screen.findByRole('alert')).toHaveTextContent('Could not import data - check that the file is a valid export');
        expect(mockSET_DB.import_sets).not.toHaveBeenCalled();
        expect(mockFAVOURITE_DB.import_favourites).not.toHaveBeenCalled();
    });

    it('does not import sets if the favourites are invalid', async () => {
        parseFavouritesExport.mockImplementation(() => {
            throw new Error('Invalid favourites in data file');
        });
        renderWithRouter(<PageSetImportExport />);

        const file = new File([JSON.stringify({ version: 1, sets: [], favourites: 'bad' })], 'wl-data.json', { type: 'application/json' });
        const input = document.querySelector('#set-import-file') as HTMLInputElement;
        fireEvent.change(input, { target: { files: [file] } });

        expect(await screen.findByRole('alert')).toHaveTextContent('Could not import data - check that the file is a valid export');
        expect(mockSET_DB.import_sets).not.toHaveBeenCalled();
        expect(mockFAVOURITE_DB.import_favourites).not.toHaveBeenCalled();
    });

    it('shows an error if importing fails', async () => {
        mockSET_DB.import_sets.mockRejectedValueOnce(new Error('bad file'));
        renderWithRouter(<PageSetImportExport />);

        const file = new File([JSON.stringify({ version: 1, sets: [], favourites: [] })], 'wl-data.json', { type: 'application/json' });
        const input = document.querySelector('#set-import-file') as HTMLInputElement;
        fireEvent.change(input, { target: { files: [file] } });

        expect(await screen.findByRole('alert')).toHaveTextContent('Could not import data - check that the file is a valid export');
        expect(mockFAVOURITE_DB.import_favourites).not.toHaveBeenCalled();
    });

    it('closes when continue is clicked after import', async () => {
        const onClose = vi.fn();
        renderWithRouter(<PageSetImportExport onClose={onClose} />);

        const file = new File([JSON.stringify({ version: 1, sets: [], favourites: [] })], 'wl-data.json', { type: 'application/json' });
        const input = document.querySelector('#set-import-file') as HTMLInputElement;
        fireEvent.change(input, { target: { files: [file] } });

        expect(await screen.findByText('Import Complete')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
        expect(onClose).toHaveBeenCalled();
    });

    it('uses playlist wording in Player mode', async () => {
        playerMode = true;
        renderWithRouter(<PageSetImportExport />);
        expect(screen.getByText(/Download all your playlists, favourites and settings as a Worship Leader data file/)).toBeInTheDocument();
        expect(screen.getByText(/playlists with the same ID/)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Export Playlists and Favourites' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Import Playlists and Favourites' })).toBeInTheDocument();

        const data = { version: 1, sets: [], favourites: [] };
        const file = new File([JSON.stringify(data)], 'wl-data.json', { type: 'application/json' });
        const input = document.querySelector('#set-import-file') as HTMLInputElement;
        fireEvent.change(input, { target: { files: [file] } });
        expect(await screen.findByText('Playlists: 1 added, 2 updated, 3 skipped')).toBeInTheDocument();
    });
});
