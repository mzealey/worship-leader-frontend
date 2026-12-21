// Pure pitch and tuning calculations for the tuner page. Everything here is
// independent of Web Audio and the microphone so it can be unit tested.

// Tuners always spell accidentals with sharps; this is independent of the
// user's song notation setting (which may use H for B natural).
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

export type TunerInstrumentId = 'chromatic' | 'guitar' | 'bass' | 'ukulele' | 'violin';

export interface TunerInstrument {
    id: TunerInstrumentId;
    /** Open-string MIDI notes. Empty for chromatic mode. */
    strings: readonly number[];
    /** FFT buffer length. Bass needs a larger buffer to catch its low notes. */
    buffer_size: number;
}

export const TUNER_A4_MIN = 415;
export const TUNER_A4_MAX = 466;
export const TUNER_A4_DEFAULT = 440;
export const TUNER_IN_TUNE_CENTS = 5;
export const TUNER_MAX_CENTS = 50;
export const TUNER_CLARITY_THRESHOLD = 0.8;
/** Notes further than this from every open string are shown chromatically. */
export const TUNER_STRING_MATCH_CENTS = 150;
/** Ignore sub-bass noise and very high harmonics that pitch detectors sometimes report. */
export const TUNER_MIN_FREQUENCY = 30;
export const TUNER_MAX_FREQUENCY = 5000;
/** Ignore detections this far below the lowest open string of the selected instrument. */
const TUNER_STRING_MIN_MARGIN_SEMITONES = 3;

export const TUNER_INSTRUMENTS: readonly TunerInstrument[] = [
    { id: 'chromatic', strings: [], buffer_size: 4096 },
    // Standard EADGBE from low E2 to high E4.
    { id: 'guitar', strings: [40, 45, 50, 55, 59, 64], buffer_size: 4096 },
    // Standard EADG bass from E1.
    { id: 'bass', strings: [28, 33, 38, 43], buffer_size: 8192 },
    // Standard re-entrant GCEA ukulele.
    { id: 'ukulele', strings: [67, 60, 64, 69], buffer_size: 4096 },
    // Standard GDAE violin from G3 to E5.
    { id: 'violin', strings: [55, 62, 69, 76], buffer_size: 4096 },
];

export function is_tuner_instrument_id(value: unknown): value is TunerInstrumentId {
    return typeof value === 'string' && TUNER_INSTRUMENTS.some((instrument) => instrument.id === value);
}

export function get_tuner_instrument(id: TunerInstrumentId): TunerInstrument {
    return TUNER_INSTRUMENTS.find((instrument) => instrument.id === id) ?? TUNER_INSTRUMENTS[0];
}

export function clamp_a4(value: number): number {
    return Math.min(TUNER_A4_MAX, Math.max(TUNER_A4_MIN, Math.round(value)));
}

export function midi_to_frequency(midi: number, a4: number = TUNER_A4_DEFAULT): number {
    return a4 * 2 ** ((midi - 69) / 12);
}

export function frequency_to_midi(frequency: number, a4: number = TUNER_A4_DEFAULT): number {
    return 69 + 12 * Math.log2(frequency / a4);
}

export function midi_to_note_name(midi: number): string {
    const rounded = Math.round(midi);
    const note = NOTE_NAMES[((rounded % 12) + 12) % 12];
    const octave = Math.floor(rounded / 12) - 1;
    return `${note}${octave}`;
}

export interface TunerReading {
    /** Detected frequency in Hz. */
    frequency: number;
    /** Pitch clarity from 0 to 1. */
    clarity: number;
    /** Name of the nearest chromatic note, e.g. "E2". */
    chromatic_note: string;
    /** MIDI number of the nearest chromatic note. */
    chromatic_midi: number;
    /** Cents from the nearest chromatic note, in [-50, 50). */
    chromatic_cents: number;
    /** Target note name (the matched open string or the chromatic note). */
    note: string;
    /** MIDI number of the target note. */
    midi: number;
    /** Target frequency of the note in Hz. */
    target_frequency: number;
    /** Offset from the target note in cents; positive means sharp. */
    cents: number;
    /** Index of the matched open string when a stringed instrument is selected. */
    string_index?: number;
    in_tune: boolean;
}

export function resolve_tuner_reading(
    frequency: number,
    clarity: number,
    instrument: TunerInstrument,
    a4: number = TUNER_A4_DEFAULT,
): TunerReading | undefined {
    if (
        !Number.isFinite(frequency) ||
        frequency < TUNER_MIN_FREQUENCY ||
        frequency > TUNER_MAX_FREQUENCY ||
        !Number.isFinite(clarity) ||
        clarity < TUNER_CLARITY_THRESHOLD
    ) {
        return undefined;
    }

    const raw_midi = frequency_to_midi(frequency, a4);
    if (!Number.isFinite(raw_midi)) return undefined;

    if (instrument.strings.length && raw_midi < Math.min(...instrument.strings) - TUNER_STRING_MIN_MARGIN_SEMITONES) {
        return undefined;
    }

    const chromatic_midi = Math.round(raw_midi);
    const chromatic_cents = (raw_midi - chromatic_midi) * 100;
    const chromatic_note = midi_to_note_name(chromatic_midi);

    const chromatic_reading: TunerReading = {
        frequency,
        clarity,
        chromatic_note,
        chromatic_midi,
        chromatic_cents,
        note: chromatic_note,
        midi: chromatic_midi,
        target_frequency: midi_to_frequency(chromatic_midi, a4),
        cents: chromatic_cents,
        in_tune: Math.abs(chromatic_cents) <= TUNER_IN_TUNE_CENTS,
    };

    if (!instrument.strings.length) return chromatic_reading;

    let string_index = 0;
    let closest_distance = Infinity;
    instrument.strings.forEach((midi, index) => {
        const distance = Math.abs(raw_midi - midi);
        if (distance < closest_distance) {
            closest_distance = distance;
            string_index = index;
        }
    });

    // A note far from every open string (e.g. 440Hz A4 on a guitar) is not a
    // string target, so show it as its real chromatic note instead of claiming
    // the nearest open string is hundreds of cents out of tune.
    if (closest_distance * 100 > TUNER_STRING_MATCH_CENTS) return chromatic_reading;

    const midi = instrument.strings[string_index];
    const cents = (raw_midi - midi) * 100;
    return {
        frequency,
        clarity,
        chromatic_note,
        chromatic_midi,
        chromatic_cents,
        note: midi_to_note_name(midi),
        midi,
        target_frequency: midi_to_frequency(midi, a4),
        cents,
        string_index,
        in_tune: Math.abs(cents) <= TUNER_IN_TUNE_CENTS,
    };
}

export function median(values: readonly number[]): number {
    if (!values.length) return 0;
    const sorted = [...values].sort((a, b) => a - b);
    const middle = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export const TUNER_SMOOTHING_FRAMES = 5;

/** Adds a detected frequency to the smoothing history, resetting it if the note jumps. */
export function smooth_frequency(history: readonly number[], frequency: number): number[] {
    if (history.length) {
        const jump_cents = Math.abs(1200 * Math.log2(frequency / median(history)));
        if (jump_cents > TUNER_MAX_CENTS) return [frequency];
    }
    return [...history, frequency].slice(-TUNER_SMOOTHING_FRAMES);
}

/** Maps cents to a needle angle in degrees from vertical for the tuner gauge. */
export function cents_to_needle_angle(cents: number): number {
    const clamped = Math.min(TUNER_MAX_CENTS, Math.max(-TUNER_MAX_CENTS, cents));
    return (clamped / TUNER_MAX_CENTS) * 90;
}
