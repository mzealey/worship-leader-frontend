import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Chord } from '../chord';
import { load_chord_data, normalize_chord_name, type ChordDictionary } from '../chord-fingerings';
import { convert_chord_notation } from '../chord-notation-util';
import { maybe_convert_solfege } from '../solfege-util';
import type { Song } from '../song';
import { Transpose } from '../transpose';
import type { TransposeDetails } from '../transpose-details';

const trans = new Transpose();

function decode_html_entities(value: string): string {
    return value
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#0*39;|&#x0*27;|&apos;/gi, "'")
        .replace(/&nbsp;/g, '\u00a0')
        .replace(/&amp;/g, '&');
}

function extract_songxml_chords(songxml: string): string[] {
    const chords: string[] = [];
    const chord_re = /<chord(?:\s[^>]*)?>([\s\S]*?)<\/chord>/gi;
    let match: RegExpExecArray | null;

    while ((match = chord_re.exec(songxml))) {
        const content = decode_html_entities(match[1])
            .replace(/\u202D/g, '')
            .trim();
        if (!content) continue;
        chords.push(...content.split(/\s+/));
    }

    return chords;
}

function format_display_chord(chord: string, useSolfege: boolean, useHNotation: boolean): string {
    // Map # and &/b into sharp/flat symbols
    const with_symbols = chord.replace(/[&b]/, '\u266D').replace(/#/, '\u266F');
    // Apply solfege before H notation so Bb keeps its flat when converted to solfege
    return convert_chord_notation(maybe_convert_solfege(with_symbols, useSolfege), useHNotation);
}

interface ChordDiagramProps {
    fingering: string;
    color: string;
}

const ChordDiagram = memo(function ChordDiagram({ fingering, color }: ChordDiagramProps) {
    const diagramRef = useRef<HTMLDivElement>(null);

    useLayoutEffect(() => {
        const container = diagramRef.current;
        if (!container) return;

        container.innerHTML = '';
        container.appendChild(new Chord('', fingering).getDiagram(5, { color }));
    }, [fingering, color]);

    return <div className="chord-sheet-diagram-canvas" ref={diagramRef} />;
});

interface ChordSheetItemProps {
    name: string;
    fingerings: string[];
    color: string;
}

function ChordSheetItem({ name, fingerings, color }: ChordSheetItemProps) {
    const [index, setIndex] = useState(0);
    const fingeringIndex = index % fingerings.length;
    const canCycle = fingerings.length > 1;

    const cycle = () => setIndex((current) => (current + 1) % fingerings.length);

    const diagram = <ChordDiagram fingering={fingerings[fingeringIndex]} color={color} />;

    return (
        <div className="chord-sheet-item">
            <span className="chord-sheet-name" style={{ color }}>
                {name}
            </span>
            {canCycle ? (
                <button type="button" className="chord-sheet-diagram chord-sheet-diagram-cycle" onClick={cycle} aria-label={name} title={name}>
                    {diagram}
                </button>
            ) : (
                <div className="chord-sheet-diagram" role="img" aria-label={name}>
                    {diagram}
                </div>
            )}
        </div>
    );
}

export interface ChordSheetProps {
    song: Song;
    transpose?: TransposeDetails;
    chordColor: string;
    useHNotation: boolean;
    useSolfege: boolean;
}

export function ChordSheet({ song, transpose, chordColor, useHNotation, useSolfege }: ChordSheetProps) {
    const [chordData, setChordData] = useState<ChordDictionary | null>(null);
    const [, setTransposeVersion] = useState(0);

    useEffect(() => {
        let cancelled = false;
        load_chord_data()
            .then((data) => {
                if (!cancelled) setChordData(data);
            })
            .catch((e) => {
                console.error('Failed to load chord fingerings', e);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        if (!transpose) return;
        const watcher = transpose.subscribe(() => setTransposeVersion((version) => version + 1));
        return () => watcher.unsubscribe();
    }, [transpose]);

    if (!chordData) return null;

    const delta = transpose ? transpose.get_total_delta() : 0;
    const targetKey = transpose ? transpose.get_display_key() : undefined;
    const isMinor = transpose ? transpose.is_minor : undefined;
    const seen = new Set<string>();
    const entries: { key: string; display: string; fingerings: string[] }[] = [];

    for (const rawChord of extract_songxml_chords(song.songxml)) {
        const chord = trans.getNewChord(rawChord, delta, targetKey, isMinor);
        const key = normalize_chord_name(chord);
        if (!key || seen.has(key)) continue;

        const fingerings = chordData[key];
        if (!fingerings?.length) continue;

        seen.add(key);
        entries.push({
            key,
            display: format_display_chord(chord, useSolfege, useHNotation),
            fingerings,
        });
    }

    if (!entries.length) return null;

    return (
        <div className="chord-sheet">
            {entries.map(({ key, display, fingerings }) => (
                <ChordSheetItem key={key} name={display} fingerings={fingerings} color={chordColor} />
            ))}
        </div>
    );
}
