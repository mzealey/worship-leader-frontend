// Convert chord and key names between Western notation (B natural, Bb flat)
// and German/Russian notation where H is B natural and B is B-flat.
// Other note names and accidentals are left unchanged.

const FLAT_ACCIDENTALS = /^[b&\u266D]$/;

export function convert_chord_notation(val: string, use_h_notation: boolean): string {
    if (!val) return val;

    return val.replace(/(^|[\s/(])([A-GH])([b#&\u266D\u266F]?)/g, (_match, prefix: string, letter: string, accidental: string) => {
        let newLetter = letter;
        let newAccidental = accidental;

        if (use_h_notation) {
            if (letter === 'B') {
                if (FLAT_ACCIDENTALS.test(accidental)) {
                    // Bb becomes B in H notation
                    newAccidental = '';
                } else {
                    // B natural becomes H
                    newLetter = 'H';
                }
            } else if (letter === 'H' && FLAT_ACCIDENTALS.test(accidental)) {
                // Input Hb (used as an alias for Bb) becomes B
                newLetter = 'B';
                newAccidental = '';
            }
        } else if (letter === 'H') {
            // H (including Hb alias) becomes B (Bb)
            newLetter = 'B';
        }

        return prefix + newLetter + newAccidental;
    });
}

// Song keys are stored in Western notation. Normalise whatever the user typed
// (e.g. "h", "hm", "Hb", "Bb") so searching always uses the stored spelling.
export function normalize_songkey(songkey: string): string {
    const trimmed = songkey.trim();
    if (!trimmed) return '';

    const case_normalized = trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase();
    return convert_chord_notation(case_normalized, false);
}
