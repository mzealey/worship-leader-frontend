import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18nMock } from '../helpers/mocks/i18n';
import { renderWithRouter } from '../helpers/render';

let PageSetRename: typeof import('../../src/page/dialog-set-rename').PageSetRename;
let mockSET_DB: {
    rename_set: ReturnType<typeof vi.fn>;
    get_set_title: ReturnType<typeof vi.fn>;
};
let playerMode = false;

describe('PageSetRename', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        playerMode = false;

        mockSET_DB = {
            rename_set: vi.fn().mockResolvedValue(undefined),
            get_set_title: vi.fn().mockResolvedValue('Current Name'),
        };

        vi.doMock('../../src/i18n', createI18nMock);
        vi.doMock('../../src/set-db', () => ({
            SET_DB: mockSET_DB,
        }));
        vi.doMock('../../src/app-mode', () => ({
            useIsPlayerMode: () => playerMode,
            useAppMode: () => (playerMode ? 'player' : 'worship'),
        }));

        const mod = await import('../../src/page/dialog-set-rename');
        PageSetRename = mod.PageSetRename;
    });

    it('renders rename dialog', () => {
        renderWithRouter(<PageSetRename set_id={1} />);

        expect(screen.getByText('Rename Set')).toBeInTheDocument();
        expect(screen.getByText('Cancel')).toBeInTheDocument();
        expect(document.querySelector('.MuiDialogContent-root')).toHaveClass('dialog-form-content');
    });

    it('uses playlist wording in Player mode', () => {
        playerMode = true;
        renderWithRouter(<PageSetRename set_id={1} />);
        expect(screen.getByText('Rename Playlist')).toBeInTheDocument();
    });

    it('loads current set name', async () => {
        renderWithRouter(<PageSetRename set_id={1} />);

        await waitFor(() => {
            expect(mockSET_DB.get_set_title).toHaveBeenCalledWith(1);
        });
    });

    it('disables rename button when name is empty', () => {
        mockSET_DB.get_set_title.mockResolvedValue('');

        renderWithRouter(<PageSetRename set_id={1} />);

        const renameBtn = screen.getByText('Rename');
        expect(renameBtn).toBeDisabled();
    });

    it('calls rename_set on rename button click', async () => {
        const user = userEvent.setup();

        renderWithRouter(<PageSetRename set_id={5} />);

        // The input has preloaded value 'Current Name' from get_set_title
        const input = document.querySelector('input')!;
        await user.tripleClick(input); // select all current text
        await user.keyboard('New Name');

        await user.click(screen.getByText('Rename'));

        expect(mockSET_DB.rename_set).toHaveBeenCalledWith(5, 'New Name');
    });
});
