import { t } from '@lingui/core/macro';
import { IconButton, Slider } from '@mui/material';
import clsx from 'clsx';
import { Fragment, useEffect, useRef, useState } from 'react';
import { create } from 'zustand';
import { file_feedback } from '../feedback';
import { get_downloaded_file, is_local_url_allowed } from '../file-download-utils';

import { usePagePadding } from '../page-padding';
import { PageSharer } from '../page/sharer';
import type { Song } from '../song';
import type { MediaFile } from '../util';
import { DownloadButton } from './file-download';
import * as Icon from './icons';

// Extended HTMLAudioElement with custom property for tracking start position
interface ExtendedHTMLAudioElement extends HTMLAudioElement {
    _start_position?: number;
}

interface ActivePlayer {
    activeFileId: number | undefined;
    setActiveFileId: (fileId?: number) => void;
}
const useActivePlayer = create<ActivePlayer>((set) => ({
    activeFileId: undefined,
    setActiveFileId: (fileId?: number) => set({ activeFileId: fileId }),
}));

// Correct way for reading the file locally (when the file://
// url doesnt work as per wkwebview, although not sure if this
// reads it all into memory first or somesuch..
/*
r = new FileReader();
r.onloadend = function() {
    url = window.URL.createObjectURL( new Blob([new Uint8Array(this.result)], { type: "audio/mp3" }) );
    mejs.setSrc( url );
};
r.readAsArrayBuffer(file);
*/

// Check if browser supports audio playback
const testAudio = document.createElement('audio');
const supportsAudio = typeof testAudio.play === 'function' && typeof testAudio.pause === 'function';

interface AudioFile extends MediaFile {
    id: number;
    duration?: number;
    download_path?: string;
}

interface AudioPlayerProps {
    song: Song;
    file: AudioFile;
}

const parseTime = (seconds: number) => {
    if (isNaN(seconds)) seconds = 0;

    const mins = Math.floor((seconds % 3600) / 60)
        .toFixed(0)
        .toString();
    let secs = Math.floor(seconds % 60)
        .toFixed(0)
        .toString();
    if (parseInt(secs) < 10) secs = `0${secs}`;
    return `${mins}:${secs}`;
};

export const AudioPlayer = ({ song, file }: AudioPlayerProps) => {
    const bottom = usePagePadding((state) => state.bottom);

    const activePlayer = useActivePlayer();
    const elemRef = useRef<HTMLDivElement>(null);

    const [progress, setProgress] = useState<number>(0);
    const [duration, setDuration] = useState<number>(0);
    const [bufferedEnd, setBufferedEnd] = useState<number>(0);
    const [buffering, setBuffering] = useState<number>(0);
    const [playing, setPlaying] = useState<boolean>(false);
    const [shareLink, setShareLink] = useState<string | boolean>(false);

    const isActivePlayer = activePlayer.activeFileId === file.id;

    const audioRef = useRef<ExtendedHTMLAudioElement>(null);
    const playingRef = useRef<boolean>(false);
    const hideTimerRef = useRef<number | undefined>(undefined);

    const finalDuration = duration || file?.duration || 0;

    const getLargestLoadTimestamp = (audioElem: HTMLAudioElement | null) => {
        if (!audioElem) return 0;
        const b = audioElem.buffered;
        let max = 0;
        // Don't bother about the range intracies just get the furthest along that was buffered
        for (let i = 0; i < b.length; i++) {
            if (max < b.end(i)) max = b.end(i);
        }
        return max;
    };

    const downFileKey = () => {
        return song.id + '-' + file.id;
    };

    const maybeShowBuffering = () => {
        if (playingRef.current && audioRef.current && getLargestLoadTimestamp(audioRef.current) <= audioRef.current.currentTime) setBuffering(1);
    };

    const progressUpdate = () => {
        const audioElem = audioRef.current;
        if (!audioElem) return;

        if (audioElem.readyState && audioElem._start_position) {
            audioElem.currentTime = audioElem._start_position;
            delete audioElem._start_position;
        }

        setDuration(audioElem.duration || finalDuration);
        setBufferedEnd(getLargestLoadTimestamp(audioElem));
    };

    const seekTo = (newProgress: number) => {
        setProgress(newProgress);
        const audio = audioRef.current;
        if (audio) {
            if (audio.readyState) audio.currentTime = newProgress;
            else audio._start_position = newProgress;
        }
        maybeShowBuffering();
    };

    const _togglePlay = (newPlaying: boolean) => {
        playingRef.current = newPlaying;
        setPlaying(newPlaying);

        try {
            if (newPlaying) {
                const playResult = audioRef.current?.play();
                if (playResult && typeof playResult.catch === 'function') playResult.catch(() => {});
            } else {
                audioRef.current?.pause();
            }
        } catch (e) {
            // sometimes ie10 server edition throws a 'Not implemented' issue here
        }
    };

    const togglePlay = (newPlaying: boolean = !playingRef.current, sendFeedback: boolean = true) => {
        _togglePlay(newPlaying);

        if (sendFeedback) file_feedback(newPlaying ? 'play' : 'pause', song.id, file.id);

        if (hideTimerRef.current) {
            clearTimeout(hideTimerRef.current);
            hideTimerRef.current = undefined;
        }

        if (newPlaying)
            // Pause all other audio elements if need be
            activePlayer.setActiveFileId(file.id);
        else if (isActivePlayer)
            // Hide player after X ms of being paused
            hideTimerRef.current = window.setTimeout(() => {
                hideTimerRef.current = undefined;
                if (useActivePlayer.getState().activeFileId === file.id && !playingRef.current) useActivePlayer.getState().setActiveFileId(undefined);
            }, 2000);
    };

    // Pause players when they become inactive - because activeFileId changed
    useEffect(() => {
        if (!isActivePlayer && playingRef.current) togglePlay(false, false);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isActivePlayer]);

    const setSrc = (src: string) => {
        try {
            audioRef.current!.src = src;
        } catch (e) {
            // ie10 with sound disabled
            return;
        }

        // Reset everything in the player
        togglePlay(false, false);
        setProgress(0);
        setDuration(0);
        setBufferedEnd(0);
        setBuffering(0);
    };

    useEffect(() => {
        (async () => {
            if (!audioRef.current) return;

            const local_allowed = await is_local_url_allowed();
            const downloaded = get_downloaded_file(downFileKey());
            setSrc(local_allowed && downloaded?.local_url ? downloaded.local_url : file.path || '');
        })();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [file.id]);

    const handleShare = () => {
        file_feedback('share', song.id, file.id);
        setShareLink(`song.html?song_id=${song.id}`);
    };

    const closeSharer = () => setShareLink(false);

    const onTimeUpdate = () => {
        const audioElem = audioRef.current;
        if (!audioElem) return;

        setBuffering(0);
        setProgress(audioElem.currentTime);
        setDuration(audioElem.duration || finalDuration);
        setBufferedEnd(getLargestLoadTimestamp(audioElem));

        if (Number.isFinite(audioElem.duration) && audioElem.duration > 0 && audioElem.currentTime >= audioElem.duration) {
            togglePlay(false, false);
            setProgress(0);
        }
    };

    useEffect(() => {
        return () => {
            if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
            if (useActivePlayer.getState().activeFileId === file.id) useActivePlayer.getState().setActiveFileId(undefined);
        };
    }, [file.id]);

    if (!supportsAudio) return null;

    const sliderMax = finalDuration || 1;
    const sliderValue = finalDuration ? Math.min(progress || 0, finalDuration) : 0;
    const bufferedPercent = finalDuration ? Math.min((bufferedEnd / finalDuration) * 100, 100) : 0;

    return (
        <div ref={elemRef} className={clsx('audio-player', isActivePlayer && 'sticky')} style={isActivePlayer ? { bottom } : {}}>
            <audio preload="none" ref={audioRef} onProgress={progressUpdate} onCanPlayThrough={progressUpdate} onTimeUpdate={onTimeUpdate} />
            <IconButton
                size="small"
                className={clsx('playBtn', playing && 'playing')}
                onClick={() => togglePlay()}
                aria-label={playing ? 'Pause' : 'Play'}
                title={playing ? 'Pause' : 'Play'}
            >
                {playing ? <Icon.Pause /> : <Icon.Play />}
            </IconButton>
            <div className="text">{parseTime(progress)}</div>
            <div className="audio-slider-wrap">
                <div className={clsx('trackBuffered', 'slider-buffered')} style={{ width: `${bufferedPercent.toFixed(2)}%` }} />
                {buffering ? <div className="trackBuffering slider-buffering" /> : null}
                <Slider
                    className="audio-slider"
                    min={0}
                    max={sliderMax}
                    step={0.1}
                    value={sliderValue}
                    disabled={!finalDuration}
                    aria-label="Seek"
                    onChange={(_e, value) => seekTo(Array.isArray(value) ? value[0] : value)}
                />
            </div>
            <div className="text">{parseTime(finalDuration)}</div>
            {(!file.download_path || file.download_path != 'none') && (
                <Fragment>
                    <IconButton size="small" color="primary" title={t`Share`} aria-label={t`Share`} onClick={handleShare}>
                        <Icon.Share />
                    </IconButton>
                    {shareLink ? (
                        <PageSharer
                            url={shareLink as string}
                            file={file.path}
                            title={t`How do you want to share this?`}
                            subject={t`A song from Worship Leader`}
                            onClose={closeSharer}
                        />
                    ) : null}
                    <DownloadButton song={song} file={file} onDownload={setSrc} down_file_key={downFileKey()} />
                </Fragment>
            )}
        </div>
    );
};

/*
function mp3_no_internet() {
    //$('#songinfo .mp3nonetwork').popup('open');
    // XXX Can't find a way to make this work properly...
};
file_entries.find('audio')
    .on('waiting', function() {
        console.log('waiting');
        // when play is first clicked, do a 2 second timeout & display
        // no network if at the end we get navigator.onLine as false.
        mp3waiting = setTimeout(function(){
            if( ! navigator.onLine )
                mp3_no_internet();
        }, 2000);
    })
    .on('error loadstart playing suspended', function(e) {
        let obj = e.currentTarget;
        //console.log(e.type + ' net state ' + obj.networkState + ' no source ' + obj.NETWORK_NO_SOURCE);

        // Chrome does this on page load
        if( !mp3waiting && e.type == 'loadstart' )
            return;

        if( mp3waiting ) {
            clearTimeout(mp3waiting);
            mp3waiting = null;
        }

        // some browsers (andrdoid) throw a playing even when there is
        // no network connectivity however the network state below is
        // set correctly to no source.
        if(obj.networkState == 3)   // android 2 does this (but NETWORK_NO_SOURCE is set to 4)
            mp3_no_internet();
        if( ! navigator.onLine )    // android 3/4?
            mp3_no_internet();
    });
    */
