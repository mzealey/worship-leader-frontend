import { t } from '@lingui/core/macro';
import { Alert, Button, CircularProgress, IconButton } from '@mui/material';
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { ABC } from '../abc2svg';
import type { AbcRenderRequest } from '../abc2svg-renderer';
import { file_feedback, song_feedback } from '../feedback';

import { on_resize } from '../resize-watcher';
import type { Song, SongFile } from '../song';
import type { TransposeDetails } from '../transpose-details';
import { ensure_visible, is_equal } from '../util';
import * as Icon from './icons';
import { SongXMLDisplay } from './songxml';

interface SheetMusicDisplayProps {
    song?: Song;
    abc_file?: SongFile;
    transpose?: TransposeDetails;
    is_printing?: boolean;
    in_presentation?: boolean;
}

export const SheetMusicDisplay = ({ song, abc_file, transpose, is_printing, in_presentation }: SheetMusicDisplayProps) => {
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

    const rerender = useCallback(() => {
        if (!sheetMusicRef.current || !abc_file || !abcRef.current) return;

        const abc = abc_file.abc as string;

        let requestedWidth = 0;
        if (is_printing) requestedWidth = 1000;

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
    }, [abc_file, transpose, is_printing]);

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

    // Song changed
    useEffect(() => {
        if (!song || !abc_file) return;

        clearClickTimer();
        togglePlaying(false);
        song_feedback('sheet_view', song.id);
        file_feedback('sheet_view', song.id, abc_file.id);
        rerender();
    }, [song, abc_file, rerender]);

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

    // Rerender on transpose or printing changes
    useEffect(() => {
        rerender();
    }, [transpose, is_printing, rerender]);

    // Resize watcher
    useEffect(() => {
        const resizeWatcher = on_resize(() => rerender(), 500);
        return () => {
            resizeWatcher.unsubscribe();
        };
    }, [rerender]);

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

            {!in_presentation && (
                <div className="score-play">
                    {!isLoading && (
                        <>
                            <IconButton onClick={playFromBeginning} aria-label={t`Back to beginning`} title={t`Back to beginning`} disabled={!abc_file}>
                                <Icon.RestartAlt />
                            </IconButton>
                            <IconButton onClick={skipToPreviousBar} aria-label={t`Previous bar`} title={t`Previous bar`} disabled={!abc_file}>
                                <Icon.SkipPrevious />
                            </IconButton>
                            <IconButton
                                onClick={() => togglePlaying(!playing)}
                                color="primary"
                                aria-label={playing ? t`Pause` : t`Play`}
                                title={playing ? t`Pause` : t`Play`}
                            >
                                {playing ? <Icon.Pause /> : <Icon.Play />}
                            </IconButton>
                        </>
                    )}
                </div>
            )}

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
