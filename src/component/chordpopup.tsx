import { t } from '@lingui/core/macro';
import type { PaperProps } from '@mui/material';
import { Box, Button, ButtonBase, IconButton, Paper, Popper, Typography } from '@mui/material';
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ABC } from '../abc2svg';
import { Chord } from '../chord';
import { fetch_json } from '../util';
import * as Icon from './icons';

type ChordFingerings = string[];
type ChordDictionary = Record<string, ChordFingerings>;

let _chord_data: Promise<ChordDictionary> | undefined;

interface ChordPopupProps extends Omit<PaperProps, 'children'> {
    selected_chord: {
        chord: string;
        display_chord: string;
        pageX: number;
        pageY: number;
    };
}

export const ChordPopup = memo(function ChordPopup({ selected_chord, ...props }: ChordPopupProps) {
    const [displayIdx, setDisplayIdx] = useState(0);
    const [chordData, setChordData] = useState<ChordDictionary | undefined>(undefined);
    const abcRef = useRef<ABC | null>(null);
    const [canvasEl, setCanvasEl] = useState<HTMLButtonElement | null>(null);
    const fingeringRef = useRef<string | undefined>(undefined);

    useEffect(() => {
        if (!_chord_data) {
            _chord_data = fetch_json<ChordDictionary>('chords.json');
        }
        _chord_data.then((chord_data) => setChordData(chord_data));

        return () => {
            if (abcRef.current) {
                abcRef.current.toggle_playing(false);
            }
        };
    }, []);

    useLayoutEffect(() => {
        if (canvasEl && fingeringRef.current) {
            canvasEl.innerHTML = '';
            const size = 5;
            // Canvas fillStyle cannot resolve CSS variables, so read the computed colour.
            const color = getComputedStyle(canvasEl).color || '#333';
            const diagram = new Chord('', fingeringRef.current).getDiagram(size, { color });
            canvasEl.appendChild(diagram);
        }
    }, [canvasEl, displayIdx, chordData]);

    const anchorEl = useMemo(
        () => ({
            getBoundingClientRect: () => {
                const x = selected_chord.pageX - window.scrollX;
                const y = selected_chord.pageY + 2 - window.scrollY;
                return { x, y, left: x, top: y, right: x, bottom: y, width: 0, height: 0, toJSON: () => ({}) };
            },
        }),
        [selected_chord.pageX, selected_chord.pageY],
    );

    const play_chord = () => {
        if (!fingeringRef.current) return;

        // Fingerings for the standard guitar tuning in ABC internal notation
        const notes = [52, 57, 62, 67, 71, 76];

        // Generate the audio for the fingering
        const play_notes = fingeringRef.current
            .split(/\s+/)
            .map((finger, idx) => notes[idx] + parseInt(finger))
            .filter((note) => !isNaN(note));

        if (abcRef.current) {
            abcRef.current.toggle_playing(false);
        }
        abcRef.current = new ABC();

        const note_length = 0.3;

        abcRef.current.set_audio(
            // Play notes individually and then all together at the end
            play_notes
                .map((note, idx) => new window.Float32Array([idx, note_length * idx, 0, note, note_length, 1, 0]))
                .concat(play_notes.map((note, idx) => new window.Float32Array([10 + idx, note_length * play_notes.length, 0, note, note_length * 3, 1, 0]))),
        );
        abcRef.current.toggle_playing(true);
    };

    const prev_chord = () => setDisplayIdx(displayIdx - 1);
    const next_chord = () => setDisplayIdx(displayIdx + 1);

    if (!chordData) return null;

    const chord = selected_chord.chord
        .toLowerCase()
        .replace(/h/g, 'b')
        .replace(/&/g, 'b') // flats
        .replace(/min?/, 'm') // Eg Amin or Ami are the same as Am
        .replace(/[()\s.]/g, ''); // kill useless chars too

    const fingerings = chordData[chord];
    if (!fingerings || fingerings.length === 0) {
        console.log('could not find fingering for chord "' + chord + '"');
        return null;
    }

    let normalizedIdx = displayIdx;
    if (normalizedIdx < 0) {
        normalizedIdx += fingerings.length;
    } else if (normalizedIdx >= fingerings.length) {
        normalizedIdx = normalizedIdx % fingerings.length;
    }

    fingeringRef.current = fingerings[normalizedIdx];

    return (
        <Popper open anchorEl={anchorEl} placement="bottom" sx={(theme) => ({ zIndex: theme.zIndex.appBar - 1, '@media print': { display: 'none' } })}>
            <Paper {...props} elevation={0} className="chord-popup">
                <Typography component="h4" variant="inherit">
                    {selected_chord.display_chord}
                </Typography>
                <ButtonBase ref={setCanvasEl} type="button" className="chord-popup-diagram" onClick={play_chord} aria-label={selected_chord.display_chord} />

                {fingerings.length > 1 && (
                    <Box className="chord-popup-nav">
                        <IconButton onClick={prev_chord} aria-label={t`Previous`} title={t`Previous`}>
                            <Icon.Prev />
                        </IconButton>
                        <Box className="chord-popup-index">
                            {normalizedIdx + 1}/{fingerings.length}
                        </Box>
                        <IconButton onClick={next_chord} aria-label={t`Next`} title={t`Next`}>
                            <Icon.Next />
                        </IconButton>
                    </Box>
                )}

                <Button
                    fullWidth
                    color="primary"
                    onClick={play_chord}
                    className="chord-popup-play"
                    aria-label={selected_chord.display_chord}
                    title={selected_chord.display_chord}
                >
                    <Icon.Play />
                </Button>
            </Paper>
        </Popper>
    );
});
