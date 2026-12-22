import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PageTuner } from '../../src/page/tuner';
import { midi_to_frequency } from '../../src/tuner';
import { useTunerStore } from '../../src/tuner-store';
import { renderWithRouter } from '../helpers/render';

const original_audio_context = Object.getOwnPropertyDescriptor(window, 'AudioContext');
const original_webkit_audio_context = Object.getOwnPropertyDescriptor(window, 'webkitAudioContext');
const original_media_devices = Object.getOwnPropertyDescriptor(navigator, 'mediaDevices');
const original_permissions = Object.getOwnPropertyDescriptor(navigator, 'permissions');
const original_document_hidden = Object.getOwnPropertyDescriptor(document, 'hidden');

// Frequency of the synthetic microphone signal; 0 produces silence.
let analyser_frequency = 0;

class FakeAnalyser {
    fftSize = 2048;
    smoothingTimeConstant = 0;

    getFloatTimeDomainData(buffer: Float32Array) {
        for (let i = 0; i < buffer.length; i++) {
            if (!analyser_frequency) {
                buffer[i] = 0;
                continue;
            }
            const phase = (2 * Math.PI * analyser_frequency * i) / 44100;
            buffer[i] = 0.5 * (Math.sin(phase) + 0.25 * Math.sin(2 * phase));
        }
    }
}

class FakeAudioContext {
    static instances: FakeAudioContext[] = [];
    static resume_blocks = false;
    sampleRate = 44100;
    state: AudioContextState = 'running';
    analyser = new FakeAnalyser();
    source = { connect: vi.fn(), disconnect: vi.fn() };
    resume = vi.fn(() => {
        if (!FakeAudioContext.resume_blocks) this.state = 'running';
        return Promise.resolve();
    });
    close = vi.fn(() => Promise.resolve());

    constructor() {
        FakeAudioContext.instances.push(this);
        if (FakeAudioContext.resume_blocks) this.state = 'suspended';
    }

    createMediaStreamSource() {
        return this.source;
    }

    createAnalyser() {
        return this.analyser;
    }
}

let raf_callbacks: Map<number, FrameRequestCallback>;
let next_raf_id = 0;

function install_raf() {
    raf_callbacks = new Map();
    next_raf_id = 0;
    vi.stubGlobal(
        'requestAnimationFrame',
        vi.fn((callback: FrameRequestCallback) => {
            next_raf_id++;
            raf_callbacks.set(next_raf_id, callback);
            return next_raf_id;
        }),
    );
    vi.stubGlobal(
        'cancelAnimationFrame',
        vi.fn((id: number) => {
            raf_callbacks.delete(id);
        }),
    );
}

function run_frame(time: number) {
    const callbacks = [...raf_callbacks.values()];
    raf_callbacks.clear();
    callbacks.forEach((callback) => callback(time));
}

function install_audio_context() {
    FakeAudioContext.instances = [];
    Object.defineProperty(window, 'AudioContext', { configurable: true, value: FakeAudioContext });
}

function install_media_devices(getUserMedia: (..._args: unknown[]) => Promise<MediaStream>) {
    Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: { getUserMedia: vi.fn(getUserMedia) },
    });
}

function install_permissions(state: PermissionState) {
    const status = {
        state,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
    };
    Object.defineProperty(navigator, 'permissions', {
        configurable: true,
        value: { query: vi.fn(() => Promise.resolve(status)) },
    });
    return status;
}

function create_stream() {
    const track = { stop: vi.fn() };
    const stream = { getTracks: vi.fn(() => [track]) } as unknown as MediaStream;
    return { stream, track };
}

function note_text() {
    return document.querySelector('.tuner-note')?.textContent;
}

function set_document_hidden(hidden: boolean) {
    Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
    fireEvent(document, new Event('visibilitychange'));
}

function restore_property(target: object, property: string, descriptor: PropertyDescriptor | undefined) {
    if (descriptor) Object.defineProperty(target, property, descriptor);
    else delete (target as Record<string, unknown>)[property];
}

beforeEach(() => {
    useTunerStore.setState({ instrument: 'guitar', a4: 440 });
    localStorage.clear();
    analyser_frequency = 0;
    FakeAudioContext.instances = [];
    FakeAudioContext.resume_blocks = false;
    Object.defineProperty(window, 'AudioContext', { configurable: true, value: undefined });
    Object.defineProperty(window, 'webkitAudioContext', { configurable: true, value: undefined });
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: undefined });
    Object.defineProperty(navigator, 'permissions', { configurable: true, value: undefined });
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    restore_property(window, 'AudioContext', original_audio_context);
    restore_property(window, 'webkitAudioContext', original_webkit_audio_context);
    restore_property(navigator, 'mediaDevices', original_media_devices);
    restore_property(navigator, 'permissions', original_permissions);
    restore_property(document, 'hidden', original_document_hidden);
    localStorage.clear();
});

describe('PageTuner', () => {
    it('renders the tuner page and auto-starts without a start button when unsupported', async () => {
        renderWithRouter(<PageTuner />);

        expect(screen.getByText('Tuner')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Guitar' })).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual(['E2', 'A2', 'D3', 'G3', 'B3', 'E4']);
        expect(screen.getByText('A4 = 440 Hz')).toBeInTheDocument();
        expect(note_text()).toBe('—');

        expect(await screen.findByText('The tuner needs a browser with microphone and audio support.')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Start tuner' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Pause tuner' })).not.toBeInTheDocument();
        expect(screen.queryByText('Play a single note')).not.toBeInTheDocument();
    });

    it('shows a permission message when permission has not been granted', async () => {
        install_audio_context();
        install_raf();
        install_permissions('prompt');
        set_document_hidden(true);

        renderWithRouter(<PageTuner />);

        expect(await screen.findByText('Waiting for microphone permission...')).toBeInTheDocument();
        expect(document.querySelector('.tuner-permission')).toHaveTextContent('Waiting for microphone permission...');
        expect(screen.queryByRole('button', { name: 'Pause tuner' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Resume tuner' })).not.toBeInTheDocument();
    });

    it('shows the denied message when permission is denied without starting a request', async () => {
        install_audio_context();
        install_raf();
        install_permissions('denied');
        set_document_hidden(true);

        renderWithRouter(<PageTuner />);

        expect(
            await screen.findByText('Microphone access was denied. Allow microphone access in your browser or device settings and try again.'),
        ).toBeInTheDocument();
        expect(document.querySelector('.tuner-permission')).toHaveTextContent(
            'Microphone access was denied. Allow microphone access in your browser or device settings and try again.',
        );
        expect(screen.queryByRole('button', { name: 'Pause tuner' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Resume tuner' })).not.toBeInTheDocument();
    });

    it('does not show a permission message when permission is granted', async () => {
        install_audio_context();
        install_raf();
        install_permissions('granted');
        set_document_hidden(true);

        renderWithRouter(<PageTuner />);

        await waitFor(() => expect(navigator.permissions.query).toHaveBeenCalledWith({ name: 'microphone' }));
        expect(screen.queryByText('Waiting for microphone permission...')).not.toBeInTheDocument();
        expect(document.querySelector('.tuner-permission')).toBeNull();
    });

    it('stores the selected instrument and reference pitch in the zustand store and persists them', async () => {
        const { unmount } = renderWithRouter(<PageTuner />);

        fireEvent.click(screen.getByRole('button', { name: 'Bass' }));
        expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual(['E1', 'A1', 'D2', 'G2']);
        expect(useTunerStore.getState().instrument).toBe('bass');
        expect(JSON.parse(localStorage.getItem('tuner-storage')!).state).toMatchObject({ instrument: 'bass', a4: 440 });

        fireEvent.click(screen.getByRole('button', { name: 'Chromatic' }));
        expect(screen.queryByRole('list')).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Chromatic' })).toHaveAttribute('aria-pressed', 'true');
        expect(useTunerStore.getState().instrument).toBe('chromatic');

        // Simulate a reload by restoring the stored state and rehydrating the store.
        const persisted = localStorage.getItem('tuner-storage')!;
        useTunerStore.setState({ instrument: 'guitar', a4: 440 });
        localStorage.setItem('tuner-storage', persisted);
        await useTunerStore.persist.rehydrate();

        unmount();
        renderWithRouter(<PageTuner />);
        expect(screen.getByRole('button', { name: 'Chromatic' })).toHaveAttribute('aria-pressed', 'true');
        expect(screen.queryByRole('list')).not.toBeInTheDocument();
    });

    it('rehydrates a persisted instrument and reference pitch and falls back on invalid data', async () => {
        localStorage.setItem('tuner-storage', JSON.stringify({ state: { instrument: 'violin', a4: 442 }, version: 0 }));
        await useTunerStore.persist.rehydrate();

        renderWithRouter(<PageTuner />);
        expect(screen.getByRole('button', { name: 'Violin' })).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual(['G3', 'D4', 'A4', 'E5']);
        expect(screen.getByText('A4 = 442 Hz')).toBeInTheDocument();

        cleanup();
        localStorage.setItem('tuner-storage', JSON.stringify({ state: { instrument: 'banjo', a4: 9999 }, version: 0 }));
        await useTunerStore.persist.rehydrate();
        renderWithRouter(<PageTuner />);
        expect(screen.getByRole('button', { name: 'Guitar' })).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByText('A4 = 466 Hz')).toBeInTheDocument();
    });

    it('changes and clamps the A4 reference pitch through the zustand store', () => {
        renderWithRouter(<PageTuner />);

        fireEvent.click(screen.getByRole('button', { name: 'Increase reference pitch' }));
        expect(screen.getByText('A4 = 441 Hz')).toBeInTheDocument();
        expect(useTunerStore.getState().a4).toBe(441);

        fireEvent.click(screen.getByRole('button', { name: 'Decrease reference pitch' }));
        fireEvent.click(screen.getByRole('button', { name: 'Decrease reference pitch' }));
        expect(screen.getByText('A4 = 439 Hz')).toBeInTheDocument();
        expect(useTunerStore.getState().a4).toBe(439);
        expect(JSON.parse(localStorage.getItem('tuner-storage')!).state.a4).toBe(439);

        cleanup();
        useTunerStore.setState({ a4: 466 });
        renderWithRouter(<PageTuner />);
        expect(screen.getByText('A4 = 466 Hz')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Increase reference pitch' })).toBeDisabled();
        fireEvent.click(screen.getByRole('button', { name: 'Decrease reference pitch' }));
        expect(screen.getByText('A4 = 465 Hz')).toBeInTheDocument();
    });

    it.each([
        ['NotAllowedError', 'Microphone access was denied. Allow microphone access in your browser or device settings and try again.'],
        ['NotFoundError', 'No microphone was found on this device.'],
        ['NotReadableError', 'The microphone is already in use by another app.'],
        ['SomeOtherError', 'Could not start the microphone. Please try again.'],
    ])('auto-starts and reports a %s microphone error', async (error_name, message) => {
        install_audio_context();
        install_media_devices(() => Promise.reject(Object.assign(new Error('microphone failed'), { name: error_name })));

        renderWithRouter(<PageTuner />);

        expect(await screen.findByText(message)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Start tuner' })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Pause tuner' })).not.toBeInTheDocument();
    });

    it('starts from the permission error button, pauses and resumes the tuner', async () => {
        install_audio_context();
        install_raf();
        const { stream, track } = create_stream();
        const getUserMedia = vi
            .fn()
            .mockRejectedValueOnce(Object.assign(new Error('denied'), { name: 'NotAllowedError' }))
            .mockResolvedValue(stream);
        install_media_devices(getUserMedia);

        renderWithRouter(<PageTuner />);

        expect(
            await screen.findByText('Microphone access was denied. Allow microphone access in your browser or device settings and try again.'),
        ).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Start tuner' }));
        expect(await screen.findByRole('button', { name: 'Pause tuner' })).toBeInTheDocument();
        expect(getUserMedia).toHaveBeenCalledTimes(2);
        expect(screen.getByText('Play a single note')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Pause tuner' }));
        const first_context = FakeAudioContext.instances[1];
        expect(track.stop).toHaveBeenCalledTimes(1);
        expect(first_context.close).toHaveBeenCalledTimes(1);
        expect(screen.getByRole('button', { name: 'Resume tuner' })).toBeInTheDocument();
        expect(screen.queryByText('Play a single note')).not.toBeInTheDocument();
        expect(note_text()).toBe('—');

        fireEvent.click(screen.getByRole('button', { name: 'Resume tuner' }));
        expect(await screen.findByRole('button', { name: 'Pause tuner' })).toBeInTheDocument();
        expect(FakeAudioContext.instances).toHaveLength(3);
    });

    it('falls back to plain audio constraints on OverconstrainedError and releases on unmount', async () => {
        install_audio_context();
        install_raf();
        const { stream, track } = create_stream();
        const getUserMedia = vi
            .fn()
            .mockRejectedValueOnce(Object.assign(new Error('bad constraints'), { name: 'OverconstrainedError' }))
            .mockResolvedValue(stream);
        install_media_devices(getUserMedia);

        const { unmount } = renderWithRouter(<PageTuner />);

        expect(await screen.findByRole('button', { name: 'Pause tuner' })).toBeInTheDocument();
        expect(getUserMedia).toHaveBeenCalledTimes(2);
        expect(getUserMedia.mock.calls[0][0]).toEqual({
            audio: {
                echoCancellation: false,
                noiseSuppression: false,
                autoGainControl: false,
                channelCount: 1,
            },
            video: false,
        });
        expect(getUserMedia.mock.calls[1][0]).toEqual({ audio: true, video: false });

        const context = FakeAudioContext.instances[0];
        expect(context.analyser.fftSize).toBe(4096);
        expect(context.source.connect).toHaveBeenCalledWith(context.analyser);

        unmount();
        expect(track.stop).toHaveBeenCalledTimes(1);
        expect(context.close).toHaveBeenCalledTimes(1);
        expect(context.source.disconnect).toHaveBeenCalledTimes(1);
    });

    it('shows detected note, cents and tune direction, holding briefly through silence and ignoring low frequencies', async () => {
        install_audio_context();
        install_raf();
        const { stream } = create_stream();
        install_media_devices(() => Promise.resolve(stream));

        renderWithRouter(<PageTuner />);
        expect(await screen.findByRole('button', { name: 'Pause tuner' })).toBeInTheDocument();
        expect(screen.getByText('Play a single note')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Start tuner' })).not.toBeInTheDocument();

        analyser_frequency = midi_to_frequency(40);
        act(() => run_frame(100));
        act(() => run_frame(200));

        expect(note_text()).toBe('E2');
        expect(screen.getByText(/82\.4 Hz/)).toBeInTheDocument();
        expect(screen.getByText('In tune')).toBeInTheDocument();
        expect(document.querySelector('.tuner-string.active')?.textContent).toBe('E2');
        expect(document.querySelector('.tuner-string.active')?.classList.contains('in-tune')).toBe(true);
        expect(document.querySelector('.tuner-gauge-needle.in-tune')).not.toBeNull();

        // 440Hz is not a guitar open string: show A4 in tune without picking a string.
        analyser_frequency = 440;
        act(() => run_frame(300));
        act(() => run_frame(400));
        expect(note_text()).toBe('A4');
        expect(screen.getByText('In tune')).toBeInTheDocument();
        expect(document.querySelector('.tuner-string.active')).toBeNull();

        analyser_frequency = midi_to_frequency(40) * 2 ** (20 / 1200);
        for (let i = 1; i <= 8; i++) {
            act(() => run_frame(400 + i * 100));
        }
        expect(screen.getByText('Tune down')).toBeInTheDocument();
        expect(screen.getByText('+20 cents')).toBeInTheDocument();
        expect(document.querySelector('.tuner-string.active')?.classList.contains('in-tune')).toBe(false);

        analyser_frequency = midi_to_frequency(40) * 2 ** (-25 / 1200);
        for (let i = 1; i <= 8; i++) {
            act(() => run_frame(1200 + i * 100));
        }
        expect(screen.getByText('Tune up')).toBeInTheDocument();
        expect(screen.getByText('-25 cents')).toBeInTheDocument();

        // Silence within the hold window keeps the last note, then clears it.
        analyser_frequency = 0;
        act(() => run_frame(2150));
        expect(note_text()).toBe('E2');
        act(() => run_frame(2800));
        expect(note_text()).toBe('—');
        expect(screen.getByText('Play a single note')).toBeInTheDocument();
        expect(screen.queryByText('Tune up')).not.toBeInTheDocument();

        // 11Hz and other low rumble/hum are ignored rather than detected as notes.
        analyser_frequency = 11;
        act(() => run_frame(2900));
        expect(note_text()).toBe('—');
        analyser_frequency = 50;
        act(() => run_frame(3000));
        expect(note_text()).toBe('—');
    });

    it('updates live readings when the instrument or reference pitch changes', async () => {
        install_audio_context();
        install_raf();
        const { stream } = create_stream();
        install_media_devices(() => Promise.resolve(stream));

        renderWithRouter(<PageTuner />);
        await screen.findByRole('button', { name: 'Pause tuner' });

        analyser_frequency = midi_to_frequency(40);
        act(() => run_frame(100));
        expect(note_text()).toBe('E2');

        fireEvent.click(screen.getByRole('button', { name: 'Bass' }));
        expect(note_text()).toBe('—');
        expect(screen.getByText('Play a single note')).toBeInTheDocument();

        analyser_frequency = midi_to_frequency(28);
        act(() => run_frame(200));
        expect(FakeAudioContext.instances[0].analyser.fftSize).toBe(8192);
        expect(note_text()).toBe('E1');
        expect(screen.getByText('In tune')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Chromatic' }));
        analyser_frequency = 440;
        act(() => run_frame(300));
        expect(note_text()).toBe('A4');
        expect(screen.getByText('In tune')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Increase reference pitch' }));
        fireEvent.click(screen.getByRole('button', { name: 'Increase reference pitch' }));
        act(() => run_frame(400));
        expect(screen.getByText('Tune up')).toBeInTheDocument();
        expect(screen.getByText('-8 cents')).toBeInTheDocument();
        expect(useTunerStore.getState().a4).toBe(442);
    });

    it('resumes a suspended audio context on the first user gesture', async () => {
        install_audio_context();
        FakeAudioContext.resume_blocks = true;
        install_raf();
        const { stream } = create_stream();
        install_media_devices(() => Promise.resolve(stream));

        renderWithRouter(<PageTuner />);
        expect(await screen.findByRole('button', { name: 'Pause tuner' })).toBeInTheDocument();

        const context = FakeAudioContext.instances[0];
        expect(context.state).toBe('suspended');
        const resume_calls = context.resume.mock.calls.length;

        FakeAudioContext.resume_blocks = false;
        fireEvent.pointerDown(document.body);
        expect(context.resume.mock.calls.length).toBeGreaterThan(resume_calls);
        expect(context.state).toBe('running');
    });

    it('stops the microphone when the tab is hidden and resumes when shown again', async () => {
        install_audio_context();
        install_raf();
        const { stream, track } = create_stream();
        install_media_devices(() => Promise.resolve(stream));

        renderWithRouter(<PageTuner />);
        expect(await screen.findByRole('button', { name: 'Pause tuner' })).toBeInTheDocument();
        const first_context = FakeAudioContext.instances[0];

        set_document_hidden(true);
        expect(track.stop).toHaveBeenCalledTimes(1);
        expect(first_context.close).toHaveBeenCalledTimes(1);
        expect(screen.getByRole('button', { name: 'Resume tuner' })).toBeInTheDocument();

        set_document_hidden(false);
        expect(await screen.findByRole('button', { name: 'Pause tuner' })).toBeInTheDocument();
        expect(FakeAudioContext.instances).toHaveLength(2);
    });

    it('keeps a manual pause when the tab is hidden and shown again', async () => {
        install_audio_context();
        install_raf();
        const { stream } = create_stream();
        const getUserMedia = vi.fn(() => Promise.resolve(stream));
        install_media_devices(getUserMedia);

        renderWithRouter(<PageTuner />);
        fireEvent.click(await screen.findByRole('button', { name: 'Pause tuner' }));
        expect(screen.getByRole('button', { name: 'Resume tuner' })).toBeInTheDocument();
        expect(FakeAudioContext.instances).toHaveLength(1);

        set_document_hidden(true);
        set_document_hidden(false);
        expect(screen.getByRole('button', { name: 'Resume tuner' })).toBeInTheDocument();
        expect(FakeAudioContext.instances).toHaveLength(1);
        expect(getUserMedia).toHaveBeenCalledTimes(1);
    });

    it('cancels a pending microphone request when unmounted before permission resolves', async () => {
        install_audio_context();
        install_raf();
        const { stream, track } = create_stream();
        let resolve_media!: (stream: MediaStream) => void;
        install_media_devices(
            () =>
                new Promise<MediaStream>((resolve) => {
                    resolve_media = resolve;
                }),
        );

        const { unmount } = renderWithRouter(<PageTuner />);
        expect(await screen.findByText('Waiting for microphone permission...')).toBeInTheDocument();
        expect(document.querySelector('.tuner-permission')).toHaveTextContent('Waiting for microphone permission...');
        expect(screen.queryByRole('button', { name: 'Pause tuner' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Resume tuner' })).not.toBeInTheDocument();

        unmount();
        await act(async () => {
            resolve_media(stream);
            await Promise.resolve();
        });

        await waitFor(() => expect(track.stop).toHaveBeenCalledTimes(1));
        expect(FakeAudioContext.instances[0].close).toHaveBeenCalledTimes(1);
    });

    it('stops microphone tracks when the page unmounts', async () => {
        install_audio_context();
        install_raf();
        const { stream, track } = create_stream();
        install_media_devices(() => Promise.resolve(stream));

        const { unmount } = renderWithRouter(<PageTuner />);
        expect(await screen.findByRole('button', { name: 'Pause tuner' })).toBeInTheDocument();

        const context = FakeAudioContext.instances[0];
        unmount();
        expect(track.stop).toHaveBeenCalledTimes(1);
        expect(context.close).toHaveBeenCalledTimes(1);
    });
});
