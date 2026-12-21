import { fetch_json } from './util';

export type ChordFingerings = string[];
export type ChordDictionary = Record<string, ChordFingerings>;

let _chord_data: Promise<ChordDictionary> | undefined;

export function load_chord_data(): Promise<ChordDictionary> {
    if (!_chord_data) {
        _chord_data = fetch_json<ChordDictionary>('chords.json');
    }
    return _chord_data;
}

export function normalize_chord_name(chord: string): string {
    return chord
        .toLowerCase()
        .replace(/h/g, 'b')
        .replace(/[&\u266D]/g, 'b') // flats
        .replace(/\u266F/g, '#')
        .replace(/min?/, 'm') // Eg Amin or Ami are the same as Am
        .replace(/[()\s.]/g, ''); // kill useless chars too
}
