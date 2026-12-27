import { t } from '@lingui/core/macro';

/**
 * Data-driven label mappings. Other runtime-selected text lives next to the
 * component that owns it so this file only holds helpers that map values from
 * song data.
 */
export function song_info_label(type: string): string {
    switch (type) {
        case 'tempo':
            return t`Tempo`;
        case 'timesignature':
            return t`Time Signature`;
        case 'words':
            return t`Words`;
        case 'music':
            return t`Music`;
        case 'wordsandmusic':
            return t`Words and Music`;
        case 'translator':
            return t`Translator`;
        case 'arrangedby':
            return t`Arranged By`;
        case 'copyright':
            return t`Copyright`;
        case 'sref':
            return t`Scripture Reference`;
        default:
            return type;
    }
}

export function solfege_label(letter: string): string {
    switch (letter) {
        case 'A':
            return t`La`;
        case 'B':
            return t`Ti`;
        case 'C':
            return t`Do`;
        case 'D':
            return t`Re`;
        case 'E':
            return t`Mi`;
        case 'F':
            return t`Fa`;
        case 'G':
            return t`So`;
        default:
            return letter;
    }
}

export function song_section_label(type: string, number: number): string {
    let label = type;
    switch (type) {
        case 'verse':
            label = t`Verse`;
            break;
        case 'chorus':
            label = t`Chorus`;
            break;
        case 'bridge':
            label = t`Bridge`;
            break;
        case 'prechorus':
            label = t`Pre-chorus`;
            break;
    }
    return `${label} ${number}`;
}

export function song_slide_title(slide: { section_type: string; section_number: number; part_index: number; part_count: number }): string {
    const label = song_section_label(slide.section_type, slide.section_number);
    return slide.part_count > 1 ? `${label} (${slide.part_index + 1}/${slide.part_count})` : label;
}
