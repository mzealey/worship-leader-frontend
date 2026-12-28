// This doesn't work because we need abcsf2 as window. to be able to handle the loading
//import { Audio5 } from 'abc2svg/snd';

import * as Comlink from 'comlink';
import type { AbcRenderRequest, AbcRenderResult, AbcRenderer } from './abc2svg-renderer';
import { play_fake_audio, setup_fake_audio } from './fake-audio';
import { timeout } from './util';

// The worker is now emitted as a separate chunk so abc2svg is not part of the main bundle.
// Note: Cordova builds need a proper http(s) origin (e.g. <content src="https://localhost/index.html" />)
// for workers to load; the old inline worker was a workaround for file:// origins.
import AbcWorker from './abc2svg.worker?worker';

export function setup_abc2svg() {
    // Fake abc2svg... loadjs not needed at present but perhaps will be in future
    /*
    window.abc2svg = {};
    window.abc2svg.loadjs = function(fn, relay, onerror) {
        let s = document.createElement('script');
        s.src = fn;
        s.type = 'text/javascript'
        if (relay)
            s.onload = relay;
        s.onerror = onerror || function() {
            console.log('error loading ', fn)
        }
        document.head.appendChild(s)
    };
    */

    // Needs doing here to precache the mp3 audio or something
    setup_fake_audio();
}

let abcWorker: Comlink.Remote<AbcRenderer> | false | undefined;
// TODO: Switch this to rxjs so a failure will just remove the button from the FE immediately
let _can_do_worker = 'Worker' in window;

type AbcErrorMsg = unknown;
type AbcErrorReason = unknown;

interface AudioLatencyContext {
    baseLatency?: number;
    outputLatency?: number;
    state?: string;
    resume?: () => Promise<void>;
}

interface Audio5Config {
    gain: number;
    speed: number;
    new_speed?: number;
    errmsg: (msg: AbcErrorMsg) => void;
    instr_load: (instr: string, done: (data: Uint8Array) => void, fail: (reason?: AbcErrorReason) => void) => void;
    onnote: (note_id: number, is_start: boolean) => void;
    ac?: AudioLatencyContext;
}

// play-1.js provides the Audio5 global used for sheet music playback. Loading it
// lazily keeps it off the critical path for pages that don't show sheet music.
let play_script_promise: Promise<void> | null = null;
export function load_play_script(): Promise<void> {
    if (typeof window.Audio5 === 'function') return Promise.resolve();
    if (!play_script_promise) {
        play_script_promise = new Promise<void>((resolve, reject) => {
            const script = document.createElement('script');
            script.async = true;
            script.src = 'play-1.js';
            script.onload = () => resolve();
            script.onerror = () => {
                play_script_promise = null;
                reject(new Error('Failed to load play-1.js'));
            };
            document.head.appendChild(script);
        });
    }
    return play_script_promise;
}

export class ABC {
    private _current_audio: Float32Array[] = [];
    private _bar_starts: number[] = [];
    private _bar_positions: { start_index: number; bar: number }[] = [];
    private _playback_cursor = 0;
    private _pending_start_index: number | null = null;
    private _active_notes: Record<string, number> = {};
    private _visual_timeouts = new Set<number>();
    private _visual_generation = 0;
    private abc_set_note: (note_id: string, is_start: boolean) => void;
    private on_instrument_loading: (loading: boolean) => void;
    private _last_play_pos = 0;
    private _playing = false;
    private _speed = 1;
    private _audio_setup_done = false;
    private _pending_play = false;
    private _audio_setup_promise: Promise<boolean> | null = null;
    private _audio_config: Audio5Config | undefined;
    private _abc_play:
        | {
              play: (startIndex: number, endIndex: number, notes: Float32Array[]) => void;
              stop: () => void;
          }
        | false = false;

    constructor(abc_set_note: (note_id: string, is_start: boolean) => void = () => {}, on_instrument_loading: (loading: boolean) => void = () => {}) {
        this.abc_set_note = abc_set_note || (() => {});
        this.on_instrument_loading = on_instrument_loading || (() => {});
        this._setup_audio();
    }

    private _setup_audio(): boolean {
        if (this._audio_setup_done) return !!this._abc_play;
        if (typeof window.Audio5 !== 'function') {
            this._abc_play = false;
            return false;
        }
        this._audio_setup_done = true;
        if (!window.Audio5({}).get_outputs()) {
            this._abc_play = false;
            return false;
        }
        const config: Audio5Config = {
            gain: 0.7,
            speed: this._speed,
            errmsg: (msg: AbcErrorMsg) => {
                console.log('audio play issue', msg);
            },
            instr_load: (instr: string, done: (data: Uint8Array) => void, fail: (reason?: AbcErrorReason) => void) => {
                // window.fetch is not supported on ie or ios < 10.3. Cordova for android at least doesn't support
                // fetch() for file: urls
                // TODO: Port to fetch_json
                const loadPromise: Promise<ArrayBuffer> =
                    !window.fetch || window.location.protocol == 'file:'
                        ? new Promise((res, rej) => {
                              const req = new window.XMLHttpRequest();
                              req.onload = () => {
                                  if (req.status < 200 || req.status >= 300) return rej();
                                  /* To support ie9 etc we should use the below
                                  let data = req.responseText;
                                  let buf = new window.ArrayBuffer(data.length);
                                  let arr = new window.Uint8Array(buf);
                                  for( let i = 0; i < data.length; i++ )
                                      arr[i] = data.charCodeAt(i) & 0xff;
                                  res(arr);
                                      */
                                  res(req.response);
                              };
                              req.open('GET', `sf2/${instr}.sf2`);
                              //req.overrideMimeType('text/plain; charset=x-user-defined');   // ie9
                              req.responseType = 'arraybuffer';
                              req.send();
                          })
                        : window.fetch(`sf2/${instr}.sf2`).then((data) => data.arrayBuffer());

                this.on_instrument_loading(true);
                loadPromise.then((data) => done(new window.Uint8Array(data)), fail).finally(() => this.on_instrument_loading(false));
            },
            onnote: (note_id: number, is_start: boolean) => {
                if (!this._playing) return;

                this._last_play_pos = note_id;
                if (is_start) {
                    const notes = this._current_audio;
                    for (let i = this._playback_cursor; i < notes.length; i++) {
                        if (notes[i][0] === note_id) {
                            this._playback_cursor = i;
                            break;
                        }
                    }
                }
                this._queue_note_visual(String(note_id), is_start);
            },
        };
        this._audio_config = config;
        this._abc_play = window.Audio5(config);
        return !!this._abc_play;
    }

    private _output_latency_ms(): number {
        const ac = this._audio_config?.ac;
        if (!ac) return 0;
        const base = typeof ac.baseLatency === 'number' && Number.isFinite(ac.baseLatency) ? ac.baseLatency : 0;
        const output = typeof ac.outputLatency === 'number' && Number.isFinite(ac.outputLatency) ? ac.outputLatency : 0;
        return Math.min(1, Math.max(0, base + output)) * 1000;
    }

    private _resume_audio_context(): void {
        const ac = this._audio_config?.ac;
        if (ac?.state === 'suspended' && typeof ac.resume === 'function') {
            void ac.resume().catch(() => {});
        }
    }

    private _apply_note_visual(note_id: string, is_start: boolean): void {
        if (is_start) this._active_notes[note_id] = 1;
        else delete this._active_notes[note_id];
        this.abc_set_note(note_id, is_start);
    }

    private _queue_note_visual(note_id: string, is_start: boolean): void {
        const delay_ms = this._output_latency_ms();
        if (delay_ms <= 0) {
            this._apply_note_visual(note_id, is_start);
            return;
        }
        const generation = this._visual_generation;
        const timeout = window.setTimeout(() => {
            this._visual_timeouts.delete(timeout);
            if (generation !== this._visual_generation) return;
            this._apply_note_visual(note_id, is_start);
        }, delay_ms);
        this._visual_timeouts.add(timeout);
    }

    private _cancel_pending_visuals(): void {
        this._visual_generation++;
        for (const timeout of this._visual_timeouts) window.clearTimeout(timeout);
        this._visual_timeouts.clear();
    }

    private _clear_active_notes(): void {
        this._cancel_pending_visuals();
        for (const note_id in this._active_notes) this.abc_set_note(note_id, false);
        this._active_notes = {};
    }

    private _highlight_position(index: number): void {
        this._clear_active_notes();
        for (let i = index; i < this._current_audio.length; i++) {
            const note = this._current_audio[i];
            const kind = note[2] as number | undefined;
            // Skip MIDI control events (-1) at the start of a bar.
            if (kind !== undefined && kind < 0) continue;
            this._apply_note_visual(String(note[0]), true);
            return;
        }
    }

    private _ensure_audio(): Promise<boolean> {
        if (this._setup_audio()) return Promise.resolve(true);
        if (typeof window.Audio5 === 'function') return Promise.resolve(!!this._abc_play);
        if (!this._audio_setup_promise) {
            this._audio_setup_promise = load_play_script()
                .then(() => this._setup_audio())
                .catch(() => false);
        }
        return this._audio_setup_promise;
    }

    private _commit_pending_speed(): void {
        const config = this._audio_config;
        if (config?.new_speed) {
            config.speed = config.new_speed;
            config.new_speed = 0;
        }
    }

    set_speed(speed: number): void {
        const next_speed = Number.isFinite(speed) && speed > 0 ? speed : 1;
        this._speed = next_speed;
        const config = this._audio_config;
        if (!config) return;
        if (this._playing) {
            config.new_speed = next_speed;
        } else {
            config.speed = next_speed;
            config.new_speed = 0;
        }
    }

    toggle_playing(play: boolean = !this._playing) {
        if (!this._abc_play) {
            if (!play) return;
            this._pending_play = true;
            void this._ensure_audio().then((available) => {
                if (available && this._pending_play) {
                    this._pending_play = false;
                    this.toggle_playing(true);
                }
            });
            return;
        }

        this._playing = play;

        // TODO: Capture plays/pauses as a stat
        if (play) {
            play_fake_audio();

            // Cancel any notes highlighted from the pause
            this._clear_active_notes();

            // in _current_audio [0] is index, [1] is
            // start time (in seconds) so we can actually seek to a certain
            // position in the music by just splicing the list
            const notes = this._current_audio;
            let start_pos = 0;

            if (this._pending_start_index !== null) {
                start_pos = this._pending_start_index;
                this._pending_start_index = null;
            } else if (this._last_play_pos) {
                // convert the last position note id into the note in the play routine and then rewind a little
                // Find the note
                let note_offset: number | undefined;
                for (let i = 0; i < notes.length; i++) {
                    if (notes[i][0] == this._last_play_pos) {
                        note_offset = i;
                        break;
                    }
                }
                if (note_offset !== undefined) {
                    // go back to the first note played at t-3
                    const seek_time = Math.max(0, notes[note_offset][1] - 3);
                    for (let i = note_offset; i >= 0; i--) {
                        if (notes[i][1] < seek_time) {
                            start_pos = i + 1;
                            break;
                        }
                    }
                }
            }

            this._playback_cursor = start_pos;
            this._resume_audio_context();
            this._abc_play.play(start_pos, 100000, notes);
            this._resume_audio_context();
        } else {
            this._abc_play.stop();
            this._commit_pending_speed();
            this._cancel_pending_visuals();
        }
    }

    reset_play_position() {
        this._last_play_pos = 0;
        this._playback_cursor = 0;
        this._pending_start_index = null;
        this._highlight_position(0);
    }

    skip_to_previous_bar() {
        const notes = this._current_audio;
        if (!notes.length) return;

        let current_bar_pos = 0;
        for (let i = 0; i < this._bar_positions.length; i++) {
            if (this._bar_positions[i].start_index <= this._playback_cursor) current_bar_pos = i;
            else break;
        }
        const target = this._bar_positions[Math.max(0, current_bar_pos - 1)]?.start_index ?? 0;
        this._seek_to_index(target);
    }

    private _seek_to_index(index: number) {
        const notes = this._current_audio;
        if (index < 0 || index >= notes.length) return;
        this._playback_cursor = index;
        this._last_play_pos = notes[index]?.[0] ?? 0;

        if (this._playing && this._abc_play) {
            this._commit_pending_speed();
            this._abc_play.stop();
            this._clear_active_notes();
            this._pending_start_index = null;
            this._resume_audio_context();
            this._abc_play.play(index, 100000, notes);
            this._resume_audio_context();
        } else {
            this._pending_start_index = index;
            this._highlight_position(index);
        }
    }

    private _build_bar_positions() {
        this._bar_positions = [];
        if (!this._current_audio.length) return;

        const events = this._current_audio.map((note, index) => ({
            id: note[0],
            time: note[1],
            voice: note[6] ?? 0,
            index,
        }));

        // With multiple voices, abc2svg reports barlines for each voice and
        // not in chronological order. Group events by voice so each barline id
        // can be matched to the next event in that voice, then derive the
        // shared bar boundary times from all voices.
        const voice_groups = new Map<number, typeof events>();
        for (const event of events) {
            let group = voice_groups.get(event.voice);
            if (!group) {
                group = [];
                voice_groups.set(event.voice, group);
            }
            group.push(event);
        }
        const groups = Array.from(voice_groups.values()).map((group) => {
            const sorted = [...group].sort((a, b) => a.id - b.id || a.time - b.time);
            return {
                first_id: sorted[0].id,
                last_id: sorted[sorted.length - 1].id,
                events: sorted,
            };
        });

        const boundary_times: number[] = [];
        for (const bar_start of this._bar_starts) {
            let best_group: (typeof groups)[number] | undefined;
            let best_distance = Infinity;
            for (const group of groups) {
                const distance = bar_start < group.first_id ? group.first_id - bar_start : bar_start > group.last_id ? bar_start - group.last_id : 0;
                if (distance < best_distance) {
                    best_distance = distance;
                    best_group = group;
                }
            }
            if (!best_group) continue;
            const next_event = best_group.events.find((event) => event.id >= bar_start);
            if (next_event && Number.isFinite(next_event.time)) boundary_times.push(next_event.time);
        }

        boundary_times.sort((a, b) => a - b);
        const unique_boundaries: number[] = [];
        for (const time of boundary_times) {
            if (!unique_boundaries.length || Math.abs(time - unique_boundaries[unique_boundaries.length - 1]) > 1e-6) {
                unique_boundaries.push(time);
            }
        }

        let boundary_index = 0;
        let last_bar: number | undefined;
        for (const event of events) {
            while (boundary_index < unique_boundaries.length && unique_boundaries[boundary_index] <= event.time + 1e-6) {
                boundary_index++;
            }
            const bar = boundary_index;
            if (bar !== last_bar) {
                this._bar_positions.push({ start_index: event.index, bar });
                last_bar = bar;
            }
        }
    }

    set_audio(audio: Float32Array[] = [], bar_starts: number[] = []) {
        this._clear_active_notes();
        this._last_play_pos = 0;
        this._playback_cursor = 0;
        this._pending_start_index = null;
        this._current_audio = audio;
        this._bar_starts = bar_starts;
        this._build_bar_positions();
    }

    async abc_render(details: AbcRenderRequest): Promise<AbcRenderResult> {
        console.log('abc_render', details, abcWorker);
        if (abcWorker === undefined) {
            let _worker: Worker | undefined;
            try {
                _worker = new AbcWorker();
            } catch (e) {
                // ignore issues loading worker per below - just disable it
                console.warn('error loading abc worker', e);
            }

            if (_worker) {
                abcWorker = Comlink.wrap<AbcRenderer>(_worker);

                // Give 2s for it to load and start up correctly
                try {
                    await timeout(abcWorker.ping(), 2000);
                } catch (_) {
                    console.warn('timeout loading abc worker');
                    abcWorker = false; // don't try calling it again
                    _can_do_worker = false;
                }
            } else {
                abcWorker = false; // don't try calling it again
                _can_do_worker = false;
            }
        }

        if (!_can_do_worker || !abcWorker) throw new Error('Worker not available');

        // To avoid worker load hangs etc just timeout the call after a bit
        return await timeout(abcWorker.abc_render(details), 1000);
    }
}

export const can_do_worker = () => _can_do_worker;
