import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18nMock } from '../helpers/mocks/i18n';
import { renderWithRouter } from '../helpers/render';

let PageCopyTextarea: typeof import('../../src/page/copy').PageCopyTextarea;

describe('PageCopyTextarea', () => {
    const mockSong = {
        id: 1,
        title: 'Test Song',
        songxml: '<songxml>content</songxml>',
    } as any;

    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();

        vi.doMock('../../src/i18n', createI18nMock);
        vi.doMock('../../src/use-dialog', () => ({
            useDialog: (onClose?: () => void) => ({
                closed: false,
                handleClose: () => onClose?.(),
            }),
        }));
        vi.doMock('../../src/songxml-util', () => ({
            convert_to_pre: vi.fn().mockReturnValue('converted content'),
        }));

        vi.doMock('../../src/page/edit', () => ({
            EditTypeChooser: ({ onChange }: { onChange: (t: string) => void }) => (
                <select data-testid="type-chooser" onChange={(e) => onChange(e.target.value)}>
                    <option value="chords">Chords</option>
                    <option value="opensong">OpenSong</option>
                </select>
            ),
        }));

        const mod = await import('../../src/page/copy');
        PageCopyTextarea = mod.PageCopyTextarea;
    });

    it('renders copy dialog', () => {
        renderWithRouter(<PageCopyTextarea song={mockSong} />);

        expect(screen.getByText('Copy Song')).toBeInTheDocument();
    });

    it('renders cancel button', () => {
        renderWithRouter(<PageCopyTextarea song={mockSong} />);

        expect(screen.getByText('Cancel')).toBeInTheDocument();
    });

    it('renders type chooser dropdown', () => {
        renderWithRouter(<PageCopyTextarea song={mockSong} />);

        expect(screen.getByTestId('type-chooser')).toBeInTheDocument();
    });

    it('calls onClose when cancel clicked', async () => {
        const usr = userEvent.setup();
        const onClose = vi.fn();

        renderWithRouter(<PageCopyTextarea song={mockSong} onClose={onClose} />);

        await usr.click(screen.getByText('Cancel'));

        expect(onClose).toHaveBeenCalled();
    });

    it('shows the formatted lyrics in a labelled editor area', () => {
        renderWithRouter(<PageCopyTextarea song={mockSong} />);

        const editor = screen.getByRole('textbox', { name: 'Lyrics and Chords' });
        expect(editor).toHaveTextContent('converted content');
    });

    it('copies the formatted song content using the shared copy button', async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        const original_clipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
        Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });

        try {
            renderWithRouter(<PageCopyTextarea song={mockSong} />);

            fireEvent.click(screen.getByRole('button', { name: 'Copy' }));

            await waitFor(() => expect(writeText).toHaveBeenCalledWith('converted content'));
            expect(await screen.findByRole('button', { name: 'Copied' })).toBeInTheDocument();
        } finally {
            if (original_clipboard) Object.defineProperty(navigator, 'clipboard', original_clipboard);
            else delete (navigator as { clipboard?: Clipboard }).clipboard;
        }
    });
});
