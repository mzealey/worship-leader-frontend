import { t } from '@lingui/core/macro';
import { IconButton } from '@mui/material';
import clsx from 'clsx';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { PresentationCommon } from '../dual-present';
import { get_presentation, useCast } from '../dual-present';
import { song_slide_title } from '../i18n/messages';
import { presentation_css_vars } from '../presentation-style';
import { on_resize } from '../resize-watcher';
import {
    normalize_presentation_font_size,
    PRESENTATION_FONT_SIZE_MAX,
    PRESENTATION_FONT_SIZE_MIN,
    PRESENTATION_FONT_SIZE_STEP,
    useSetting,
} from '../settings-store';
import type { Song } from '../song';
import { format_songxml_chords, get_song_slides, simplify_songxml_chords, songxml_to_divs, split_songxml_chords } from '../songxml-util';
import { is_rtl, is_vertical_lang } from '../util';
import { AppDialog } from './app-dialog';
import * as Icon from './icons';
import { PresentationOptions } from './presentation-options';

type PresentationMessageData = unknown;

interface PresenterViewElementProps {
    song?: Song;
    presentation: PresentationCommon;
}

const PresenterViewElement = ({ song, presentation }: PresenterViewElementProps) => {
    const [blanked, setBlanked] = useState<boolean>(false);
    const [show_verses_separately] = useSetting('show-verses-separately');
    const [show_chords_in_presentation] = useSetting('show-chords-in-presentation');
    const [presentation_chord_color] = useSetting('presentation-chord-color');
    const [presentation_background_color] = useSetting('presentation-background-color');
    const [presentation_background_image] = useSetting('presentation-background-image');
    const [presentation_background_type] = useSetting('presentation-background-type');
    const [presentation_background_image_brightness] = useSetting('presentation-background-image-brightness');
    const [presentation_background_image_blur] = useSetting('presentation-background-image-blur');
    const [presentation_max_lines] = useSetting('presentation-max-lines');
    const [presentation_show_part_title] = useSetting('presentation-show-part-title');
    const [presentation_text_color] = useSetting('presentation-text-color');
    const [presentation_text_shadow] = useSetting('presentation-text-shadow');
    const [show_chord_boxes] = useSetting('show-chord-boxes');
    const [simplify_chords] = useSetting('simplify-chords');
    const [presentation_font_size, setPresentationFontSize] = useSetting('presentation-font-size');
    const [presentation_position] = useSetting('presentation-position');
    const [display_chords] = useSetting('display-chords');
    const [use_solfege] = useSetting('use-solfege');
    const [use_h_notation] = useSetting('use-h-notation');
    const [section_index, setSectionIndex] = useState<number>(0);
    const [show_options, setShowOptions] = useState<boolean>(false);

    const max_lines = Number.isFinite(presentation_max_lines) ? presentation_max_lines : 0;
    const slides = useMemo(() => (song && show_verses_separately ? get_song_slides(song.songxml, max_lines) : []), [song, show_verses_separately, max_lines]);
    const active_section_index = slides.length ? Math.min(section_index, slides.length - 1) : 0;
    const active_slide = slides[active_section_index];
    const songxml = active_slide ? active_slide.songxml : song?.songxml;
    const show_chords = !!(display_chords && show_chords_in_presentation && songxml && /<chord>/i.test(songxml));

    useEffect(() => {
        setSectionIndex(0);
    }, [song?.id, song?.songxml, show_verses_separately, max_lines, presentation_show_part_title]);

    const containerRef = useRef<HTMLDivElement>(null);
    const iframeRef = useRef<HTMLIFrameElement>(null);
    const curPosRef = useRef<{ x: number; y: number } | null>(null);
    const scaleRef = useRef<number>(1);
    const castSizeRef = useRef<{ width: number; height: number }>({ width: 1200, height: 800 });

    const sendMsg = useCallback(
        (msg: PresentationMessageData) => {
            presentation.send_msg(msg);
        },
        [presentation],
    );

    const isVertical = useCallback(() => {
        return song && !!is_vertical_lang(song.lang);
    }, [song]);

    const preview_style = useMemo(
        () =>
            presentation_css_vars({
                background_color: presentation_background_type === 'image' ? 'transparent' : presentation_background_color,
                text_color: presentation_text_color,
                background_image: presentation_background_type === 'image' ? presentation_background_image : '',
                background_image_brightness: presentation_background_image_brightness,
                background_image_blur: presentation_background_image_blur,
                text_shadow: presentation_text_shadow,
                font_size: presentation_font_size,
            }) as CSSProperties,
        [
            presentation_background_color,
            presentation_text_color,
            presentation_background_image,
            presentation_background_type,
            presentation_background_image_brightness,
            presentation_background_image_blur,
            presentation_text_shadow,
            presentation_font_size,
        ],
    );

    const sendMessageAllDisplays = useCallback(
        (data: unknown) => {
            if (!iframeRef.current) return;

            iframeRef.current.contentWindow?.postMessage(JSON.stringify(data), '*');
            sendMsg(data);
        },
        [sendMsg],
    );

    const sendViewportToIframe = useCallback(() => {
        if (!iframeRef.current) return;
        const { width, height } = castSizeRef.current;
        iframeRef.current.contentWindow?.postMessage(JSON.stringify({ viewportWidth: width, viewportHeight: height }), '*');
    }, []);

    const updatePresentationViewSize = useCallback(() => {
        console.log('updating');
        if (!iframeRef.current || !containerRef.current) return;

        const { width, height } = castSizeRef.current;

        const pwidth = containerRef.current.clientWidth;
        const scale = pwidth / width;
        scaleRef.current = scale;

        let containerHeight = scale * height;

        // If vertical then the height of the scroll bar is not factored in,
        // but we want the width calculation based on the amount of horizontal
        // space allocated to this component.
        if (isVertical()) containerHeight += containerRef.current.offsetHeight - containerRef.current.clientHeight;
        containerRef.current.style.height = containerHeight + 'px';

        const scaleStr = `scale(${scale})`;

        // Set iframe dimension according to monitor size
        const attr = isVertical() ? 'height' : 'width';
        iframeRef.current.style[attr] = castSizeRef.current[attr] + 'px';
        ['-webkit-transform', '-moz-transform', '-ms-transform', 'transform'].forEach((prop: string) => {
            iframeRef.current!.style[prop as any] = scaleStr;
        });
    }, [isVertical]);

    const handleFontSize = useCallback(
        (delta: number) => {
            setPresentationFontSize(normalize_presentation_font_size(presentation_font_size + delta));
        },
        [presentation_font_size, setPresentationFontSize],
    );

    const sendScrollEvent = useCallback(() => {
        if (!containerRef.current) return;
        sendMsg({
            scrollX: containerRef.current.scrollLeft / scaleRef.current,
            scrollY: containerRef.current.scrollTop / scaleRef.current,
        });
    }, [sendMsg]);

    const scrollDelta = useCallback(
        (deltaX: number, deltaY: number) => {
            if (!containerRef.current) return;
            // delta is in terms of the presented display so we scale the messages accordingly
            containerRef.current.scrollTop += deltaY * scaleRef.current;
            containerRef.current.scrollLeft += deltaX * scaleRef.current;
            sendScrollEvent();
        },
        [sendScrollEvent],
    );

    const onMouseUp = useCallback(() => {
        curPosRef.current = null;
    }, []);

    const onMouseMove = useCallback(
        (e: MouseEvent) => {
            if (!curPosRef.current || !containerRef.current) return;

            containerRef.current.scrollLeft -= e.clientX - curPosRef.current.x;
            containerRef.current.scrollTop -= e.clientY - curPosRef.current.y;
            curPosRef.current.x = e.clientX;
            curPosRef.current.y = e.clientY;
            sendScrollEvent();
        },
        [sendScrollEvent],
    );

    const onMessage = useCallback(
        (event: MessageEvent) => {
            if (!iframeRef.current || event.source !== iframeRef.current.contentWindow) return;

            const data = JSON.parse(event.data);
            if ('height' in data || 'width' in data) {
                const prop = isVertical() ? 'width' : 'height';
                iframeRef.current.style[prop] = data[prop] + 'px';
                updatePresentationViewSize();
            } else {
                sendMsg(data);
            }
        },
        [sendMsg, isVertical, updatePresentationViewSize],
    );

    const updateSong = useCallback(() => {
        if (!song) return;

        let html = '';
        if (!blanked) {
            const content_songxml = simplify_chords && songxml ? simplify_songxml_chords(songxml) : songxml;
            const formatted_songxml = content_songxml
                ? format_songxml_chords(split_songxml_chords(content_songxml), !!use_solfege, !!use_h_notation)
                : content_songxml;
            const content = songxml_to_divs(formatted_songxml, !show_chords, presentation_chord_color);
            const part_title =
                presentation_show_part_title && active_slide
                    ? `<div class="presentation-part-title">${song_slide_title(active_slide)
                          .replace(/&/g, '&amp;')
                          .replace(/</g, '&lt;')
                          .replace(/>/g, '&gt;')}</div>`
                    : '';
            html = `<div lang="${song.lang}" dir="${is_rtl(content) ? 'rtl' : 'ltr'}">${part_title}${content}</div>`;
        }
        sendMessageAllDisplays({
            scrollX: 0,
            scrollY: 0,
            html,
            showChords: show_chords,
            showChordBoxes: show_chord_boxes,
            backgroundColor: presentation_background_type === 'image' ? 'transparent' : presentation_background_color,
            backgroundImage: presentation_background_type === 'image' ? presentation_background_image : '',
            backgroundImageBrightness: presentation_background_image_brightness,
            backgroundImageBlur: presentation_background_image_blur,
            textColor: presentation_text_color,
            textShadow: presentation_text_shadow,
            position: presentation_position,
            vertical: isVertical(),
            fontSize: presentation_font_size,
        });
        sendViewportToIframe();

        // Reset iframe appropriately
        if (containerRef.current) {
            containerRef.current.scrollTop = 0;
            containerRef.current.scrollLeft = 0;
        }
        updatePresentationViewSize();
    }, [
        song,
        songxml,
        active_slide,
        blanked,
        show_chords,
        show_chord_boxes,
        simplify_chords,
        presentation_show_part_title,
        presentation_chord_color,
        presentation_background_color,
        presentation_background_image,
        presentation_background_type,
        presentation_background_image_brightness,
        presentation_background_image_blur,
        presentation_text_color,
        presentation_text_shadow,
        presentation_font_size,
        presentation_position,
        use_solfege,
        use_h_notation,
        isVertical,
        sendMessageAllDisplays,
        sendViewportToIframe,
        updatePresentationViewSize,
    ]);

    const setIframe = useCallback(
        (e: HTMLIFrameElement | null) => {
            if (e) {
                e.addEventListener('load', updateSong);
            } else if (iframeRef.current) {
                iframeRef.current.removeEventListener('load', updateSong);
            }
            iframeRef.current = e;
            console.log('iframe', e);
        },
        [updateSong],
    );

    // Component mount
    useEffect(() => {
        window.addEventListener('message', onMessage);
        document.body.addEventListener('mouseup', onMouseUp);
        document.body.addEventListener('mousemove', onMouseMove);

        const subscription = presentation.subject.subscribe((msg: { songxml_request?: boolean; cast_size?: { width: number; height: number } }) => {
            if (msg.songxml_request) {
                updateSong();
            } else if (msg.cast_size) {
                castSizeRef.current = msg.cast_size;
                sendViewportToIframe();
                updatePresentationViewSize();
            }
        });

        updatePresentationViewSize();
        const resizeWatcher = on_resize(() => updatePresentationViewSize(), 500);

        return () => {
            console.log('unmount');
            resizeWatcher.unsubscribe();
            subscription.unsubscribe();
            document.body.removeEventListener('mouseup', onMouseUp);
            document.body.removeEventListener('mousemove', onMouseMove);
            window.removeEventListener('message', onMessage);
        };
    }, [onMessage, onMouseUp, onMouseMove, presentation, sendViewportToIframe, updateSong, updatePresentationViewSize]);

    // Update song when prop changes
    useEffect(() => {
        updateSong();
    }, [song, updateSong]);

    useEffect(() => {
        if (slides.length <= 1) return;

        const handler = (e: KeyboardEvent) => {
            if (e.altKey) return;
            const target = e.target as HTMLElement | null;
            if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.hasAttribute('contenteditable'))) return;

            if (e.keyCode === 37 && active_section_index > 0) {
                e.preventDefault();
                e.stopPropagation();
                setSectionIndex(active_section_index - 1);
            } else if (e.keyCode === 39 && active_section_index < slides.length - 1) {
                e.preventDefault();
                e.stopPropagation();
                setSectionIndex(active_section_index + 1);
            }
        };
        window.addEventListener('keydown', handler, true);
        return () => window.removeEventListener('keydown', handler, true);
    }, [slides.length, active_section_index]);

    const scrollUp = () => scrollDelta(0, -200);
    const scrollDown = () => scrollDelta(0, 200);
    const scrollLeft = () => scrollDelta(-200, 0);
    const scrollRight = () => scrollDelta(200, 0);
    const font_size = Number.isFinite(presentation_font_size) ? presentation_font_size : 100;
    const zoomIn = () => handleFontSize(PRESENTATION_FONT_SIZE_STEP);
    const zoomOut = () => handleFontSize(-PRESENTATION_FONT_SIZE_STEP);
    const toggleBlank = () => {
        setBlanked((prev) => !prev);
    };
    const exitPresentation = () => {
        presentation.exit_cast_mode();
    };

    // Update song when blanked state changes
    useEffect(() => {
        updateSong();
    }, [blanked, updateSong]);

    const vertical = isVertical();

    return (
        <div className={clsx('presenter-view', vertical && 'vertical-lang')}>
            <div className="presentation-preview-window" style={preview_style}>
                <div className="presentation-background" aria-hidden="true" />
                <div
                    className="iframe-container"
                    ref={containerRef}
                    onScroll={() => sendScrollEvent()}
                    onMouseDown={(e) => (curPosRef.current = { x: e.clientX, y: e.clientY })}
                >
                    <iframe src="presentor.html" ref={setIframe} />
                </div>
            </div>

            <div>
                {slides.length > 1 ? (
                    <>
                        <IconButton
                            onClick={() => setSectionIndex(active_section_index - 1)}
                            disabled={active_section_index <= 0}
                            aria-label={t`Previous section`}
                            title={t`Previous section`}
                        >
                            <Icon.Prev />
                        </IconButton>
                        <IconButton
                            onClick={() => setSectionIndex(active_section_index + 1)}
                            disabled={active_section_index >= slides.length - 1}
                            aria-label={t`Next section`}
                            title={t`Next section`}
                        >
                            <Icon.Next />
                        </IconButton>
                    </>
                ) : null}
                {vertical ? (
                    <IconButton onClick={scrollLeft} aria-label={t`Scroll left`} title={t`Scroll left`}>
                        <Icon.ScrollLeft />
                    </IconButton>
                ) : (
                    <IconButton onClick={scrollUp} aria-label={t`Scroll up`} title={t`Scroll up`}>
                        <Icon.ScrollUp />
                    </IconButton>
                )}
                {vertical ? (
                    <IconButton onClick={scrollRight} aria-label={t`Scroll right`} title={t`Scroll right`}>
                        <Icon.ScrollRight />
                    </IconButton>
                ) : (
                    <IconButton onClick={scrollDown} aria-label={t`Scroll down`} title={t`Scroll down`}>
                        <Icon.ScrollDown />
                    </IconButton>
                )}

                <IconButton
                    onClick={zoomOut}
                    disabled={font_size <= PRESENTATION_FONT_SIZE_MIN}
                    aria-label={t`Decrease font size`}
                    title={t`Decrease font size`}
                >
                    <Icon.Remove />
                </IconButton>
                <IconButton
                    onClick={zoomIn}
                    disabled={font_size >= PRESENTATION_FONT_SIZE_MAX}
                    aria-label={t`Increase font size`}
                    title={t`Increase font size`}
                >
                    <Icon.Add />
                </IconButton>

                <IconButton
                    onClick={toggleBlank}
                    color={blanked ? 'primary' : 'inherit'}
                    aria-label={blanked ? t`Unblank screen` : t`Blank screen`}
                    title={blanked ? t`Unblank screen` : t`Blank screen`}
                >
                    {blanked ? <Icon.UnblankScreen /> : <Icon.BlankScreen />}
                </IconButton>

                <IconButton onClick={() => setShowOptions(true)} aria-label={t`Presentation Options`} title={t`Presentation Options`}>
                    <Icon.Tune />
                </IconButton>

                <IconButton
                    onClick={exitPresentation}
                    color="primary"
                    style={{ float: 'right' }}
                    aria-label={t`Exit presentation`}
                    title={t`Exit presentation`}
                >
                    <Icon.ExitPresent />
                </IconButton>
            </div>
            {show_options ? (
                <AppDialog
                    id="presentation-options-dialog"
                    open
                    onClose={() => setShowOptions(false)}
                    title={t`Presentation Options`}
                    maxWidth="sm"
                    fullWidth
                    contentClassName="presentation-options-dialog-content"
                >
                    <PresentationOptions />
                </AppDialog>
            ) : null}
        </div>
    );
};

interface PresenterViewProps {
    song: Song;
}

export const PresenterView = ({ song }: PresenterViewProps) => {
    const [presentation, setPresentation] = useState<PresentationCommon | undefined>(undefined);
    const is_active = useCast((state) => state.active);

    useEffect(() => {
        get_presentation().then((pres) => setPresentation(pres));
    }, []);

    if (!presentation || !is_active) return null;

    return <PresenterViewElement song={song} presentation={presentation} />;
};
