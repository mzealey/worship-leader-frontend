import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18nMock } from '../helpers/mocks/i18n';
import { renderWithProviders } from '../helpers/render';

const createSetMock = vi.fn();

describe('DialogSetCreate', () => {
    let DialogSetCreate: typeof import('../../src/page/dialog-set-create').DialogSetCreate;

    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        createSetMock.mockReset();
        createSetMock.mockResolvedValue(42);
        vi.doMock('../../src/i18n', createI18nMock);
        vi.doMock('../../src/set-db', () => ({
            SET_DB: { create_set: createSetMock },
        }));
        const mod = await import('../../src/page/dialog-set-create');
        DialogSetCreate = mod.DialogSetCreate;
    });

    it('creates a playlist with a trimmed name and closes', async () => {
        const onCreated = vi.fn();
        const onClose = vi.fn();
        renderWithProviders(<DialogSetCreate onClose={onClose} onCreated={onCreated} />);

        const createButton = screen.getByRole('button', { name: 'Create' });
        expect(createButton).toBeDisabled();
        expect(document.querySelector('.MuiDialogContent-root')).toHaveClass('dialog-form-content');

        const input = screen.getByLabelText('Name');
        fireEvent.input(input, { target: { value: '  Sunday Morning  ' } });
        expect(createButton).not.toBeDisabled();

        fireEvent.click(createButton);
        await waitFor(() => expect(createSetMock).toHaveBeenCalledWith('Sunday Morning'));
        expect(onCreated).toHaveBeenCalledWith(42);
        expect(onClose).toHaveBeenCalled();
    });

    it('creates with the enter key when a name is present', async () => {
        const onCreated = vi.fn();
        renderWithProviders(<DialogSetCreate onCreated={onCreated} />);

        const input = screen.getByLabelText('Name');
        fireEvent.keyUp(input, { key: 'Enter' });
        expect(createSetMock).not.toHaveBeenCalled();

        fireEvent.input(input, { target: { value: 'Youth Night' } });
        fireEvent.keyUp(input, { key: 'a' });
        expect(createSetMock).not.toHaveBeenCalled();

        fireEvent.keyUp(input, { key: 'Enter' });
        await waitFor(() => expect(createSetMock).toHaveBeenCalledWith('Youth Night'));
        expect(onCreated).toHaveBeenCalledWith(42);
    });

    it('cancels without creating', () => {
        renderWithProviders(<DialogSetCreate />);
        fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
        expect(createSetMock).not.toHaveBeenCalled();
    });
});
