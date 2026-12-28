import { t } from '@lingui/core/macro';
import { Typography } from '@mui/material';
import clsx from 'clsx';
import type { ComponentType, CSSProperties } from 'react';
import { Fragment, memo, useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';

import { on_resize } from '../resize-watcher';
import { useSetting } from '../settings-store';
import type { Song } from '../song';
import { display_chord, format_html_chords, simplify_chord, songxml_to_divs } from '../songxml-util';
import { Transpose } from '../transpose';
import type { TransposeDetails } from '../transpose-details';
import { is_rtl, is_vertical_lang } from '../util';
import { ChordSheet } from './chord-sheet';
import { ChordPopup } from './chordpopup';

interface SelectedChord {
    chord: string;
    display_chord: string;
    pageX: number;
    pageY: number;
}

function decode_html_entities(value: string): string {
    return value
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#0*39;|&#x0*27;|&apos;/gi, "'")
        .replace(/&nbsp;/g, '\u00a0')
        .replace(/&amp;/g, '&');
}

function escape_html_attr(value: string): string {
    return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function hide_repeated_section_chords(songxml: string, simplify_chords: boolean): string {
    const seen = new Set<string>();
    const section_re = /<(verse|chorus|bridge|prechorus)\b[^>]*>[\s\S]*?<\/\1>/gi;
    const chord_re = /<chord(?:\s[^>]*)?>([\s\S]*?)<\/chord>/gi;
    const strip_chords_re = /<chord(?:\s[^>]*)?>[\s\S]*?<\/chord>/gi;

    return songxml.replace(section_re, (section) => {
        const chords: string[] = [];
        let match: RegExpExecArray | null;
        chord_re.lastIndex = 0;
        while ((match = chord_re.exec(section))) {
            const content = decode_html_entities(match[1])
                .replace(/\u202D/g, '')
                .trim();
            if (!content) continue;
            for (const chord of content.split(/\s+/)) {
                chords.push(simplify_chords ? simplify_chord(chord) : chord);
            }
        }

        if (!chords.length) return section;
        const key = JSON.stringify(chords);
        if (seen.has(key)) return section.replace(strip_chords_re, '');
        seen.add(key);
        return section;
    });
}

interface SongXMLContentProps {
    content: string;
    songLang: string | undefined;
    isRtlSong: boolean;
    showFingering: boolean;
    showChords: boolean;
    showChordBoxes: boolean;
    showChordsInPresentation: boolean;
    inPresentation: boolean | undefined;
    settingZoom: number;
    chordFontSize: number;
    onMouseOver: (e: MouseEvent<HTMLElement>) => void;
    onMouseOut: (e: MouseEvent<HTMLElement>) => void;
    songXMLRefCallback: (instance: HTMLDivElement | null) => void;
}

const SongXMLContent = memo(function SongXMLContent({
    content,
    songLang,
    isRtlSong,
    showFingering,
    showChords,
    showChordBoxes,
    showChordsInPresentation,
    inPresentation,
    settingZoom,
    chordFontSize,
    onMouseOver,
    onMouseOut,
    songXMLRefCallback,
}: SongXMLContentProps) {
    return (
        <div
            className={clsx('songxml-wrapper', is_vertical_lang(songLang) && 'vertical-lr-wrapper')}
            lang={songLang}
            dir={isRtlSong ? 'rtl' : 'ltr'}
            style={{ '--chord-font-scale': (Number.isFinite(chordFontSize) ? chordFontSize : 100) / 100 } as CSSProperties}
        >
            <div
                className={clsx(
                    'songxml',
                    inPresentation && 'presentation',
                    inPresentation && (is_vertical_lang(songLang) ? 'presentationVertLang' : 'presentationNormalLang'),
                    showFingering && 'setting-show-fingering',
                    showChords && 'showchords',
                    showChords && showChordBoxes && 'chord-boxes',
                    inPresentation && showChords && showChordsInPresentation && 'presentation-show-chords',

                    // Set the vertical-lr class if mongolian (traditional) and is the song block
                    is_vertical_lang(songLang) && 'vertical-lr vertical-lr-scroll',
                )}
                style={inPresentation ? undefined : { fontSize: settingZoom ? `${settingZoom}%` : undefined }}
                ref={songXMLRefCallback}
                onMouseOver={onMouseOver}
                onMouseOut={onMouseOut}
                dangerouslySetInnerHTML={{ __html: content }}
            />
        </div>
    );
});

export interface SongXMLDisplayProps {
    song?: Song;
    transpose?: TransposeDetails;
    is_printing?: boolean;
    no_chords?: boolean;
    no_chord_sheet?: boolean;
    in_presentation?: boolean;
}

export const SongXMLDisplay: ComponentType<SongXMLDisplayProps> = ({ song, transpose, no_chords, no_chord_sheet, in_presentation }: SongXMLDisplayProps) => {
    const [display_chords] = useSetting('display-chords');
    const [show_fingering] = useSetting('show-fingering');
    const [show_chord_sheet] = useSetting('show-chord-sheet');
    const [show_chords_in_presentation] = useSetting('show-chords-in-presentation');
    const [setting_zoom] = useSetting('song-zoom');
    const [chord_font_size] = useSetting('chord-font-size');
    const [chord_color] = useSetting('chord-color');
    const [show_chord_boxes] = useSetting('show-chord-boxes');
    const [show_chords_once] = useSetting('show-chords-once');
    const [simplify_chords] = useSetting('simplify-chords');
    const [presentation_chord_color] = useSetting('presentation-chord-color');
    const [use_h_notation] = useSetting('use-h-notation');
    const [use_solfege] = useSetting('use-solfege');
    const [observe_copyright] = useSetting('observe-copyright');

    const [selected_chord, setSelectedChord] = useState<SelectedChord | undefined>(undefined);
    const [content, setContent] = useState<string>('');
    const [show_chords, setShowChords] = useState<boolean>(false);
    const [is_rtl_song, setIsRtl] = useState<boolean>(false);

    const songxmlRef = useRef<HTMLDivElement>(null);
    const transRef = useRef(new Transpose());
    const lastChordCloseRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const resizeWatcherRef = useRef<{ unsubscribe: () => void } | null>(null);
    const transWatcherRef = useRef<{ unsubscribe: () => void } | null>(null);
    const selectedChordRef = useRef<SelectedChord | undefined>(undefined);

    const format_display_chord = useCallback((chord: string) => display_chord(chord, use_solfege, !!use_h_notation), [use_solfege, use_h_notation]);

    const rerender = useCallback(() => {
        // Width of chords may have changed - re-do the space stuff
        if (songxmlRef.current) {
            format_html_chords(songxmlRef.current);
        }
    }, []);

    const render_chords = useCallback(() => {
        if (!songxmlRef.current) {
            return;
        }

        // Re-transpose the chords
        const transposeObj = transpose || { get_total_delta: () => 0, key: undefined, is_minor: undefined };

        Array.prototype.map.call(songxmlRef.current.querySelectorAll('.chord'), (el) => {
            const targetKey = transpose ? transpose.get_display_key() : undefined;
            const transposed_chord = transRef.current.getNewChord(el.dataset.chord, transposeObj.get_total_delta(), targetKey, transposeObj.is_minor);
            const chord = simplify_chords ? simplify_chord(transposed_chord) : transposed_chord;
            el.dataset.cur_chord = chord; // for fingering to use

            // Ensure each chord has 1 and 1 only utf8 ltr forcer
            const inner = el.children[0];
            if (!inner) return;
            inner.textContent = '\u202D' + format_display_chord(chord);
        });

        rerender();
    }, [transpose, format_display_chord, rerender, simplify_chords]);

    const refresh_songxml = useCallback(() => {
        if (!song) {
            return;
        }

        // No chords in the songs or we don't want them displayed
        let contentStr = song.songxml;
        const showChordsVal = !!(no_chords ? false : /<chord>/i.test(contentStr) && display_chords);

        if (showChordsVal) {
            if (show_chords_once) contentStr = hide_repeated_section_chords(contentStr, simplify_chords);

            // split into multiple chord blocks so each only has 1 chord in it. We
            // do this simalar to the songxml_to_divs() function, but as that is
            // shared with the editor we don't want to split there to make it
            // easier to edit correctly.
            contentStr = contentStr.replace(/(<chord)(>)(.*?)(<\/chord>)/gi, (match, open_tag, open_tag_end, chord_content, close_tag) => {
                return chord_content
                    .replace(/\u202D/g, '') // Hopefully no zwj's in here yet.
                    .replace(/^\s+|\s+$/g, '') // kill spacing
                    .split(/\s+/)
                    .map((chord: string) => {
                        const attr = escape_html_attr(decode_html_entities(chord));
                        return `${open_tag} data-chord="${attr}"${open_tag_end}${chord}${close_tag}`;
                    })
                    .join('');
            });
        }

        /*
        if (is_copyright(song)) {
            // Mask copyrighted songs on builds, but not on the web version as we can't
            // get delisted for copyrighted content there.
            content = $('<b>').text(t`Unfortunately, due to copyright reasons this song cannot be displayed`);
            show_chords = false;
        } else */
        const active_chord_color = in_presentation ? presentation_chord_color : chord_color;
        contentStr = songxml_to_divs(contentStr, !showChordsVal, active_chord_color);

        setContent(contentStr);
        setShowChords(showChordsVal);
        setIsRtl(is_rtl(contentStr.replace(/<[^>]+>/g, '')));
    }, [song, no_chords, display_chords, in_presentation, presentation_chord_color, chord_color, show_chords_once, simplify_chords]);

    const closeChordPopup = useCallback(() => {
        lastChordCloseRef.current = null;
        selectedChordRef.current = undefined;
        setSelectedChord(undefined);
    }, []);

    const startHideChordTimer = useCallback(() => {
        // Set a small timeout in case it is just flipping between the popup and the chord
        if (!lastChordCloseRef.current) {
            lastChordCloseRef.current = setTimeout(closeChordPopup, 200);
        }
    }, [closeChordPopup]);

    const stopHideChordTimer = useCallback(() => {
        if (lastChordCloseRef.current) {
            clearTimeout(lastChordCloseRef.current);
            lastChordCloseRef.current = null;
        }
    }, []);

    const onMouseOver = useCallback(
        (e: MouseEvent<HTMLElement>) => {
            const parent = (e.target as HTMLElement).parentElement;
            if (!parent) return;
            const chord = parent.dataset.cur_chord;
            if (!chord) return;

            stopHideChordTimer();

            if (selectedChordRef.current && selectedChordRef.current.chord === chord) {
                return;
            }

            selectedChordRef.current = { chord, display_chord: format_display_chord(chord), pageX: e.pageX, pageY: e.pageY };
            setSelectedChord(selectedChordRef.current);
        },
        [format_display_chord, stopHideChordTimer],
    );

    const onMouseOut = useCallback(
        (e: MouseEvent<HTMLElement>) => {
            if ((e.target as HTMLElement).classList.contains('chord-inner')) {
                startHideChordTimer();
            }
        },
        [startHideChordTimer],
    );

    const songXMLRefCallback = useCallback((instance: HTMLDivElement | null) => {
        songxmlRef.current = instance;
    }, []);

    // Watch transpose changes
    useEffect(() => {
        if (transpose) {
            const watcher = transpose.subscribe(() => render_chords());
            transWatcherRef.current = watcher;
            return () => {
                watcher.unsubscribe();
            };
        }
        return () => {
            if (transWatcherRef.current) {
                transWatcherRef.current.unsubscribe();
                transWatcherRef.current = null;
            }
        };
    }, [transpose, render_chords]);

    // Setup resize watcher
    useEffect(() => {
        resizeWatcherRef.current = on_resize(() => rerender(), 500);
        return () => {
            if (resizeWatcherRef.current) {
                resizeWatcherRef.current.unsubscribe();
            }
        };
    }, [rerender]);

    // Refresh songxml when song or no_chords changes
    useEffect(() => {
        refresh_songxml();
    }, [refresh_songxml]);

    // Font size and chord box padding change chord widths, so recalculate
    // chord spacing for live preview.
    useEffect(() => {
        if (show_chords) rerender();
    }, [setting_zoom, chord_font_size, show_chord_boxes, show_chords, rerender]);

    // Update chords when content changes
    useEffect(() => {
        if (song && songxmlRef.current && content) {
            Array.prototype.map.call(songxmlRef.current.querySelectorAll('.bridge, .chorus, .verse, .prechorus'), (e: Element) => {
                if (e.querySelector('.chord')) {
                    e.classList.add('has-chords');
                }
            });

            if (show_chords) {
                render_chords();
            }
        }
    }, [content, song, show_chords, render_chords]);

    // We don't need to do anything to allow a print at the moment,
    // although perhaps in future we should make page larger and redo the
    // format_html_chords.

    if (observe_copyright && song?.copyright_restricted) {
        return (
            <Typography component="b" variant="inherit">
                {t`Unfortunately, due to copyright reasons this song cannot be displayed`}
            </Typography>
        );
    }

    if (!content) {
        return (
            <Typography component="b" variant="inherit">
                {t`No Lyrics`}
            </Typography>
        );
    }

    return (
        <Fragment>
            {show_chord_sheet && !no_chord_sheet && !in_presentation && show_chords && song ? (
                <ChordSheet song={song} transpose={transpose} chordColor={chord_color} useHNotation={!!use_h_notation} useSolfege={use_solfege} />
            ) : null}

            {/* Nest divs so that language can provide a font adjustment followed by the zoom setting */}
            <SongXMLContent
                content={content}
                songLang={song?.lang}
                isRtlSong={is_rtl_song}
                showFingering={show_fingering}
                showChords={show_chords}
                showChordBoxes={show_chord_boxes}
                showChordsInPresentation={show_chords_in_presentation}
                inPresentation={in_presentation}
                settingZoom={setting_zoom}
                chordFontSize={chord_font_size}
                onMouseOver={onMouseOver}
                onMouseOut={onMouseOut}
                songXMLRefCallback={songXMLRefCallback}
            />

            {show_fingering && selected_chord
                ? createPortal(
                      <ChordPopup selected_chord={selected_chord} onMouseEnter={stopHideChordTimer} onMouseLeave={startHideChordTimer} />,
                      document.body,
                  )
                : null}
        </Fragment>
    );
};
