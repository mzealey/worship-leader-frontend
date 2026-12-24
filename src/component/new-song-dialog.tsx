import { lazy, Suspense } from 'react';
import { create } from 'zustand';

interface NewSongDialogStore {
    open: boolean;
    set_open: (open: boolean) => void;
}

const useNewSongDialog = create<NewSongDialogStore>((set) => ({
    open: false,
    set_open: (open) => set({ open }),
}));

export const open_new_song_dialog = () => useNewSongDialog.getState().set_open(true);

const LazyPageEditTextarea = lazy(() => import('../page/edit').then((m) => ({ default: m.PageEditTextarea })));

export function NewSongDialog() {
    const open = useNewSongDialog((state) => state.open);
    const set_open = useNewSongDialog((state) => state.set_open);

    if (!open) return null;

    return (
        <Suspense fallback={null}>
            <LazyPageEditTextarea type="new" onClose={() => set_open(false)} />
        </Suspense>
    );
}
