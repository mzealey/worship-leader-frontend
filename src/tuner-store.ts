import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { persistentStorage } from './persistent-storage.es5';
import { clamp_a4, is_tuner_instrument_id, TUNER_A4_DEFAULT, type TunerInstrumentId } from './tuner';

interface TunerStore {
    instrument: TunerInstrumentId;
    a4: number;
    set_instrument: (instrument: TunerInstrumentId) => void;
    set_a4: (a4: number) => void;
}

const TUNER_STORE_KEY = 'tuner-storage';

const tunerStorage = {
    getItem: (name: string): string | null => persistentStorage.get(name) || null,
    setItem: (name: string, value: string): void => persistentStorage.set(name, value),
    removeItem: (name: string): void => persistentStorage.remove(name),
};

interface PersistedTunerState {
    instrument?: unknown;
    a4?: unknown;
}

export const useTunerStore = create<TunerStore>()(
    persist(
        (set) => ({
            instrument: 'guitar',
            a4: TUNER_A4_DEFAULT,
            set_instrument: (instrument) => set({ instrument }),
            set_a4: (a4) => set({ a4: clamp_a4(a4) }),
        }),
        {
            name: TUNER_STORE_KEY,
            storage: createJSONStorage(() => tunerStorage),
            partialize: (state) => ({ instrument: state.instrument, a4: state.a4 }),
            merge: (persisted_state, current_state) => {
                const stored = (persisted_state ?? {}) as PersistedTunerState;
                return {
                    ...current_state,
                    instrument: is_tuner_instrument_id(stored.instrument) ? stored.instrument : 'guitar',
                    a4: typeof stored.a4 === 'number' && Number.isFinite(stored.a4) ? clamp_a4(stored.a4) : TUNER_A4_DEFAULT,
                };
            },
        },
    ),
);
