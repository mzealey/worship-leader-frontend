import { t } from '@lingui/core/macro';
import { Alert, Button, CircularProgress, IconButton } from '@mui/material';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ABC } from '../abc2svg';
import type { AbcRenderRequest } from '../abc2svg-renderer';
import { file_feedback, song_feedback } from '../feedback';

import { on_resize } from '../resize-watcher';
import type { Song, SongFile } from '../song';
import type { TransposeDetails } from '../transpose-details';
import { ensure_visible, is_equal } from '../util';
import * as Icon from './icons';
import { SongXMLDisplay } from './songxml';

const DEFAULT_TEMPO = 120;
const MIN_TEMPO = 30;
const MAX_TEMPO = 300;
const TEMPO_STEP = 5;

const clamp_tempo = (value: number) => Math.min(MAX_TEMPO, Math.max(MIN_TEMPO, Math.round(value)));

function get_abc_tempo(abc?: string): number | undefined {
    const abc_tempo = abc?.match(/^[ \t]*Q:[ \t]*(?:(?:[^\r\n=]*=)[ \t]*)?(\d+(?:\.\d+)?)/m);
    if (!abc_tempo) return undefined;
    const parsed = Number.parseFloat(abc_tempo[1]);
    return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : undefined;
}

function get_default_tempo(song?: Song, abc?: string): number {
    const abc_tempo = get_abc_tempo(abc);
    if (abc_tempo !== undefined) return clamp_tempo(abc_tempo);

    const info_tempo = song?.info?.find((d) => d.type === 'tempo');
    if (info_tempo) {
        const match = String(info_tempo.value).match(/\d+(?:\.\d+)?/);
        if (match) {
            const parsed = Number.parseFloat(match[0]);
            if (Number.isFinite(parsed) && parsed > 0) return clamp_tempo(parsed);
        }
    }

    return DEFAULT_TEMPO;
}

interface SheetMusicDisplayProps {
    song?: Song;
    abc_file?: SongFile;
    transpose?: TransposeDetails;
    is_printing?: boolean;
    in_presentation?: boolean;
    controls_target?: HTMLElement | null;
}

export const SheetMusicDisplay = ({ song, abc_file, transpose, is_printing, in_presentation, controls_target }: SheetMusicDisplayProps) => {
    const abc_text = typeof abc_file?.abc === 'string' ? abc_file.abc : undefined;
    const base_tempo = useMemo(() => get_default_tempo(song, abc_text), [song, abc_text]);
    const [tempo, setTempo] = useState(base_tempo);
    const [tempo_input, setTempoInput] = useState(String(base_tempo));
    const [print_media, setPrintMedia] = useState<boolean>(false);
    const [playing, setPlaying] = useState<boolean>(false);
    const [instrumentLoading, setInstrumentLoading] = useState<boolean>(false);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [renderError, setRenderError] = useState<boolean>(false);
    const [needsSongxml, setNeedsSongxml] = useState<boolean>(false);

    const sheetMusicRef = useRef<HTMLDivElement>(null);
    const longpressTimerRef = useRef<number | null>(null);
    const longpressTimerRanRef = useRef<boolean>(false);
    const clickTimerRef = useRef<number | null>(null);
    const playingRef = useRef<boolean>(false);
    const lastRequestRef = useRef<AbcRenderRequest | null>(null);
    const renderRequestIdRef = useRef<number>(0);
    const abcRef = useRef<ABC | null>(null);

    const abcSetNote = (noteId: string, isStart: boolean) => {
        if (!sheetMusicRef.current) return;

        const note = sheetMusicRef.current.querySelector(`svg #i${noteId}`) as HTMLElement;
        if (note) {
            note.style.fillOpacity = isStart ? '0.4' : '0';
            if (isStart) {
                let parent = note.parentElement;
                while (parent && parent.tagName !== 'svg') parent = parent.parentElement;

                if (parent) ensure_visible(parent);
            }
        }
    };

    const clearLongpressTimer = () => {
        if (longpressTimerRef.current) {
            clearTimeout(longpressTimerRef.current);
            longpressTimerRef.current = null;
        }
    };

    const clearClickTimer = () => {
        if (clickTimerRef.current !== null) {
            clearTimeout(clickTimerRef.current);
            clickTimerRef.current = null;
        }
    };

    const togglePlaying = (newPlaying: boolean) => {
        abcRef.current?.toggle_playing(newPlaying);
        playingRef.current = newPlaying;
        setPlaying(newPlaying);
    };

    const restartFromBeginning = () => {
        clearLongpressTimer();
        clearClickTimer();
        togglePlaying(false);
        abcRef.current?.reset_play_position();
        togglePlaying(true);
    };

    const playFromBeginning = () => {
        clearClickTimer();
        const was_playing = playingRef.current;
        if (was_playing) togglePlaying(false);
        abcRef.current?.reset_play_position();
        if (was_playing) togglePlaying(true);
    };

    const skipToPreviousBar = () => {
        clearClickTimer();
        abcRef.current?.skip_to_previous_bar();
    };

    const touchStartRef = useRef<{ x: number; y: number } | null>(null);

    const onTouchStart = (e: React.TouchEvent) => {
        longpressTimerRanRef.current = false;
        const touch = e.touches?.[0];
        touchStartRef.current = e.touches?.length === 1 && touch ? { x: touch.clientX, y: touch.clientY } : null;
        if (!longpressTimerRef.current) {
            longpressTimerRef.current = window.setTimeout(() => {
                longpressTimerRanRef.current = true;
                restartFromBeginning();
            }, 1000);
        }
    };

    const onTouchMove = (e: React.TouchEvent) => {
        const start = touchStartRef.current;
        const touch = e.touches?.[0];
        if (!start || e.touches?.length !== 1 || !touch) return;
        if (Math.abs(touch.clientX - start.x) > 10 || Math.abs(touch.clientY - start.y) > 10) clearLongpressTimer();
    };

    const onTouchEnd = (e: React.TouchEvent) => {
        touchStartRef.current = null;
        clearLongpressTimer();
        if (longpressTimerRanRef.current) {
            e.preventDefault();
            e.stopPropagation();
        }
    };

    const onTouchCancel = () => {
        touchStartRef.current = null;
        clearLongpressTimer();
    };

    const onContextMenu = (e: React.MouseEvent) => {
        restartFromBeginning();
        e.preventDefault();
        e.stopPropagation();
    };

    const onClick = () => {
        if (longpressTimerRanRef.current) {
            longpressTimerRanRef.current = false;
            return;
        }
        if (clickTimerRef.current !== null) {
            clearClickTimer();
            restartFromBeginning();
            return;
        }
        clickTimerRef.current = window.setTimeout(() => {
            clickTimerRef.current = null;
            togglePlaying(!playingRef.current);
        }, 280);
    };

    const printing = !!is_printing || print_media;
    const rerender_ref = useRef<(() => void) | null>(null);

    const rerender = useCallback(() => {
        if (!sheetMusicRef.current || !abc_file || !abcRef.current) return;

        const abc = abc_file.abc as string;

        let requestedWidth = 0;
        if (printing) requestedWidth = 1000;

        const renderParams: AbcRenderRequest = {
            abc,
            width: requestedWidth || sheetMusicRef.current.offsetWidth * 1.25 || window.innerWidth,
        };

        if (transpose) renderParams.delta = transpose.get_total_delta();

        // Avoid lots of unnecessary work
        if (is_equal(lastRequestRef.current, renderParams)) return;
        lastRequestRef.current = renderParams;
        const request_id = ++renderRequestIdRef.current;

        setRenderError(false);
        setIsLoading(true);
        abcRef.current
            .abc_render(renderParams)
            .then((render) => {
                if (request_id !== renderRequestIdRef.current) return;
                console.log('abc_render', render);
                abcRef.current?.set_audio(render.audio, render.bar_starts);

                if (!sheetMusicRef.current) return;

                sheetMusicRef.current.innerHTML = render.svg;
                //if (DEBUG) console.log('rendering svg took', Date.now() - start, 'ms');

                // Restore the songxml after if we don't have any words (eg for translated ones)
                if (!/\n[wW]:/.test(abc)) setNeedsSongxml(true);
            })
            .catch((e) => {
                console.error('Failed to render sheet music', e);
                if (request_id !== renderRequestIdRef.current) return;
                // Allow retrying the same render parameters
                lastRequestRef.current = null;
                setRenderError(true);
            })
            .finally(() => {
                if (request_id === renderRequestIdRef.current) setIsLoading(false);
            });
    }, [abc_file, transpose, printing]);

    rerender_ref.current = rerender;
    const after_print_timeout_ref = useRef<number | undefined>(undefined);

    const watchTranspose = useCallback(() => {
        if (transpose) {
            return transpose.subscribe(() => rerender());
        }
        return null;
    }, [transpose, rerender]);

    // Initialize ABC
    useEffect(() => {
        abcRef.current = new ABC(
            (noteId, isStart) => abcSetNote(noteId, isStart),
            (loading) => setInstrumentLoading(loading),
        );
    }, []);

    // Track actual print media as well as the app's print button state. Browsers
    // can return from window.print() before the print preview has closed, so
    // the media query is the reliable signal for resizing back to the screen.
    useEffect(() => {
        if (typeof window.matchMedia !== 'function') return;
        const print_query = window.matchMedia('print');
        const update_print_media = () => setPrintMedia(print_query.matches);
        update_print_media();
        print_query.addEventListener?.('change', update_print_media);

        const before_print = () => setPrintMedia(true);
        const after_print = () => {
            setPrintMedia(false);
            lastRequestRef.current = null;
            if (after_print_timeout_ref.current !== undefined) window.clearTimeout(after_print_timeout_ref.current);
            after_print_timeout_ref.current = window.setTimeout(() => {
                after_print_timeout_ref.current = undefined;
                rerender_ref.current?.();
            }, 50);
        };
        window.addEventListener('beforeprint', before_print);
        window.addEventListener('afterprint', after_print);
        return () => {
            print_query.removeEventListener?.('change', update_print_media);
            window.removeEventListener('beforeprint', before_print);
            window.removeEventListener('afterprint', after_print);
            if (after_print_timeout_ref.current !== undefined) window.clearTimeout(after_print_timeout_ref.current);
        };
    }, []);

    // Tempo is local to the current song/score and is never persisted.
    useEffect(() => {
        setTempo(base_tempo);
        setTempoInput(String(base_tempo));
        abcRef.current?.set_speed(1);
    }, [song?.id, abc_file?.id, base_tempo]);

    useEffect(() => {
        abcRef.current?.set_speed(tempo / base_tempo);
    }, [tempo, base_tempo]);

    const apply_tempo = (next: number) => {
        const clamped = clamp_tempo(next);
        setTempo(clamped);
        setTempoInput(String(clamped));
    };

    const change_tempo_input = (e: React.ChangeEvent<HTMLInputElement>) => {
        setTempoInput(e.target.value);
        const parsed = Number.parseInt(e.target.value, 10);
        if (Number.isFinite(parsed) && parsed >= MIN_TEMPO && parsed <= MAX_TEMPO) setTempo(parsed);
    };

    const normalize_tempo_input = () => {
        const parsed = Number.parseInt(tempo_input, 10);
        apply_tempo(Number.isFinite(parsed) ? parsed : tempo);
    };

    // Song changed
    useEffect(() => {
        if (!song || !abc_file) return;

        clearClickTimer();
        togglePlaying(false);
        song_feedback('sheet_view', song.id);
        file_feedback('sheet_view', song.id, abc_file.id);
        rerender_ref.current?.();
    }, [song, abc_file]);

    useEffect(() => {
        return () => {
            clearLongpressTimer();
            clearClickTimer();
        };
    }, []);

    // Watch transpose changes
    useEffect(() => {
        const subscription = watchTranspose();
        return () => {
            if (subscription) {
                subscription.unsubscribe();
            }
        };
    }, [watchTranspose]);

    // Rerender on transpose or printing changes. After leaving print mode wait
    // for the screen layout to return before measuring its width.
    const was_printing_ref = useRef(false);
    useEffect(() => {
        const was_printing = was_printing_ref.current;
        was_printing_ref.current = printing;
        if (was_printing && !printing) {
            lastRequestRef.current = null;
            const timeout = window.setTimeout(() => rerender(), 50);
            return () => window.clearTimeout(timeout);
        }
        rerender();
    }, [transpose, printing, rerender]);

    // Resize watcher
    useEffect(() => {
        const resizeWatcher = on_resize(() => rerender(), 500);
        return () => {
            resizeWatcher.unsubscribe();
        };
    }, [rerender]);

    const score_controls = !in_presentation ? (
        <div className="score-play">
            {!isLoading && (
                <div className="score-transport">
                    <IconButton onClick={playFromBeginning} aria-label={t`Back to beginning`} title={t`Back to beginning`} disabled={!abc_file}>
                        <Icon.RestartAlt />
                    </IconButton>
                    <IconButton onClick={skipToPreviousBar} aria-label={t`Previous bar`} title={t`Previous bar`} disabled={!abc_file}>
                        <Icon.SkipPrevious />
                    </IconButton>
                    <IconButton
                        onClick={() => togglePlaying(!playing)}
                        color="primary"
                        className="score-play-toggle"
                        aria-label={playing ? t`Pause` : t`Play`}
                        title={playing ? t`Pause` : t`Play`}
                    >
                        {playing ? <Icon.Pause /> : <Icon.Play />}
                    </IconButton>
                </div>
            )}
            <span className="score-divider" aria-hidden="true" />
            <div className="score-tempo" role="group" aria-label={t`Tempo`}>
                <IconButton
                    size="small"
                    onClick={() => apply_tempo(tempo - TEMPO_STEP)}
                    disabled={tempo <= MIN_TEMPO}
                    aria-label={t`Decrease tempo`}
                    title={t`Decrease tempo`}
                >
                    <Icon.Remove />
                </IconButton>
                <input
                    className="score-tempo-input"
                    type="number"
                    min={MIN_TEMPO}
                    max={MAX_TEMPO}
                    step={1}
                    value={tempo_input}
                    onChange={change_tempo_input}
                    onBlur={normalize_tempo_input}
                    aria-label={t`Tempo`}
                    title={t`Tempo`}
                />
                <span className="score-tempo-unit" aria-hidden="true">
                    {t`BPM`}
                </span>
                <IconButton
                    size="small"
                    onClick={() => apply_tempo(tempo + TEMPO_STEP)}
                    disabled={tempo >= MAX_TEMPO}
                    aria-label={t`Increase tempo`}
                    title={t`Increase tempo`}
                >
                    <Icon.Add />
                </IconButton>
            </div>
        </div>
    ) : null;

    const rendered_score_controls =
        controls_target !== undefined ? (controls_target && score_controls ? createPortal(score_controls, controls_target) : null) : score_controls;

    return (
        <Fragment>
            {isLoading || instrumentLoading ? (
                <div className="score-loading">
                    <CircularProgress />
                </div>
            ) : null}

            {renderError ? (
                <div className="score-error">
                    <Alert severity="error">{t`Something went wrong. Please try again, or reload the app if the problem persists.`}</Alert>
                    <div>
                        <Button
                            variant="contained"
                            onClick={() => {
                                lastRequestRef.current = null;
                                rerender();
                            }}
                        >
                            {t`Retry`}
                        </Button>
                    </div>
                </div>
            ) : null}

            {rendered_score_controls}

            <div
                className="sheet-music"
                ref={sheetMusicRef}
                onClick={onClick}
                onContextMenu={onContextMenu}
                onTouchStart={onTouchStart}
                onTouchMove={onTouchMove}
                onTouchEnd={onTouchEnd}
                onTouchCancel={onTouchCancel}
            />

            {needsSongxml ? <SongXMLDisplay song={song} no_chords={true} /> : null}
        </Fragment>
    );
};
