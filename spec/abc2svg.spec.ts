import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let buildType = 'chrome';
let timeoutMode: 'pass' | 'reject' = 'pass';
let workerMode: 'ok' | 'throw' = 'ok';
const wrap = vi.fn();
const remote = {
    ping: vi.fn(async () => 1),
    abc_render: vi.fn(async () => ({ svg: '<svg/>', audio: [] })),
};

describe('abc2svg playback wrapper', () => {
    let mod: typeof import('../src/abc2svg');

    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        buildType = 'chrome';
        timeoutMode = 'pass';
        workerMode = 'ok';
        remote.ping.mockReset().mockResolvedValue(1);
        remote.abc_render.mockReset().mockResolvedValue({ svg: '<svg/>', audio: [] });
        wrap.mockReset().mockReturnValue(remote);

        Object.defineProperty(navigator, 'userAgent', { configurable: true, value: 'Mozilla/5.0 Chrome' });
        vi.stubGlobal('Worker', class {});
        vi.stubGlobal(
            'Audio5',
            vi.fn(() => ({ get_outputs: () => false })),
        );
        vi.doMock('../src/globals', () => ({ BUILD_TYPE: buildType }));
        vi.doMock('../src/util', () => ({
            timeout: vi.fn((promise: Promise<unknown>) => (timeoutMode === 'reject' ? Promise.reject(new Error('timeout')) : promise)),
        }));
        vi.doMock('comlink', () => ({ wrap }));
        vi.doMock('../src/abc2svg.worker?worker', () => ({
            default: class MockWorker {
                constructor() {
                    if (workerMode === 'throw') throw new Error('worker unavailable');
                }
            },
        }));
        mod = await import('../src/abc2svg');
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.useRealTimers();
    });

    function mockAudio5() {
        let options: any;
        const play = vi.fn();
        const stop = vi.fn();
        const get_outputs = vi.fn(() => []);
        const Audio5 = vi.fn((opts: any) => {
            if (!opts || !Object.keys(opts).length) return { get_outputs };
            options = opts;
            return { play, stop };
        });
        vi.stubGlobal('Audio5', Audio5);
        return { Audio5, get_outputs, play, stop, options: () => options };
    }

    it('exposes worker availability and sets up Safari fake audio playback', async () => {
        expect(mod.can_do_worker()).toBe(true);
        mod.setup_abc2svg();

        vi.resetModules();
        buildType = 'www';
        Object.defineProperty(navigator, 'userAgent', { configurable: true, value: 'Safari Version 17' });
        vi.doMock('../src/globals', () => ({ BUILD_TYPE: buildType }));
        vi.doMock('../src/util', () => ({ timeout: vi.fn((p: Promise<unknown>) => p) }));
        vi.doMock('comlink', () => ({ wrap }));
        vi.doMock('../src/abc2svg.worker?worker', () => ({
            default: class MockWorker {},
        }));
        const playSpy = vi.fn().mockResolvedValue(undefined);
        vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(playSpy);
        vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});

        const safariMod = await import('../src/abc2svg');
        safariMod.setup_abc2svg();
        expect(document.querySelectorAll('audio').length).toBe(1);
        expect(document.querySelector('audio')!.getAttribute('src')).toBe('silence.mp3');

        const audio = mockAudio5();
        const abc = new safariMod.ABC(vi.fn(), vi.fn());
        abc.toggle_playing(true);
        expect(audio.play).toHaveBeenCalled();
    });

    it('handles playback, seeking, notes and audio loading', async () => {
        const audio = mockAudio5();
        const setNote = vi.fn();
        const loading = vi.fn();
        const abc = new mod.ABC(setNote, loading);

        expect(audio.Audio5).toHaveBeenCalledTimes(2);
        const options = audio.options();
        options.errmsg('audio issue');

        const fetchMock = vi.fn().mockResolvedValue({ arrayBuffer: () => Promise.resolve(new ArrayBuffer(4)) });
        Object.defineProperty(window, 'fetch', { configurable: true, value: fetchMock });
        const done = vi.fn();
        const fail = vi.fn();
        options.instr_load('piano', done, fail);
        expect(loading).toHaveBeenCalledWith(true);
        for (let i = 0; i < 10; i++) await Promise.resolve();
        expect(done).toHaveBeenCalledWith(expect.any(Uint8Array));
        expect(loading).toHaveBeenLastCalledWith(false);

        let xhrStatus = 200;
        class FakeXHR {
            status = xhrStatus;
            response = new ArrayBuffer(2);
            responseType = '';
            open = vi.fn();
            onload: null | (() => void) = null;
            send = vi.fn(() => {
                queueMicrotask(() => this.onload?.());
            });
        }
        Object.defineProperty(window, 'XMLHttpRequest', { configurable: true, value: FakeXHR });
        const originalFetch = window.fetch;
        Object.defineProperty(window, 'fetch', { configurable: true, value: undefined });
        const done2 = vi.fn();
        options.instr_load('organ', done2, vi.fn());
        for (let i = 0; i < 10; i++) await Promise.resolve();
        expect(done2).toHaveBeenCalled();

        xhrStatus = 500;
        const fail2 = vi.fn();
        options.instr_load('strings', vi.fn(), fail2);
        for (let i = 0; i < 10; i++) await Promise.resolve();
        expect(fail2).toHaveBeenCalled();
        Object.defineProperty(window, 'fetch', { configurable: true, value: originalFetch });

        options.onnote(1, true);
        expect(setNote).not.toHaveBeenCalled();
        abc.set_audio([[4, 1] as any, [5, 5] as any, [6, 6] as any]);
        abc.toggle_playing(true);
        expect(audio.play).toHaveBeenCalled();

        options.onnote(6, true);
        expect(setNote).toHaveBeenCalledWith('6', true);
        abc.toggle_playing(true);
        expect(audio.play).toHaveBeenLastCalledWith(1, 100000, expect.any(Array));
        options.onnote(6, false);
        expect(setNote).toHaveBeenCalledWith('6', false);
        abc.toggle_playing(false);
        expect(audio.stop).toHaveBeenCalled();

        abc.reset_play_position();
        abc.set_audio();
        abc.toggle_playing(true);
    });

    it('applies playback speed changes while paused and during playback', () => {
        const audio = mockAudio5();
        const abc = new mod.ABC(vi.fn(), vi.fn());
        const options = audio.options();
        expect(options.speed).toBe(1);

        abc.set_audio([
            [4, 1],
            [5, 2],
        ] as any);
        abc.set_speed(1.5);
        expect(options.speed).toBe(1.5);
        expect(options.new_speed).toBeFalsy();

        abc.toggle_playing(true);
        abc.set_speed(0.75);
        expect(options.speed).toBe(1.5);
        expect(options.new_speed).toBe(0.75);

        abc.toggle_playing(false);
        expect(options.speed).toBe(0.75);
        expect(options.new_speed).toBeFalsy();

        abc.set_speed(Number.NaN);
        expect(options.speed).toBe(1);
    });

    it('delays visual note highlighting by the audio output latency', () => {
        vi.useFakeTimers();
        const audio = mockAudio5();
        const setNote = vi.fn();
        const abc = new mod.ABC(setNote, vi.fn());
        const notes = [
            [1, 0, 0, 60, 0.5, 1, 0],
            [2, 1, 0, 62, 0.5, 1, 0],
        ] as any;
        abc.set_audio(notes);
        abc.toggle_playing(true);

        const options = audio.options();
        options.ac = { baseLatency: 0.05, outputLatency: 0.1 };
        options.onnote(2, true);
        expect(setNote).not.toHaveBeenCalled();

        vi.advanceTimersByTime(149);
        expect(setNote).not.toHaveBeenCalled();
        vi.advanceTimersByTime(1);
        expect(setNote).toHaveBeenCalledWith('2', true);

        options.onnote(2, false);
        vi.advanceTimersByTime(149);
        expect(setNote).toHaveBeenCalledTimes(1);
        vi.advanceTimersByTime(1);
        expect(setNote).toHaveBeenLastCalledWith('2', false);
    });

    it('updates the highlighted note immediately when seeking while paused', () => {
        const audio = mockAudio5();
        const setNote = vi.fn();
        const abc = new mod.ABC(setNote, vi.fn());
        const notes = [
            [10, 0],
            [11, 0.5],
            [12, 1],
            [13, 1.5],
            [20, 2],
        ] as any;
        abc.set_audio(notes, [12, 20]);
        abc.toggle_playing(true);
        audio.options().onnote(20, true);
        abc.toggle_playing(false);
        setNote.mockClear();

        abc.skip_to_previous_bar();
        expect(setNote).toHaveBeenCalledWith('12', true);

        setNote.mockClear();
        abc.reset_play_position();
        expect(setNote).toHaveBeenCalledWith('10', true);
    });

    it('skips to the previous bar across multiple voices with interleaved barlines', () => {
        const audio = mockAudio5();
        const abc = new mod.ABC(vi.fn(), vi.fn());
        const notes = [
            [167, 0, 0, 60, 0.5, 1, 0],
            [941, 0, 0, 60, 0.5, 1, 1],
            [171, 0.5, 0, 60, 1, 1, 0],
            [945, 0.5, 0, 60, 1, 1, 1],
            [180, 2.5, 0, 60, 1, 1, 0],
            [954, 2.5, 0, 60, 1, 1, 1],
            [188, 4.5, 0, 60, 1, 1, 0],
            [962, 4.5, 0, 60, 1, 1, 1],
        ] as any;
        // abc2svg emits each voice's barline together, not in chronological order.
        const bar_starts = [169, 943, 178, 952, 186, 960];

        abc.set_audio(notes, bar_starts);
        abc.toggle_playing(true);
        audio.options().onnote(188, true);
        expect(audio.play).toHaveBeenLastCalledWith(0, 100000, notes);

        audio.play.mockClear();
        abc.skip_to_previous_bar();
        expect(audio.play).toHaveBeenLastCalledWith(4, 100000, notes);

        audio.play.mockClear();
        abc.skip_to_previous_bar();
        expect(audio.play).toHaveBeenLastCalledWith(2, 100000, notes);

        audio.play.mockClear();
        abc.skip_to_previous_bar();
        expect(audio.play).toHaveBeenLastCalledWith(0, 100000, notes);
    });

    it('skips MIDI control events when highlighting a seek position', () => {
        const audio = mockAudio5();
        const setNote = vi.fn();
        const abc = new mod.ABC(setNote, vi.fn());
        const notes = [
            [5, 0, -1, 7, 100, 1, 0],
            [10, 0, 0, 60, 0.5, 1, 0],
        ] as any;
        abc.set_audio(notes, []);
        abc.reset_play_position();
        expect(setNote).toHaveBeenCalledWith('10', true);
        expect(audio.play).not.toHaveBeenCalled();
    });

    it('skips back to the previous bar start', () => {
        const audio = mockAudio5();
        const abc = new mod.ABC();
        const notes = [
            [10, 0],
            [11, 0.5],
            [12, 1],
            [13, 1.5],
            [20, 2],
            [21, 2.5],
        ] as any;
        abc.set_audio(notes, [15]);
        abc.toggle_playing(true);
        expect(audio.play).toHaveBeenLastCalledWith(0, 100000, notes);

        const options = audio.options();
        options.onnote(20, true);
        abc.skip_to_previous_bar();
        expect(audio.stop).toHaveBeenCalled();
        expect(audio.play).toHaveBeenLastCalledWith(0, 100000, notes);

        options.onnote(11, true);
        abc.skip_to_previous_bar();
        expect(audio.play).toHaveBeenLastCalledWith(0, 100000, notes);

        options.onnote(20, true);
        abc.toggle_playing(false);
        audio.play.mockClear();
        abc.skip_to_previous_bar();
        abc.toggle_playing(true);
        expect(audio.play).toHaveBeenLastCalledWith(0, 100000, notes);
    });

    it('handles audio configurations without outputs and default callbacks', () => {
        const Audio5 = vi.fn(() => ({ get_outputs: () => undefined }));
        vi.stubGlobal('Audio5', Audio5);
        const abc = new mod.ABC();
        abc.toggle_playing(true);
        expect(Audio5).toHaveBeenCalledTimes(1);
    });

    it('renders through a worker and times out or fails when unavailable', async () => {
        const abc = new mod.ABC();
        await expect(abc.abc_render({ abc: 'X:1', width: 100 })).resolves.toEqual({ svg: '<svg/>', audio: [] });
        expect(wrap).toHaveBeenCalled();
        expect(remote.ping).toHaveBeenCalled();
        expect(remote.abc_render).toHaveBeenCalledWith({ abc: 'X:1', width: 100 });

        vi.resetModules();
        timeoutMode = 'reject';
        workerMode = 'ok';
        vi.doMock('../src/globals', () => ({ BUILD_TYPE: buildType }));
        vi.doMock('../src/util', () => ({
            timeout: vi.fn(() => Promise.reject(new Error('timeout'))),
        }));
        vi.doMock('comlink', () => ({ wrap }));
        vi.doMock('../src/abc2svg.worker?worker', () => ({
            default: class MockWorker {},
        }));
        const timed = await import('../src/abc2svg');
        const abcTimeout = new timed.ABC();
        await expect(abcTimeout.abc_render({ abc: 'X:1', width: 100 })).rejects.toThrow('Worker not available');
        expect(timed.can_do_worker()).toBe(false);

        vi.resetModules();
        vi.doMock('../src/globals', () => ({ BUILD_TYPE: buildType }));
        vi.doMock('../src/util', () => ({ timeout: vi.fn((p: Promise<unknown>) => p) }));
        vi.doMock('comlink', () => ({ wrap }));
        vi.doMock('../src/abc2svg.worker?worker', () => ({
            default: class MockWorker {
                constructor() {
                    throw new Error('worker unavailable');
                }
            },
        }));
        const broken = await import('../src/abc2svg');
        await expect(new broken.ABC().abc_render({ abc: 'X:1', width: 100 })).rejects.toThrow('Worker not available');
        expect(broken.can_do_worker()).toBe(false);
    });
});
