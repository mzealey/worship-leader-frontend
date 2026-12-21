import { PitchDetector } from 'pitchy';
import { describe, expect, it } from 'vitest';
import {
    cents_to_needle_angle,
    clamp_a4,
    frequency_to_midi,
    get_tuner_instrument,
    is_tuner_instrument_id,
    median,
    midi_to_frequency,
    midi_to_note_name,
    resolve_tuner_reading,
    smooth_frequency,
    TUNER_A4_DEFAULT,
    TUNER_CLARITY_THRESHOLD,
    TUNER_INSTRUMENTS,
    TUNER_MAX_CENTS,
    TUNER_MAX_FREQUENCY,
    TUNER_MIN_FREQUENCY,
    TUNER_SMOOTHING_FRAMES,
    TUNER_STRING_MATCH_CENTS,
} from '../src/tuner';

function sine_wave(frequency: number, sample_rate = 44100, length = 4096, amplitude = 0.5): Float32Array<ArrayBuffer> {
    const samples = new Float32Array(length);
    for (let i = 0; i < length; i++) {
        const phase = (2 * Math.PI * frequency * i) / sample_rate;
        samples[i] = amplitude * (Math.sin(phase) + 0.25 * Math.sin(2 * phase));
    }
    return samples;
}

describe('tuner note maths', () => {
    it('converts between MIDI notes and frequencies', () => {
        expect(midi_to_frequency(69)).toBeCloseTo(440, 5);
        expect(midi_to_frequency(40)).toBeCloseTo(82.4069, 3);
        expect(frequency_to_midi(440)).toBeCloseTo(69, 5);
        expect(frequency_to_midi(midi_to_frequency(40))).toBeCloseTo(40, 5);

        expect(midi_to_frequency(69, 442)).toBeCloseTo(442, 5);
        expect(frequency_to_midi(442, 442)).toBeCloseTo(69, 5);
    });

    it('names notes using standard sharp spelling with octaves', () => {
        expect(midi_to_note_name(60)).toBe('C4');
        expect(midi_to_note_name(69)).toBe('A4');
        expect(midi_to_note_name(40)).toBe('E2');
        expect(midi_to_note_name(61)).toBe('C#4');
        expect(midi_to_note_name(28)).toBe('E1');
        expect(midi_to_note_name(70.4)).toBe('A#4');
    });

    it('clamps A4 calibration to a sensible range', () => {
        expect(clamp_a4(400)).toBe(415);
        expect(clamp_a4(500)).toBe(466);
        expect(clamp_a4(442)).toBe(442);
        expect(clamp_a4(440.6)).toBe(441);
    });

    it('contains the standard instrument tunings', () => {
        const tunings = Object.fromEntries(TUNER_INSTRUMENTS.map((instrument) => [instrument.id, instrument.strings.map((midi) => midi_to_note_name(midi))]));
        expect(tunings.chromatic).toEqual([]);
        expect(tunings.guitar).toEqual(['E2', 'A2', 'D3', 'G3', 'B3', 'E4']);
        expect(tunings.bass).toEqual(['E1', 'A1', 'D2', 'G2']);
        expect(tunings.ukulele).toEqual(['G4', 'C4', 'E4', 'A4']);
        expect(tunings.violin).toEqual(['G3', 'D4', 'A4', 'E5']);
        expect(get_tuner_instrument('bass').buffer_size).toBe(8192);
    });

    it('validates instrument ids and falls back to chromatic', () => {
        expect(is_tuner_instrument_id('guitar')).toBe(true);
        expect(is_tuner_instrument_id('banjo')).toBe(false);
        expect(is_tuner_instrument_id(undefined)).toBe(false);
        expect(get_tuner_instrument('banjo' as never).id).toBe('chromatic');
    });
});

describe('resolve_tuner_reading', () => {
    const chromatic = get_tuner_instrument('chromatic');
    const guitar = get_tuner_instrument('guitar');

    it('rejects quiet or unclear input', () => {
        expect(resolve_tuner_reading(440, 1, chromatic)).toBeDefined();
        expect(resolve_tuner_reading(440, TUNER_CLARITY_THRESHOLD - 0.01, chromatic)).toBeUndefined();
        expect(resolve_tuner_reading(0, 1, chromatic)).toBeUndefined();
        expect(resolve_tuner_reading(-10, 1, chromatic)).toBeUndefined();
        expect(resolve_tuner_reading(NaN, 1, chromatic)).toBeUndefined();
    });

    it('ignores sub-bass rumble and out-of-range frequencies', () => {
        expect(resolve_tuner_reading(11, 1, chromatic)).toBeUndefined();
        expect(resolve_tuner_reading(TUNER_MIN_FREQUENCY - 0.1, 1, chromatic)).toBeUndefined();
        expect(resolve_tuner_reading(TUNER_MIN_FREQUENCY, 1, chromatic)).toBeDefined();
        expect(resolve_tuner_reading(TUNER_MAX_FREQUENCY, 1, chromatic)).toBeDefined();
        expect(resolve_tuner_reading(TUNER_MAX_FREQUENCY + 0.1, 1, chromatic)).toBeUndefined();

        // Each stringed instrument also ignores notes far below its lowest string.
        expect(resolve_tuner_reading(60, 0.95, guitar)).toBeUndefined();
        expect(resolve_tuner_reading(50, 0.95, guitar)).toBeUndefined();
        expect(resolve_tuner_reading(30, 0.95, get_tuner_instrument('bass'))).toBeUndefined();
        expect(resolve_tuner_reading(35, 0.95, get_tuner_instrument('bass'))).toBeDefined();
        expect(resolve_tuner_reading(midi_to_frequency(40), 0.95, guitar)).toBeDefined();
    });

    it('finds the nearest chromatic note and cents offset', () => {
        const reading = resolve_tuner_reading(440, 0.95, chromatic);
        expect(reading).toMatchObject({
            note: 'A4',
            chromatic_note: 'A4',
            midi: 69,
            cents: 0,
            in_tune: true,
        });
        expect(reading?.frequency).toBe(440);
        expect(reading?.target_frequency).toBeCloseTo(440, 5);
        expect(reading?.string_index).toBeUndefined();

        const flat = resolve_tuner_reading(440 * 2 ** (-20 / 1200), 0.95, chromatic);
        expect(flat?.note).toBe('A4');
        expect(flat?.cents).toBeCloseTo(-20, 5);
        expect(flat?.in_tune).toBe(false);

        const sharp = resolve_tuner_reading(440 * 2 ** (80 / 1200), 0.95, chromatic);
        expect(sharp?.note).toBe('A#4');
        expect(sharp?.cents).toBeCloseTo(-20, 5);
        expect(sharp?.in_tune).toBe(false);
    });

    it('matches the nearest open string on stringed instruments', () => {
        const low_e = resolve_tuner_reading(midi_to_frequency(40), 0.9, guitar);
        expect(low_e).toMatchObject({ note: 'E2', string_index: 0, in_tune: true });
        expect(low_e?.cents).toBeCloseTo(0, 4);
        expect(low_e?.target_frequency).toBeCloseTo(82.4069, 3);

        const a_string = resolve_tuner_reading(midi_to_frequency(45), 0.9, guitar);
        expect(a_string).toMatchObject({ note: 'A2', string_index: 1 });

        const high_e = resolve_tuner_reading(midi_to_frequency(64), 0.9, guitar);
        expect(high_e).toMatchObject({ note: 'E4', string_index: 5 });

        const slightly_sharp_d = resolve_tuner_reading(midi_to_frequency(50) * 2 ** (15 / 1200), 0.9, guitar);
        expect(slightly_sharp_d).toMatchObject({ note: 'D3', string_index: 2, in_tune: false });
        expect(slightly_sharp_d?.cents).toBeCloseTo(15, 4);
        expect(slightly_sharp_d?.chromatic_note).toBe('D3');
    });

    it('shows notes that are not open strings chromatically', () => {
        // 440Hz A4 is nowhere near a guitar open string, so don't report E4 +500 cents.
        const a4 = resolve_tuner_reading(440, 0.95, guitar);
        expect(a4).toMatchObject({ note: 'A4', chromatic_note: 'A4', midi: 69, in_tune: true });
        expect(a4?.string_index).toBeUndefined();
        expect(a4?.cents).toBeCloseTo(0, 5);

        const flat_middle_c = resolve_tuner_reading(midi_to_frequency(60) * 2 ** (-30 / 1200), 0.95, guitar);
        expect(flat_middle_c).toMatchObject({ note: 'B3', chromatic_note: 'C4', string_index: 4, in_tune: false });
        expect(flat_middle_c?.cents).toBeCloseTo(70, 4);
    });

    it('matches strings up to the detune limit and then falls back to chromatic notes', () => {
        const within = resolve_tuner_reading(midi_to_frequency(40) * 2 ** (TUNER_STRING_MATCH_CENTS / 1200), 0.9, guitar);
        expect(within).toMatchObject({ note: 'E2', string_index: 0, in_tune: false });
        expect(within?.cents).toBeCloseTo(TUNER_STRING_MATCH_CENTS, 3);

        const beyond = resolve_tuner_reading(midi_to_frequency(40) * 2 ** ((TUNER_STRING_MATCH_CENTS + 10) / 1200), 0.9, guitar);
        expect(beyond).toMatchObject({ note: 'F#2', chromatic_note: 'F#2', in_tune: false });
        expect(beyond?.string_index).toBeUndefined();
        expect(beyond?.cents).toBeCloseTo(-40, 3);
    });

    it('uses the A4 reference for both targets and cents', () => {
        const a4_at_442 = resolve_tuner_reading(442, 0.95, chromatic, 442);
        expect(a4_at_442).toMatchObject({ note: 'A4', in_tune: true });
        expect(a4_at_442?.cents).toBeCloseTo(0, 5);

        const a4_at_440 = resolve_tuner_reading(440, 0.95, chromatic, 442);
        expect(a4_at_440).toMatchObject({ note: 'A4', in_tune: false });
        expect(a4_at_440?.cents).toBeCloseTo(12 * Math.log2(440 / 442) * 100, 5);

        const e2_at_442 = resolve_tuner_reading(midi_to_frequency(40, 442), 0.95, guitar, 442);
        expect(e2_at_442).toMatchObject({ note: 'E2', string_index: 0, in_tune: true });
        expect(e2_at_442?.target_frequency).toBeCloseTo(82.4069 * (442 / TUNER_A4_DEFAULT), 3);
    });
});

describe('smoothing and gauge helpers', () => {
    it('computes the median of odd, even and empty lists', () => {
        expect(median([])).toBe(0);
        expect(median([3, 1, 2])).toBe(2);
        expect(median([10, 2, 4, 8])).toBe(6);
    });

    it('averages recent detections and keeps the history bounded', () => {
        let history: number[] = [];
        for (const frequency of [440, 440.5, 439.5, 440.2, 440.1, 439.9]) {
            history = smooth_frequency(history, frequency);
        }
        expect(history).toHaveLength(TUNER_SMOOTHING_FRAMES);
        expect(median(history)).toBeCloseTo(440.1, 5);
    });

    it('resets the history when the detected note jumps', () => {
        const history = [110, 110.2, 109.8];
        expect(smooth_frequency(history, 110.1)).toHaveLength(4);
        expect(smooth_frequency(history, 220)).toEqual([220]);
        expect(smooth_frequency(history, 146.83)).toEqual([146.83]);
        // Small wobble stays in the same note and is smoothed.
        expect(smooth_frequency(history, 110 * 2 ** (20 / 1200))).toHaveLength(4);
    });

    it('maps cents to needle angles and clamps out-of-range values', () => {
        expect(cents_to_needle_angle(0)).toBe(0);
        expect(cents_to_needle_angle(25)).toBe(45);
        expect(cents_to_needle_angle(-25)).toBe(-45);
        expect(cents_to_needle_angle(TUNER_MAX_CENTS)).toBe(90);
        expect(cents_to_needle_angle(-TUNER_MAX_CENTS)).toBe(-90);
        expect(cents_to_needle_angle(500)).toBe(90);
        expect(cents_to_needle_angle(-500)).toBe(-90);
    });
});

describe('pitchy integration', () => {
    const detector_config = () => {
        const detector = PitchDetector.forFloat32Array(4096);
        detector.clarityThreshold = TUNER_CLARITY_THRESHOLD;
        detector.minVolumeDecibels = -50;
        return detector;
    };

    it('detects guitar low E and converts it to an in-tune E2 reading', () => {
        const detector = detector_config();
        const samples = sine_wave(82.41);
        const [frequency, clarity] = detector.findPitch(samples, 44100);
        expect(frequency).toBeCloseTo(82.41, 1);
        expect(clarity).toBeGreaterThan(TUNER_CLARITY_THRESHOLD);

        const reading = resolve_tuner_reading(frequency, clarity, get_tuner_instrument('guitar'));
        expect(reading).toMatchObject({ note: 'E2', string_index: 0, in_tune: true });
        expect(reading?.frequency).toBeCloseTo(midi_to_frequency(40), 2);
    });

    it('detects a standard chromatic A4', () => {
        const detector = detector_config();
        const [frequency, clarity] = detector.findPitch(sine_wave(440), 44100);
        const reading = resolve_tuner_reading(frequency, clarity, get_tuner_instrument('chromatic'));
        expect(reading?.note).toBe('A4');
        expect(reading?.in_tune).toBe(true);
        expect(Math.abs(reading?.cents ?? 100)).toBeLessThan(1);
    });

    it('detects bass low E with the larger buffer', () => {
        const detector = PitchDetector.forFloat32Array(8192);
        detector.clarityThreshold = TUNER_CLARITY_THRESHOLD;
        detector.minVolumeDecibels = -50;
        const [frequency, clarity] = detector.findPitch(sine_wave(41.2, 44100, 8192), 44100);
        expect(frequency).toBeCloseTo(41.2, 1);
        const reading = resolve_tuner_reading(frequency, clarity, get_tuner_instrument('bass'));
        expect(reading).toMatchObject({ note: 'E1', string_index: 0, in_tune: true });
    });
});
