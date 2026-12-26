import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18nMock } from '../helpers/mocks/i18n';
import { createSettingsStoreMock } from '../helpers/mocks/settings-store';
import { renderWithProviders } from '../helpers/render';

let PageFirsttimeWelcome: typeof import('../../src/page/firsttime-welcome').PageFirsttimeWelcome;
let settingsMock: ReturnType<typeof createSettingsStoreMock>;

describe('PageFirsttimeWelcome', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        settingsMock = createSettingsStoreMock();

        vi.doMock('../../src/i18n', createI18nMock);
        vi.doMock('../../src/settings-store', () => settingsMock);
        vi.doMock('../../src/component/top-bar', () => ({
            TopBar: ({ title }: { title: string }) => <div data-testid="topbar">{title}</div>,
        }));

        const mod = await import('../../src/page/firsttime-welcome');
        PageFirsttimeWelcome = mod.PageFirsttimeWelcome;
    });

    it('keeps the welcome page simple without help or intro text', () => {
        renderWithProviders(<PageFirsttimeWelcome onComplete={() => {}} />);

        expect(screen.getByTestId('topbar')).toHaveTextContent('Welcome to Worship Leader');
        expect(screen.queryByText(/Welcome to Worship Leader\./)).not.toBeInTheDocument();
        expect(screen.queryByText(/Choose the language/)).not.toBeInTheDocument();
        expect(screen.queryByText(/help message/)).not.toBeInTheDocument();
    });

    it('renders continue button', () => {
        renderWithProviders(<PageFirsttimeWelcome onComplete={() => {}} />);

        expect(screen.getByText('Continue')).toBeInTheDocument();
    });

    it('calls onComplete when continue is clicked', async () => {
        const usr = userEvent.setup();
        const onComplete = vi.fn();

        renderWithProviders(<PageFirsttimeWelcome onComplete={onComplete} />);

        await usr.click(screen.getByText('Continue'));

        expect(onComplete).toHaveBeenCalled();
    });

    it('renders language chooser', () => {
        renderWithProviders(<PageFirsttimeWelcome onComplete={() => {}} />);

        const select = document.querySelector('select');
        expect(select).toBeInTheDocument();
    });

    it('renders and updates the app mode selector', () => {
        renderWithProviders(<PageFirsttimeWelcome onComplete={() => {}} />);

        const modeGroup = screen.getByRole('group', { name: 'App mode' });
        expect(modeGroup).toHaveTextContent('Worship Leader');
        expect(modeGroup).toHaveTextContent('Show everything: advanced search, chords and sheet music');
        expect(modeGroup).toHaveTextContent('Player');
        expect(modeGroup).toHaveTextContent('Just listen to worship and see the lyrics');
        expect(screen.getByTestId('worship-mode-illustration')).toBeInTheDocument();
        expect(screen.getByTestId('player-mode-illustration')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: /Player/ }));
        expect(settingsMock.settingSetters['app-mode']).toHaveBeenCalledWith('player');
    });
});
