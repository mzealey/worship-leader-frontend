import { create } from 'zustand';
import { open_new_song_dialog } from './component/new-song-dialog';
import { navigate_to } from './navigation';

export interface HelpTarget {
    to: string;
    selector?: string;
    action?: 'new-song';
}

interface HelpFlashState {
    target: HelpTarget | undefined;
    token: number;
    show: (target: HelpTarget) => void;
    clear: () => void;
}

export const useHelpFlashStore = create<HelpFlashState>((set) => ({
    target: undefined,
    token: 0,
    show: (target) => set((state) => ({ target, token: state.token + 1 })),
    clear: () => set({ target: undefined }),
}));

export function navigate_to_help_target(target: HelpTarget): void {
    if (target.action === 'new-song') open_new_song_dialog();
    navigate_to(target.to);
    useHelpFlashStore.getState().show(target);
}
