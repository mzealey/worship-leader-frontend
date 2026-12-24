import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CopyButton } from '../../src/component/copy-button';
import { renderWithProviders } from '../helpers/render';

function withClipboard<T>(clipboard: { writeText: ReturnType<typeof vi.fn> } | undefined, fn: () => Promise<T>): Promise<T> {
    const original_clipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
    if (clipboard) Object.defineProperty(navigator, 'clipboard', { configurable: true, value: clipboard });
    else delete (navigator as { clipboard?: Clipboard }).clipboard;

    return fn().finally(() => {
        if (original_clipboard) Object.defineProperty(navigator, 'clipboard', original_clipboard);
        else delete (navigator as { clipboard?: Clipboard }).clipboard;
    });
}

describe('CopyButton', () => {
    it('copies the supplied text and shows copied feedback', async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);

        await withClipboard({ writeText }, async () => {
            renderWithProviders(<CopyButton text="copy me" />);

            fireEvent.click(screen.getByRole('button', { name: 'Copy' }));

            await waitFor(() => expect(writeText).toHaveBeenCalledWith('copy me'));
            expect(await screen.findByRole('button', { name: 'Copied' })).toBeInTheDocument();
        });
    });

    it('does not show copied feedback when copying fails', async () => {
        const writeText = vi.fn().mockRejectedValue(new Error('denied'));

        await withClipboard({ writeText }, async () => {
            renderWithProviders(<CopyButton text="copy me" />);

            fireEvent.click(screen.getByRole('button', { name: 'Copy' }));

            await waitFor(() => expect(writeText).toHaveBeenCalledWith('copy me'));
            expect(screen.getByRole('button', { name: 'Copy' })).toBeInTheDocument();
        });
    });
});
