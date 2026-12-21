import { create } from 'zustand';

interface ActivePlayer {
    activeFileId: number | undefined;
    setActiveFileId: (fileId?: number) => void;
}

/**
 * Shared state for whichever media item (audio or video) is currently playing.
 * Used to pause other players when a new item starts playing.
 */
export const useActivePlayer = create<ActivePlayer>((set) => ({
    activeFileId: undefined,
    setActiveFileId: (fileId?: number) => set({ activeFileId: fileId }),
}));
