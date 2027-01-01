import { lazy, Suspense } from 'react';
import { create } from 'zustand';
import type { Song } from '../song';

interface SongEditDialogStore {
    open: boolean;
    song?: Song;
    open_dialog: (song?: Song) => void;
    close_dialog: () => void;
}

const useSongEditDialog = create<SongEditDialogStore>((set) => ({
    open: false,
    song: undefined,
    open_dialog: (song) => set({ open: true, song }),
    close_dialog: () => set({ open: false, song: undefined }),
}));

export const open_new_song_dialog = () => useSongEditDialog.getState().open_dialog();
export const open_edit_song_dialog = (song: Song) => useSongEditDialog.getState().open_dialog(song);

const LazyPageEditTextarea = lazy(() => import('../page/edit').then((m) => ({ default: m.PageEditTextarea })));

export function SongEditDialog() {
    const open = useSongEditDialog((state) => state.open);
    const song = useSongEditDialog((state) => state.song);
    const close_dialog = useSongEditDialog((state) => state.close_dialog);

    if (!open) return null;

    return (
        <Suspense fallback={null}>
            <LazyPageEditTextarea key={song?.id ?? 'new'} type={song ? 'edit' : 'new'} song={song} onClose={close_dialog} />
        </Suspense>
    );
}

export const NewSongDialog = SongEditDialog;
