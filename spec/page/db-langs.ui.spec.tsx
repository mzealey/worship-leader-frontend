import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18nMock } from '../helpers/mocks/i18n';
import { createUseDialogMock } from '../helpers/mocks/use-dialog';
import { renderWithRouter } from '../helpers/render';

const sendUiNotificationMock = vi.fn();
let mockGetDbLangs: ReturnType<typeof vi.fn>;
let refreshLanguagesMock: ReturnType<typeof vi.fn>;
let populateDbMock: ReturnType<typeof vi.fn>;
let saveChosenLangsMock: ReturnType<typeof vi.fn>;

let DialogDbLangs: typeof import('../../src/page/db-langs').DialogDbLangs;
let PageDbLangs: typeof import('../../src/page/db-langs').PageDbLangs;

const defaultLangs = [
    { code: 'en', position: 'top', selected: true, count: 100, quality_mp3_count: 12, unidecoded: 'english' },
    { code: 'fr', position: 'bottom', selected: false, count: 50, quality_mp3_count: 5, unidecoded: 'french' },
];
let playerMode = false;

describe('DialogDbLangs', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        playerMode = false;

        mockGetDbLangs = vi.fn().mockResolvedValue(defaultLangs);
        refreshLanguagesMock = vi.fn().mockResolvedValue(undefined);
        populateDbMock = vi.fn().mockResolvedValue(undefined);
        saveChosenLangsMock = vi.fn();

        vi.doMock('../../src/i18n', createI18nMock);
        vi.doMock('../../src/app-mode', () => ({
            useIsPlayerMode: () => playerMode,
            useAppMode: () => (playerMode ? 'player' : 'worship'),
            getAppMode: () => (playerMode ? 'player' : 'worship'),
        }));
        vi.doMock('../../src/use-dialog', createUseDialogMock);
        vi.doMock('../../src/db-language-utils', () => ({
            getDbLangs: mockGetDbLangs,
        }));
        vi.doMock('../../src/db', () => ({
            DB_AVAILABLE: Promise.resolve({
                refresh_languages: refreshLanguagesMock,
                populate_db: populateDbMock,
            }),
            on_db_languages_update: { subscribe: vi.fn(() => ({ unsubscribe: vi.fn() })), next: vi.fn() },
        }));
        vi.doMock('../../src/db/common', () => ({
            save_db_chosen_langs: saveChosenLangsMock,
        }));
        vi.doMock('../../src/component/notify', () => ({
            send_ui_notification: sendUiNotificationMock,
        }));
        vi.doMock('../../src/component/top-bar', () => ({
            TopBar: ({ title }: any) => <div data-testid="topbar">{title}</div>,
        }));

        const mod = await import('../../src/page/db-langs');
        DialogDbLangs = mod.DialogDbLangs;
        PageDbLangs = mod.PageDbLangs;
    });

    it('renders language selection dialog', async () => {
        renderWithRouter(<DialogDbLangs />);

        await screen.findByText('Choose Song Languages');
        expect(screen.getByText('Choose Song Languages')).toBeInTheDocument();
        expect(document.querySelector('.MuiDialogContent-root')).toHaveClass('dialog-input-content');
        expect(await screen.findByText('en')).toBeInTheDocument();
        expect(screen.getByText('fr')).toBeInTheDocument();
        expect(screen.getByText('100')).toBeInTheDocument();
        expect(screen.getByText('50')).toBeInTheDocument();
        expect(screen.getByLabelText('Filter')).toBeInTheDocument();
        expect(mockGetDbLangs).toHaveBeenCalledWith(expect.objectContaining({ ui_lang: 'en' }));
        expect(screen.queryByText('Please select one or more song databases that you wish to download')).not.toBeInTheDocument();
    });

    it('shows quality MP3 counts in Player mode', async () => {
        playerMode = true;
        renderWithRouter(<DialogDbLangs />);

        await screen.findByText('en');
        expect(screen.getByText('12')).toBeInTheDocument();
        expect(screen.getByText('5')).toBeInTheDocument();
        expect(screen.queryByText('100')).toBeNull();
    });

    it('only shows language packs with songs in the current mode', async () => {
        mockGetDbLangs.mockResolvedValue([
            ...defaultLangs,
            { code: 'de', position: 'bottom', selected: false, count: 20, quality_mp3_count: 0, unidecoded: 'german' },
            { code: 'es', position: 'bottom', selected: false, count: 0, quality_mp3_count: 0, unidecoded: 'spanish' },
        ]);
        renderWithRouter(<DialogDbLangs />);

        await screen.findByText('en');
        expect(screen.getByText('fr')).toBeInTheDocument();
        expect(screen.getByText('de')).toBeInTheDocument();
        expect(screen.queryByText('es')).toBeNull();
    });

    it('hides packs with no quality MP3 songs in Player mode', async () => {
        playerMode = true;
        mockGetDbLangs.mockResolvedValue([
            ...defaultLangs,
            { code: 'de', position: 'bottom', selected: false, count: 20, quality_mp3_count: 0, unidecoded: 'german' },
        ]);
        renderWithRouter(<DialogDbLangs />);

        await screen.findByText('en');
        expect(screen.getByText('fr')).toBeInTheDocument();
        expect(screen.queryByText('de')).toBeNull();
    });

    it('shows an error and retries when language loading resolves empty', async () => {
        mockGetDbLangs.mockResolvedValueOnce(undefined).mockResolvedValueOnce(defaultLangs);
        renderWithRouter(<DialogDbLangs />);

        expect(
            await screen.findByText(
                'There was an error downloading or installing the song databases. Either your device has run out of space or you have a problem with your internet connection. Please check and try again.',
            ),
        ).toBeInTheDocument();

        fireEvent.click(screen.getByText('Retry'));

        expect(await screen.findByText('en')).toBeInTheDocument();
        expect(mockGetDbLangs).toHaveBeenCalledTimes(2);
    });

    it('handles rejected language loading and allows retry', async () => {
        mockGetDbLangs.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(defaultLangs);
        renderWithRouter(<DialogDbLangs />);

        expect(await screen.findByText('Retry')).toBeInTheDocument();
        fireEvent.click(screen.getByText('Retry'));

        expect(await screen.findByText('en')).toBeInTheDocument();
        expect(mockGetDbLangs).toHaveBeenCalledTimes(2);
    });

    it('shows a download error with retry when update fails', async () => {
        refreshLanguagesMock.mockRejectedValueOnce(new Error('network error'));
        renderWithRouter(<DialogDbLangs />);

        await screen.findByText('en');
        await waitFor(() => expect(screen.getByText('Update Song Languages')).not.toBeDisabled());
        fireEvent.click(screen.getByText('Update Song Languages'));

        expect(await screen.findByText('Retry')).toBeInTheDocument();
        expect(screen.getByText(/There was an error downloading/)).toBeInTheDocument();

        fireEvent.click(screen.getByText('Retry'));

        await waitFor(() => {
            expect(refreshLanguagesMock).toHaveBeenCalledTimes(2);
            expect(populateDbMock).toHaveBeenCalledWith(false, expect.any(Function));
            expect(sendUiNotificationMock).toHaveBeenCalledWith({ message: 'Successfully downloaded and installed your song databases' });
        });
    });

    it('preserves hidden selected languages in Player mode when saving', async () => {
        playerMode = true;
        mockGetDbLangs.mockResolvedValue([
            ...defaultLangs,
            { code: 'de', position: 'bottom', selected: true, count: 20, quality_mp3_count: 0, unidecoded: 'german' },
        ]);
        renderWithRouter(<DialogDbLangs />);

        await screen.findByText('en');
        expect(screen.queryByText('de')).toBeNull();
        await waitFor(() => expect(screen.getByText('Update Song Languages')).not.toBeDisabled());
        fireEvent.click(screen.getByText('Update Song Languages'));

        await waitFor(() => expect(saveChosenLangsMock).toHaveBeenCalled());
        expect(saveChosenLangsMock.mock.calls[0][0].slice().sort()).toEqual(['de', 'en']);
        expect(populateDbMock).toHaveBeenCalledWith(false, expect.any(Function));
    });

    describe('PageDbLangs', () => {
        it('renders top-level page and loads languages', async () => {
            renderWithRouter(<PageDbLangs />);
            expect(screen.getByTestId('topbar')).toBeInTheDocument();
            expect(await screen.findByText('en')).toBeInTheDocument();
        });
    });
});
