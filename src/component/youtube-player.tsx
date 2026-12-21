import { t } from '@lingui/core/macro';
import { IconButton, Paper } from '@mui/material';
import { useEffect, useRef } from 'react';
import { create } from 'zustand';
import { useActivePlayer } from '../active-player';
import { file_feedback } from '../feedback';
import { try_window_open_download } from '../file-download-utils';
import { usePagePadding } from '../page-padding';
import type { Song, SongFile } from '../song';
import * as Icon from './icons';

const YOUTUBE_ORIGIN = 'https://www.youtube.com';

interface YouTubeMessage {
    event?: string;
    info?: number | { playerState?: number };
}

interface YouTubeVideoItem {
    song_id: number;
    file_id: number | string;
    youtube_id: string;
    title: string;
}

interface YouTubePlayerState {
    item: YouTubeVideoItem | null;
    playing: boolean;
    open: (item: YouTubeVideoItem) => void;
    close: () => void;
    set_playing: (playing: boolean) => void;
}

export const useYouTubePlayer = create<YouTubePlayerState>((set, get) => ({
    item: null,
    playing: false,
    open: (item) => {
        const current = get().item;
        // Re-clicking the same video should not reload the iframe / restart playback.
        if (current && current.song_id === item.song_id && current.file_id === item.file_id && current.youtube_id === item.youtube_id) return;
        set({ item, playing: false });
    },
    close: () => set({ item: null, playing: false }),
    set_playing: (playing) => set({ playing }),
}));

/**
 * Open the official YouTube embed in the floating in-app mini player.
 * This is a DOM-level mini player rather than OS picture-in-picture because
 * the YouTube video lives in a cross-origin iframe.
 */
export function open_youtube_video(song: Pick<Song, 'id' | 'title'>, file: SongFile, youtube_id: string) {
    // Starting a video should stop whichever audio player is currently active.
    useActivePlayer.getState().setActiveFileId(undefined);
    useYouTubePlayer.getState().open({
        song_id: song.id,
        file_id: file.id,
        youtube_id,
        title: song.title || '',
    });
}

function youtube_embed_url(youtube_id: string) {
    const params = new URLSearchParams({
        enablejsapi: '1',
        playsinline: '1',
        autoplay: '1',
        modestbranding: '1',
        rel: '0',
    });
    // The embedded player expects an origin when the postMessage JS API is enabled.
    // Cordova serves from http://localhost and extensions have their own origin.
    const origin = window.location.origin;
    if (/^https?:\/\//.test(origin)) params.set('origin', origin);
    return `${YOUTUBE_ORIGIN}/embed/${encodeURIComponent(youtube_id)}?${params.toString()}`;
}

function send_youtube_command(iframe: HTMLIFrameElement | null, func: string, args: unknown[] = []) {
    iframe?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args, id: 1 }), YOUTUBE_ORIGIN);
}

function youtube_player_state(message: YouTubeMessage) {
    if (message.event === 'onStateChange' && typeof message.info === 'number') return message.info;
    if (message.event === 'infoDelivery' && message.info && typeof message.info === 'object' && typeof message.info.playerState === 'number')
        return message.info.playerState;
    return undefined;
}

export const YouTubeMiniPlayer = () => {
    const item = useYouTubePlayer((state) => state.item);
    const close = useYouTubePlayer((state) => state.close);
    const set_playing = useYouTubePlayer((state) => state.set_playing);
    const bottom = usePagePadding((state) => state.bottom);
    const active_audio = useActivePlayer((state) => state.activeFileId);

    const iframe_ref = useRef<HTMLIFrameElement | null>(null);
    const playing_ref = useRef(false);
    const watch_sent_ref = useRef<string | undefined>(undefined);
    const item_ref = useRef(item);

    const item_key = item ? `${item.song_id}-${item.file_id}-${item.youtube_id}` : undefined;

    useEffect(() => {
        item_ref.current = item;
    }, [item]);

    // Reset the per-video playback state when the video changes or is closed.
    useEffect(() => {
        playing_ref.current = false;
        watch_sent_ref.current = undefined;
        set_playing(false);
    }, [item_key, set_playing]);

    // Listen for messages from the YouTube iframe. We use the iframe's
    // postMessage API directly rather than loading an external script because
    // extension builds have a strict `script-src 'self'` CSP.
    useEffect(() => {
        if (!item) return;

        const handle_message = (event: MessageEvent) => {
            if (event.origin !== YOUTUBE_ORIGIN) return;
            const iframe = iframe_ref.current;
            if (!iframe || event.source !== iframe.contentWindow) return;

            let data: unknown = event.data;
            if (typeof data === 'string') {
                try {
                    data = JSON.parse(data);
                } catch {
                    return;
                }
            }
            if (!data || typeof data !== 'object') return;
            const message = data as YouTubeMessage;

            if (message.event === 'onReady') {
                // On mobile Cordova the WebView allows programmatic playback;
                // on normal browsers autoplay policies may still wait for a tap.
                send_youtube_command(iframe, 'playVideo');
                return;
            }

            const state = youtube_player_state(message);
            if (state === 1) {
                playing_ref.current = true;
                set_playing(true);
                // A video starting should pause the app's audio player.
                useActivePlayer.getState().setActiveFileId(undefined);

                const current = item_ref.current;
                if (current) {
                    const key = `${current.song_id}-${current.file_id}-${current.youtube_id}`;
                    if (watch_sent_ref.current !== key) {
                        watch_sent_ref.current = key;
                        file_feedback('watch', current.song_id, current.file_id);
                    }
                }
            } else if (state === 0 || state === 2 || state === 5) {
                playing_ref.current = false;
                set_playing(false);
            }
        };

        window.addEventListener('message', handle_message);
        return () => window.removeEventListener('message', handle_message);
    }, [item, set_playing]);

    // Starting an audio track should pause the mini player video.
    useEffect(() => {
        if (active_audio !== undefined && playing_ref.current) {
            send_youtube_command(iframe_ref.current, 'pauseVideo');
            playing_ref.current = false;
            set_playing(false);
        }
    }, [active_audio, set_playing]);

    if (!item) return null;

    const youtube_url = `https://youtube.com/watch?v=${encodeURIComponent(item.youtube_id)}`;

    return (
        <Paper className="youtube-mini-player" elevation={4} style={{ bottom: bottom + 12 }} role="region" aria-label={t`Videos`}>
            <div className="youtube-mini-player-header">
                <span className="youtube-mini-player-title">{item.title}</span>
                <IconButton
                    size="small"
                    title={t`Youtube`}
                    aria-label={t`Youtube`}
                    onClick={() => {
                        file_feedback('watch', item.song_id, item.file_id);
                        void try_window_open_download(youtube_url).catch(() => {});
                    }}
                >
                    <Icon.Video />
                </IconButton>
                <IconButton size="small" title={t`Close`} aria-label={t`Close`} onClick={close}>
                    <Icon.Close />
                </IconButton>
            </div>
            <div className="youtube-mini-player-frame">
                <iframe
                    key={item.youtube_id}
                    ref={iframe_ref}
                    src={youtube_embed_url(item.youtube_id)}
                    title={item.title || t`Youtube`}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                />
            </div>
        </Paper>
    );
};
