import { PitchDetector } from 'pitchy';
import { useCallback, useEffect, useRef, useState } from 'react';
import { median, resolve_tuner_reading, smooth_frequency, TUNER_CLARITY_THRESHOLD, type TunerInstrument, type TunerReading } from './tuner';

type TunerStatus = 'idle' | 'requesting' | 'listening' | 'error';
export type TunerErrorCode = 'unsupported' | 'permission' | 'not_found' | 'busy' | 'unknown';
export type MicrophonePermissionState = 'granted' | 'prompt' | 'denied' | 'unknown';

interface TunerState {
    status: TunerStatus;
    error?: TunerErrorCode;
    reading?: TunerReading;
    clarity: number;
}

interface AudioResources {
    context: AudioContext;
    stream: MediaStream;
    source: MediaStreamAudioSourceNode;
    analyser: AnalyserNode;
    cleanup_gesture_resume: () => void;
}

const GESTURE_RESUME_EVENTS = ['pointerdown', 'touchstart', 'keydown'] as const;

interface DetectorResources {
    buffer_size: number;
    detector: PitchDetector<Float32Array<ArrayBuffer>>;
    input: Float32Array<ArrayBuffer>;
}

const TUNER_FRAME_INTERVAL_MS = 50;
const TUNER_PITCH_HOLD_MS = 450;
const TUNER_MIN_VOLUME_DB = -50;

type AudioContextConstructor = typeof AudioContext;

function get_audio_context_constructor(): AudioContextConstructor | undefined {
    if (typeof window === 'undefined') return undefined;
    const audio_window = window as typeof window & { webkitAudioContext?: AudioContextConstructor };
    return audio_window.AudioContext ?? audio_window.webkitAudioContext;
}

function has_audio_input(): boolean {
    return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && !!get_audio_context_constructor();
}

function is_overconstrained_error(error: unknown): boolean {
    return !!error && typeof error === 'object' && 'name' in error && (error as { name?: unknown }).name === 'OverconstrainedError';
}

function map_audio_error(error: unknown): TunerErrorCode {
    const name = error && typeof error === 'object' && 'name' in error ? String((error as { name?: unknown }).name) : '';
    switch (name) {
        case 'NotAllowedError':
        case 'PermissionDeniedError':
        case 'SecurityError':
            return 'permission';
        case 'NotFoundError':
        case 'DevicesNotFoundError':
            return 'not_found';
        case 'NotReadableError':
        case 'TrackStartError':
        case 'AbortError':
            return 'busy';
        default:
            return 'unknown';
    }
}

export function useMicrophonePermission(): MicrophonePermissionState {
    const [permission, setPermission] = useState<MicrophonePermissionState>('unknown');

    useEffect(() => {
        let cancelled = false;
        let status: PermissionStatus | undefined;
        const update = () => {
            if (!cancelled && status) setPermission(status.state as MicrophonePermissionState);
        };

        const permissions = typeof navigator !== 'undefined' ? navigator.permissions : undefined;
        if (!permissions?.query) return;

        permissions
            .query({ name: 'microphone' as PermissionName })
            .then((result) => {
                if (cancelled) return;
                status = result;
                update();
                result.addEventListener?.('change', update);
            })
            .catch(() => {
                if (!cancelled) setPermission('unknown');
            });

        return () => {
            cancelled = true;
            status?.removeEventListener?.('change', update);
        };
    }, []);

    return permission;
}

export function useTuner(instrument: TunerInstrument, a4: number) {
    const [state, setState] = useState<TunerState>({ status: 'idle', clarity: 0 });

    const audio_ref = useRef<AudioResources | null>(null);
    const detector_ref = useRef<DetectorResources | null>(null);
    const raf_ref = useRef<number | null>(null);
    const tick_ref = useRef<FrameRequestCallback>(() => undefined);
    const generation_ref = useRef(0);
    const starting_ref = useRef(false);
    const instrument_ref = useRef(instrument);
    const a4_ref = useRef(a4);
    const prev_instrument_id_ref = useRef(instrument.id);
    const frequency_history_ref = useRef<number[]>([]);
    const last_reading_ref = useRef<TunerReading | undefined>(undefined);
    const last_pitch_time_ref = useRef(0);
    const last_update_time_ref = useRef(0);

    // Always read the latest settings inside the animation frame without
    // restarting the microphone stream.
    useEffect(() => {
        instrument_ref.current = instrument;
        a4_ref.current = a4;

        if (prev_instrument_id_ref.current !== instrument.id) {
            prev_instrument_id_ref.current = instrument.id;
            frequency_history_ref.current = [];
            last_reading_ref.current = undefined;
            setState((prev) => (prev.status === 'listening' && prev.reading ? { ...prev, reading: undefined, clarity: 0 } : prev));
        }
    }, [instrument, a4]);

    const release = useCallback(() => {
        if (raf_ref.current !== null) {
            cancelAnimationFrame(raf_ref.current);
            raf_ref.current = null;
        }

        const audio = audio_ref.current;
        audio_ref.current = null;
        detector_ref.current = null;
        frequency_history_ref.current = [];
        last_reading_ref.current = undefined;
        last_pitch_time_ref.current = 0;
        last_update_time_ref.current = 0;

        if (audio) {
            audio.cleanup_gesture_resume();
            try {
                audio.source.disconnect();
            } catch {
                // Already disconnected
            }
            try {
                audio.analyser.disconnect();
            } catch {
                // Already disconnected
            }
            audio.stream.getTracks().forEach((track) => {
                try {
                    track.stop();
                } catch {
                    // Track already stopped
                }
            });
            if (typeof audio.context.close === 'function') {
                void audio.context.close().catch(() => undefined);
            }
        }
    }, []);

    const stop = useCallback(() => {
        generation_ref.current++;
        starting_ref.current = false;
        release();
        setState({ status: 'idle', clarity: 0 });
    }, [release]);

    useEffect(
        () => () => {
            generation_ref.current++;
            starting_ref.current = false;
            release();
        },
        [release],
    );

    const run_frame = useCallback((time: number) => {
        const audio = audio_ref.current;
        if (!audio) return;

        raf_ref.current = requestAnimationFrame(tick_ref.current);
        if (time - last_update_time_ref.current < TUNER_FRAME_INTERVAL_MS) return;
        last_update_time_ref.current = time;

        const instrument = instrument_ref.current;
        const { analyser, context } = audio;

        if (analyser.fftSize !== instrument.buffer_size) {
            analyser.fftSize = instrument.buffer_size;
            detector_ref.current = null;
            frequency_history_ref.current = [];
        }

        let detector_res = detector_ref.current;
        if (!detector_res || detector_res.buffer_size !== instrument.buffer_size) {
            const detector = PitchDetector.forFloat32Array(instrument.buffer_size);
            detector.clarityThreshold = TUNER_CLARITY_THRESHOLD;
            detector.minVolumeDecibels = TUNER_MIN_VOLUME_DB;
            detector_res = {
                buffer_size: instrument.buffer_size,
                detector,
                input: new Float32Array(instrument.buffer_size),
            };
            detector_ref.current = detector_res;
            last_reading_ref.current = undefined;
        }

        analyser.getFloatTimeDomainData(detector_res.input);
        const [frequency, clarity] = detector_res.detector.findPitch(detector_res.input, context.sampleRate);

        if (clarity >= TUNER_CLARITY_THRESHOLD && frequency > 0) {
            const history = smooth_frequency(frequency_history_ref.current, frequency);
            frequency_history_ref.current = history;
            const reading = resolve_tuner_reading(median(history), clarity, instrument, a4_ref.current);
            if (reading) {
                last_reading_ref.current = reading;
                last_pitch_time_ref.current = time;
                setState({ status: 'listening', clarity: reading.clarity, reading });
                return;
            }
        }

        // Keep showing the last reading briefly while the string decays,
        // otherwise the display flickers between plucks.
        const pitch_recent = last_pitch_time_ref.current > 0 && time - last_pitch_time_ref.current <= TUNER_PITCH_HOLD_MS;
        if (pitch_recent) {
            const held_reading = last_reading_ref.current;
            setState((prev) =>
                prev.status === 'listening' && (prev.clarity !== 0 || prev.reading !== held_reading)
                    ? { status: 'listening', clarity: 0, reading: held_reading }
                    : prev,
            );
        } else {
            frequency_history_ref.current = [];
            last_pitch_time_ref.current = 0;
            last_reading_ref.current = undefined;
            setState((prev) => (prev.status === 'listening' && (prev.reading || prev.clarity !== 0) ? { status: 'listening', clarity: 0 } : prev));
        }
    }, []);

    tick_ref.current = run_frame;

    const start = useCallback(async () => {
        if (audio_ref.current || starting_ref.current) return;

        if (!has_audio_input()) {
            setState({ status: 'error', error: 'unsupported', clarity: 0 });
            return;
        }

        const AudioContextCtor = get_audio_context_constructor();
        if (!AudioContextCtor) return;

        starting_ref.current = true;
        const generation = ++generation_ref.current;
        setState({ status: 'requesting', clarity: 0 });

        let stream: MediaStream | undefined;
        let context: AudioContext | undefined;

        try {
            // Create and resume the audio context synchronously in the user
            // gesture - Safari needs this before any network/microphone awaits.
            context = new AudioContextCtor();
            void context.resume().catch(() => undefined);

            try {
                stream = await navigator.mediaDevices.getUserMedia({
                    audio: {
                        echoCancellation: false,
                        noiseSuppression: false,
                        autoGainControl: false,
                        channelCount: 1,
                    },
                    video: false,
                });
            } catch (error) {
                if (is_overconstrained_error(error)) {
                    stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
                } else {
                    throw error;
                }
            }

            if (generation !== generation_ref.current) {
                stream.getTracks().forEach((track) => track.stop());
                void context.close().catch(() => undefined);
                return;
            }

            if (context.state === 'suspended') {
                await context.resume().catch(() => undefined);
            }
            if (generation !== generation_ref.current) {
                stream.getTracks().forEach((track) => track.stop());
                void context.close().catch(() => undefined);
                return;
            }

            const source = context.createMediaStreamSource(stream);
            const analyser = context.createAnalyser();
            analyser.fftSize = instrument_ref.current.buffer_size;
            analyser.smoothingTimeConstant = 0;
            source.connect(analyser);

            // Browsers may keep the context suspended when the tuner starts
            // automatically without a user gesture; resume it on first input.
            const resume_on_gesture = () => {
                if (context && context.state === 'suspended') void context.resume().catch(() => undefined);
            };
            GESTURE_RESUME_EVENTS.forEach((event_name) => {
                document.addEventListener(event_name, resume_on_gesture, { passive: true });
            });
            const cleanup_gesture_resume = () => {
                GESTURE_RESUME_EVENTS.forEach((event_name) => {
                    document.removeEventListener(event_name, resume_on_gesture);
                });
            };

            frequency_history_ref.current = [];
            last_reading_ref.current = undefined;
            last_pitch_time_ref.current = 0;
            last_update_time_ref.current = 0;

            starting_ref.current = false;
            audio_ref.current = { context, stream, source, analyser, cleanup_gesture_resume };
            setState({ status: 'listening', clarity: 0 });
            raf_ref.current = requestAnimationFrame(tick_ref.current);
        } catch (error) {
            starting_ref.current = false;
            stream?.getTracks().forEach((track) => {
                try {
                    track.stop();
                } catch {
                    // Track already stopped
                }
            });
            if (context && context.state !== 'closed') {
                void context.close().catch(() => undefined);
            }
            if (generation !== generation_ref.current) return;
            setState({ status: 'error', error: map_audio_error(error), clarity: 0 });
        }
    }, []);

    return { ...state, start, stop };
}
