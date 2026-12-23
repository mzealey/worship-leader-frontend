import { t } from '@lingui/core/macro';
import { CircularProgress, IconButton, Slider, Typography } from '@mui/material';
import clsx from 'clsx';
import { useCallback, useEffect, useRef } from 'react';
import { register_player_audio, usePlayerStore } from '../player-store';
import { get_album_image } from '../quality-mp3';
import * as Icon from './icons';
import { SongActions } from './song-actions';

function parse_time(seconds: number): string {
    if (!Number.isFinite(seconds) || seconds < 0) seconds = 0;
    const mins = Math.floor((seconds % 3600) / 60)
        .toFixed(0)
        .toString();
    let secs = Math.floor(seconds % 60)
        .toFixed(0)
        .toString();
    if (parseInt(secs) < 10) secs = `0${secs}`;
    return `${mins}:${secs}`;
}

function largest_buffered_end(audio: HTMLAudioElement): number {
    let max = 0;
    const b = audio.buffered;
    if (!b) return max;
    for (let i = 0; i < b.length; i++) {
        if (max < b.end(i)) max = b.end(i);
    }
    return max;
}

export function PlayerBar() {
    const current = usePlayerStore((state) => state.current);
    const playing = usePlayerStore((state) => state.playing);
    const loading = usePlayerStore((state) => state.loading);
    const progress = usePlayerStore((state) => state.progress);
    const duration = usePlayerStore((state) => state.duration);
    const buffered = usePlayerStore((state) => state.buffered);
    const buffering = usePlayerStore((state) => state.buffering);
    const shuffle = usePlayerStore((state) => state.shuffle);
    const order_pos = usePlayerStore((state) => state.order_pos);

    useEffect(() => {
        usePlayerStore.getState().syncShuffle();
    }, []);

    const audio_ref = useRef<HTMLAudioElement | null>(null);
    const set_audio_ref = useCallback((el: HTMLAudioElement | null) => {
        audio_ref.current = el;
        register_player_audio(el);
    }, []);

    if (!current) return null;

    const album_image = current ? get_album_image(current.song) : undefined;
    const title = current?.song.title || t`No song playing`;
    const alt_titles = current?.song.alternative_titles?.length ? current.song.alternative_titles.join(', ') : '';
    const final_duration =
        duration ||
        (current && typeof (current.file as { duration?: number }).duration === 'number' ? (current.file as { duration?: number }).duration || 0 : 0);
    const slider_max = final_duration || 1;
    const slider_value = final_duration ? Math.min(progress || 0, final_duration) : 0;
    const buffered_percent = final_duration ? Math.min((buffered / final_duration) * 100, 100) : 0;

    const on_time_update = (e: React.SyntheticEvent<HTMLAudioElement>) => {
        const audio = e.currentTarget;
        const next_duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : usePlayerStore.getState().duration;
        usePlayerStore.setState({
            progress: audio.currentTime || 0,
            duration: next_duration,
            buffering: false,
        });
    };

    const on_progress = (e: React.SyntheticEvent<HTMLAudioElement>) => {
        const audio = e.currentTarget;
        usePlayerStore.setState({ buffered: largest_buffered_end(audio) });
        if (Number.isFinite(audio.duration) && audio.duration > 0) usePlayerStore.setState({ duration: audio.duration });
    };

    const on_waiting = () => usePlayerStore.setState({ buffering: true });
    const on_playing = () => usePlayerStore.setState({ buffering: false, playing: true });
    const on_pause = () => usePlayerStore.setState({ playing: false });
    const on_ended = () => {
        usePlayerStore.setState({ playing: false, progress: 0 });
        void usePlayerStore.getState().playNext();
    };
    const on_error = () => usePlayerStore.setState({ buffering: false, playing: false, loading: false });

    return (
        <div className={clsx('player-bar', !current && 'player-bar-empty')} data-testid="player-bar">
            <audio
                ref={set_audio_ref}
                preload="none"
                onTimeUpdate={on_time_update}
                onProgress={on_progress}
                onCanPlayThrough={on_progress}
                onWaiting={on_waiting}
                onPlaying={on_playing}
                onPause={on_pause}
                onEnded={on_ended}
                onError={on_error}
            />

            <div className="player-bar-main">
                <div className="player-bar-art-wrap">
                    {album_image ? (
                        <img className="player-bar-art" src={album_image.replace(/kapak\//, 'kapak/large/')} alt="" />
                    ) : (
                        <div className="player-bar-art player-bar-art-placeholder">
                            <Icon.Logo />
                        </div>
                    )}
                </div>

                <div className="player-bar-info">
                    <Typography component="div" variant="body2" className="player-bar-title" title={title}>
                        {title}
                    </Typography>
                    {alt_titles ? (
                        <Typography component="div" variant="caption" color="text.secondary" className="player-bar-subtitle" title={alt_titles}>
                            {alt_titles}
                        </Typography>
                    ) : null}
                </div>

                {current ? (
                    <div className="player-bar-actions">
                        <SongActions song={current.song} compact />
                    </div>
                ) : null}

                <div className="player-bar-controls">
                    <IconButton
                        size="small"
                        className={clsx('player-bar-shuffle', shuffle && 'active')}
                        color={shuffle ? 'secondary' : 'default'}
                        aria-label={t`Shuffle`}
                        title={t`Shuffle`}
                        aria-pressed={shuffle}
                        onClick={() => usePlayerStore.getState().setShuffle(!shuffle)}
                    >
                        <Icon.Shuffle />
                    </IconButton>
                    <IconButton
                        size="small"
                        aria-label={t`Previous`}
                        title={t`Previous`}
                        disabled={!current || loading || order_pos <= 0}
                        onClick={() => void usePlayerStore.getState().playPrev()}
                    >
                        <Icon.SkipPrevious />
                    </IconButton>
                    <IconButton
                        color="primary"
                        className="player-bar-play"
                        aria-label={playing ? t`Pause` : t`Play`}
                        title={playing ? t`Pause` : t`Play`}
                        disabled={!current || loading}
                        onClick={() => usePlayerStore.getState().togglePlay()}
                    >
                        {loading ? <CircularProgress size={22} /> : playing ? <Icon.Pause /> : <Icon.Play />}
                    </IconButton>
                    <IconButton
                        size="small"
                        aria-label={t`Next`}
                        title={t`Next`}
                        disabled={!current || loading}
                        onClick={() => void usePlayerStore.getState().playNext()}
                    >
                        <Icon.SkipNext />
                    </IconButton>
                </div>
            </div>

            <div className="player-bar-progress">
                <span className="player-bar-time">{parse_time(progress)}</span>
                <div className="player-bar-slider-wrap">
                    <div className="player-bar-slider-buffered" style={{ width: `${buffered_percent.toFixed(2)}%` }} />
                    {buffering ? <div className="player-bar-slider-buffering" /> : null}
                    <Slider
                        size="small"
                        min={0}
                        max={slider_max}
                        step={0.1}
                        value={slider_value}
                        disabled={!current || !final_duration}
                        aria-label={t`Seek`}
                        onChange={(_e, value) => usePlayerStore.getState().seekTo(Array.isArray(value) ? value[0] : value)}
                    />
                </div>
                <span className="player-bar-time">{parse_time(final_duration)}</span>
            </div>
        </div>
    );
}
