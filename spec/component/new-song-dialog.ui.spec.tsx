import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Song } from '../../src/song';

type DialogMod = typeof import('../../src/component/new-song-dialog');

describe('SongEditDialog', () => {
    let mod: DialogMod;

    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        vi.doMock('../../src/page/edit', () => ({
            PageEditTextarea: ({ type, song, onClose }: { type: string; song?: Song; onClose?: () => void }) => (
                <div data-testid="edit-dialog" data-type={type} data-song={song?.id ?? ''}>
                    <button onClick={onClose}>close-edit</button>
                </div>
            ),
        }));
        mod = await import('../../src/component/new-song-dialog');
    });

    it('opens the new song dialog over the current page and closes it', async () => {
        render(<mod.SongEditDialog />);
        expect(screen.queryByTestId('edit-dialog')).toBeNull();

        act(() => mod.open_new_song_dialog());
        expect(await screen.findByTestId('edit-dialog')).toHaveAttribute('data-type', 'new');
        expect(screen.getByTestId('edit-dialog')).toHaveAttribute('data-song', '');

        fireEvent.click(screen.getByRole('button', { name: 'close-edit' }));
        expect(screen.queryByTestId('edit-dialog')).toBeNull();
    });

    it('opens the edit song dialog with the current song and closes it', async () => {
        const song = { id: 42, title: 'Song' } as Song;
        render(<mod.SongEditDialog />);

        act(() => mod.open_edit_song_dialog(song));
        expect(await screen.findByTestId('edit-dialog')).toHaveAttribute('data-type', 'edit');
        expect(screen.getByTestId('edit-dialog')).toHaveAttribute('data-song', '42');

        fireEvent.click(screen.getByRole('button', { name: 'close-edit' }));
        expect(screen.queryByTestId('edit-dialog')).toBeNull();
    });
});
