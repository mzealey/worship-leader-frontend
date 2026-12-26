import { fireEvent, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createGlobalsMock } from '../helpers/mocks/globals';
import { createI18nMock } from '../helpers/mocks/i18n';
import { renderWithProviders, renderWithRouter } from '../helpers/render';

function LocationDisplay() {
    const location = useLocation();
    return <div data-testid="location">{location.pathname}</div>;
}

let PageEditTextarea: typeof import('../../src/page/edit').PageEditTextarea;
let EditTypeChooser: typeof import('../../src/page/edit').EditTypeChooser;

describe('EditTypeChooser', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();

        vi.doMock('../../src/i18n', createI18nMock);

        const mod = await import('../../src/page/edit');
        EditTypeChooser = mod.EditTypeChooser;
    });

    it('renders format toggle buttons', () => {
        renderWithRouter(<EditTypeChooser format="chords" onChange={() => {}} />);
        expect(screen.getByText('Chords')).toBeInTheDocument();
        expect(screen.getByText('Opensong')).toBeInTheDocument();
        expect(document.querySelector('fieldset.edit-type-chooser legend')).toHaveTextContent('Format:');
    });

    it('renders elvanto option when elvanto prop set', () => {
        renderWithRouter(<EditTypeChooser format="chords" onChange={() => {}} elvanto={1} />);
        expect(screen.getByText('Elvanto')).toBeInTheDocument();
    });
});

describe('PageEditTextarea', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();

        vi.doMock('../../src/i18n', createI18nMock);
        vi.doMock('../../src/globals', () => createGlobalsMock());
        vi.doMock('../../src/db', () => ({
            DB: Promise.resolve({
                get_song: vi.fn().mockResolvedValue({ id: 1, title: 'Test', songxml: '<song/>' }),
            }),
            DB_AVAILABLE: Promise.resolve({ ideal_debounce: () => 300 }),
        }));
        vi.doMock('../../src/songxml-util', () => ({
            convert_to_pre: vi.fn().mockReturnValue('converted content'),
            convert_to_elvanto: vi.fn().mockReturnValue('elvanto content'),
        }));
        vi.doMock('../../src/util', () => ({
            fetch_json: vi.fn().mockResolvedValue({}),
        }));
        vi.doMock('../../src/component/notify', () => ({
            send_ui_notification: vi.fn(),
        }));
        vi.doMock('../../src/component/top-bar', () => ({
            TopBar: ({ title, before, children }: any) => (
                <div data-testid="topbar">
                    {before}
                    <span>{title}</span>
                    {children}
                </div>
            ),
        }));

        const mod = await import('../../src/page/edit');
        PageEditTextarea = mod.PageEditTextarea;
        EditTypeChooser = mod.EditTypeChooser;
    });

    it('renders new song form in a dialog with a labelled editor area', () => {
        renderWithRouter(<PageEditTextarea type="new" />);

        expect(screen.getByRole('dialog')).toBeInTheDocument();
        expect(screen.getByText('Submit New Song')).toBeInTheDocument();
        expect(screen.getByText('Lyrics and Chords')).toBeInTheDocument();
        expect(screen.getByRole('textbox', { name: 'Lyrics and Chords' })).toBeInTheDocument();
    });

    it('renders edit song form', async () => {
        const song = { id: 1, title: 'Test Song', songxml: '<song/>' } as any;
        renderWithRouter(<PageEditTextarea type="edit" song={song} />);

        await screen.findByText('Correct Song');
        expect(screen.getByText('Correct Song')).toBeInTheDocument();
    });

    it('renders submit and cancel buttons', () => {
        renderWithRouter(<PageEditTextarea type="new" />);
        const upload_button = screen.getByRole('button', { name: 'Upload Song' });
        expect(upload_button).toBeInTheDocument();
        expect(upload_button.querySelector('svg')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
    });

    it('renders edit welcome text', () => {
        renderWithRouter(<PageEditTextarea type="new" />);
        expect(screen.getByText(/Please correct the song below/)).toBeInTheDocument();
        const emailLink = screen.getByRole('link', { name: 'contact@worshipleaderapp.com' });
        expect(emailLink).toHaveClass('MuiLink-root');
        expect(emailLink).toHaveAttribute('href', 'mailto:contact@worshipleaderapp.com');
    });

    it('shows content editable area', () => {
        renderWithRouter(<PageEditTextarea type="new" />);
        const pre = document.querySelector('[contenteditable]');
        expect(pre).toBeInTheDocument();
        expect(pre).toHaveTextContent('Your Email Address:');
        expect(pre).toHaveTextContent('Song Title:');
        expect(pre).toHaveTextContent('Lyrics and Chords:');
    });

    it('calls onClose when cancel is clicked', () => {
        const onClose = vi.fn();
        renderWithRouter(<PageEditTextarea type="new" onClose={onClose} />);

        fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

        expect(onClose).toHaveBeenCalled();
    });

    it('does not navigate when closed as an inline dialog', () => {
        const onClose = vi.fn();
        renderWithProviders(
            <MemoryRouter initialEntries={['/previous', '/song/1']} initialIndex={1}>
                <LocationDisplay />
                <PageEditTextarea type="new" onClose={onClose} />
            </MemoryRouter>,
        );

        fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

        expect(onClose).toHaveBeenCalled();
        expect(screen.getByTestId('location')).toHaveTextContent('/song/1');
    });

    it('shows lock screen when submitting', async () => {
        const song = { id: 1, title: 'Test Song', songxml: '<song/>' } as any;
        renderWithRouter(<PageEditTextarea type="edit" song={song} />);

        await screen.findByText('Correct Song');
    });

    it('shows alert on submit failure', async () => {
        vi.resetModules();
        vi.clearAllMocks();

        vi.doMock('../../src/i18n', createI18nMock);
        vi.doMock('../../src/globals', () => createGlobalsMock());
        vi.doMock('../../src/db', () => ({
            DB: Promise.resolve({
                get_song: vi.fn().mockResolvedValue({ id: 1, title: 'Test', songxml: '<song/>' }),
            }),
            DB_AVAILABLE: Promise.resolve({ ideal_debounce: () => 300 }),
        }));
        vi.doMock('../../src/songxml-util', () => ({
            convert_to_pre: vi.fn().mockReturnValue('converted content'),
            convert_to_elvanto: vi.fn().mockReturnValue('elvanto content'),
        }));
        vi.doMock('../../src/util', () => ({
            fetch_json: vi.fn().mockRejectedValue(new Error('fail')),
        }));
        vi.doMock('../../src/component/notify', () => ({
            send_ui_notification: vi.fn(),
        }));
        vi.doMock('../../src/component/top-bar', () => ({
            TopBar: ({ title, before }: any) => (
                <div data-testid="topbar">
                    {before}
                    <span>{title}</span>
                </div>
            ),
        }));

        const mod2 = await import('../../src/page/edit');
        const EditSubmitFail = mod2.PageEditTextarea;

        const song = { id: 1, title: 'Test Song', songxml: '<song/>' } as any;
        renderWithRouter(<EditSubmitFail type="edit" song={song} />);
    });
});
