import { t } from '@lingui/core/macro';
import { is_valid_email } from './contact-email';

export type SongSubmissionFormat = 'chords' | 'opensong' | 'elvanto';

export const ATTRIBUTION_TYPES = ['wordsandmusic', 'words', 'music', 'translator', 'arrangedby', 'copyright', 'sref'] as const;

export interface SongSubmissionAttribution {
    type: string;
    value: string;
}

export interface FieldValidation {
    errors: string[];
    warnings: string[];
}

export interface SongSubmissionValidationInput {
    email: string;
    title: string;
    alternative_titles: string[];
    language_code: string;
    new_language_name: string;
    format: SongSubmissionFormat;
    content: string;
    attributions: SongSubmissionAttribution[];
    other_info: string;
    video_links: string[];
    upload_count: number;
    copyright_confirmed: boolean;
}

export interface SongSubmissionValidation {
    email: FieldValidation;
    title: FieldValidation;
    alternative_titles: FieldValidation;
    language: FieldValidation;
    content: FieldValidation;
    attributions: FieldValidation;
    video_links: FieldValidation;
    uploads: FieldValidation;
    has_errors: boolean;
    has_warnings: boolean;
}

const MIN_SONG_LETTERS = 12;
const CHORD_TOKEN_RE = /^[A-H](?:[#b&♭♯]|maj|min|m|M|sus|dim|aug|add|no|\d)*(?:\/[A-H][#b&♭♯]?)?$/;
const OPENSONG_SECTION_RE = /^\s*\[([VCPBTRZ])\d*\]\s*$/i;
const ELVANTO_INLINE_CHORD_RE = /\[[A-H][^\]]*\]\s*[^\s\]]/;
const ELVANTO_SECTION_RE = /^\s*\[(?:verse|chorus|bridge|prechorus|intro|outro|tag|instrumental|interlude|ending|v|c|b|p)[^\]]*\]\s*$/i;

function field_validation(errors: string[] = [], warnings: string[] = []): FieldValidation {
    return { errors, warnings };
}

function has_letters(text: string): boolean {
    return /\p{L}/u.test(text);
}

function is_valid_video_url(url: string): boolean {
    try {
        const parsed = new URL(url.trim());
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
        return false;
    }
}

function letter_count(text: string): number {
    return (text.match(/\p{L}/gu) ?? []).length;
}

// A line made only of chord tokens (and filler characters such as alignment
// dashes/underscores, repeat slashes or bars) is a chord line rather than a
// lyric line. Keep this heuristic deliberately generous so short lyric lines
// are not accidentally treated as chords.
function looks_like_chord_line(line: string): boolean {
    const cleaned = line
        .trim()
        .replace(/\/+$/g, '')
        .replace(/^\/+/g, '')
        .replace(/[-_|]+/g, ' ')
        .trim();
    if (!cleaned) return false;

    const tokens = cleaned.split(/\s+/);
    let chord_tokens = 0;
    for (const token of tokens) {
        if (CHORD_TOKEN_RE.test(token)) {
            chord_tokens++;
            continue;
        }
        if (/^\(?x?\d+\)?$/i.test(token)) continue;
        if (/^[(),.;:]+$/.test(token)) continue;
        return false;
    }
    return chord_tokens > 0;
}

function has_inline_chord(text: string): boolean {
    return ELVANTO_INLINE_CHORD_RE.test(text);
}

function has_valid_opensong_header(text: string): boolean {
    return text.split('\n').some((line) => OPENSONG_SECTION_RE.test(line));
}

function has_opensong_markers(text: string): boolean {
    return has_valid_opensong_header(text) || text.split('\n').some((line) => /^\.[^\s.]/.test(line));
}

function has_elvanto_markers(text: string): boolean {
    return has_inline_chord(text) || text.split('\n').some((line) => ELVANTO_SECTION_RE.test(line) && !OPENSONG_SECTION_RE.test(line));
}

function is_elvanto_section_header(line: string): boolean {
    const trimmed = line.trim();
    if (!/^\[[^\]]+\]$/.test(trimmed)) return false;
    const inner = trimmed.slice(1, -1);
    if (!has_letters(inner)) return false;
    // Standalone chord blocks such as [G] are not section headings.
    return !CHORD_TOKEN_RE.test(inner);
}

function validate_chords(content: string, lines: string[]): FieldValidation {
    const errors: string[] = [];
    const warnings: string[] = [];

    const lyric_lines = lines.filter((line) => {
        const trimmed = line.trim();
        if (!trimmed) return false;
        if (looks_like_chord_line(trimmed)) return false;
        return has_letters(trimmed);
    });
    const lyric_letters = letter_count(lyric_lines.join(''));

    if (!lyric_lines.length) {
        errors.push(t`The song needs lyrics, not just chord symbols.`);
    } else if (lyric_letters < MIN_SONG_LETTERS) {
        errors.push(t`The song lyrics look too short. Check that you have pasted the whole song.`);
    }

    if (has_opensong_markers(content)) {
        warnings.push(t`This looks like OpenSong format with section markers or dot chord lines. Check the format selector above.`);
    } else if (has_elvanto_markers(content)) {
        warnings.push(t`This looks like Elvanto format with chords in square brackets. Check the format selector above.`);
    }

    return field_validation(errors, warnings);
}

function validate_opensong(content: string, lines: string[]): FieldValidation {
    const errors: string[] = [];
    const warnings: string[] = [];

    const lyric_lines = lines.filter((line) => {
        if (!/^(?:\s|[1-9])/.test(line)) return false;
        if (/^\s*\./.test(line)) return false;
        if (/^\s*\[[^\]]+\]\s*$/.test(line)) return false;
        return has_letters(line.replace(/\[[^\]]*\]/g, ' '));
    });
    const lyric_letters = letter_count(lyric_lines.join(''));

    if (!lyric_lines.length) {
        const other_letter_lines = lines.some(
            (line) => !/^\s*$/.test(line) && !/^\s*\[[^\]]+\]\s*$/.test(line) && !/^\s*\./.test(line) && has_letters(line.replace(/\[[^\]]*\]/g, ' ')),
        );
        if (other_letter_lines) {
            errors.push(t`In OpenSong format, lyric lines must start with a space and chord lines with a dot (.).`);
        } else {
            errors.push(t`The song needs lyrics, not just chord symbols.`);
        }
    } else if (lyric_letters < MIN_SONG_LETTERS) {
        errors.push(t`The song lyrics look too short. Check that you have pasted the whole song.`);
    }

    if (!has_valid_opensong_header(content)) {
        if (has_inline_chord(content) || lines.some((line) => ELVANTO_SECTION_RE.test(line))) {
            warnings.push(t`This looks like Elvanto format with chords in square brackets. Check the format selector above.`);
        } else {
            warnings.push(t`Add section headings such as [V1], [C1], [B1] or [P1].`);
        }
    }

    const has_bad_line = lines.some((line) => /^\S/.test(line) && !OPENSONG_SECTION_RE.test(line) && !/^[.;-]/.test(line));
    if (has_bad_line) {
        warnings.push(t`Some lines in OpenSong format do not start with a space, chord dot, section heading or note marker.`);
    }

    return field_validation(errors, warnings);
}

function validate_elvanto(content: string, lines: string[]): FieldValidation {
    const errors: string[] = [];
    const warnings: string[] = [];

    const has_header = lines.some((line) => is_elvanto_section_header(line));
    const lyric_lines = lines.filter((line) => !is_elvanto_section_header(line));
    const lyrics_only = lyric_lines.map((line) => line.replace(/\[[^\]]*\]/g, ' ')).join('\n');
    const lyric_letters = letter_count(lyrics_only);

    if (!lyric_letters) {
        errors.push(t`The song needs lyrics, not just chord symbols.`);
    } else if (lyric_letters < MIN_SONG_LETTERS) {
        errors.push(t`The song lyrics look too short. Check that you have pasted the whole song.`);
    }

    if (has_opensong_markers(content)) {
        warnings.push(t`This looks like OpenSong format with section markers or dot chord lines. Check the format selector above.`);
    } else if (!has_header) {
        warnings.push(t`Add section headings such as [Verse 1] or [Chorus].`);
    }

    const bracket_count = (content.match(/\[/g) ?? []).length;
    const close_count = (content.match(/\]/g) ?? []).length;
    if (bracket_count !== close_count) {
        warnings.push(t`There is an unmatched square bracket in the song.`);
    }

    return field_validation(errors, warnings);
}

export function validate_song_content(format: SongSubmissionFormat, raw_content: string): FieldValidation {
    const content = raw_content.replace(/\r\n?/g, '\n');
    if (!content.trim()) {
        return field_validation([t`Enter the song lyrics`]);
    }

    const lines = content.split('\n');
    return format === 'opensong'
        ? validate_opensong(content, lines)
        : format === 'elvanto'
          ? validate_elvanto(content, lines)
          : validate_chords(content, lines);
}

export function validate_song_submission(input: SongSubmissionValidationInput): SongSubmissionValidation {
    const email_errors: string[] = [];
    const email = input.email.trim();
    if (!email) email_errors.push(t`Enter your email address`);
    else if (!is_valid_email(email)) email_errors.push(t`Enter a valid email address`);

    const title_errors: string[] = [];
    const title_warnings: string[] = [];
    const title = input.title.trim();
    if (!title) title_errors.push(t`Enter the title`);
    if (title.includes('/') || title.includes('(') || title.includes(')')) {
        title_warnings.push(t`Use alternative titles instead of brackets or slashes in the title.`);
    }
    if (/\d/.test(title)) {
        title_warnings.push(t`Remove song numbers from the title and put them in other information.`);
    }

    const alternative_warnings: string[] = [];
    if (input.alternative_titles.some((alt) => /\d/.test(alt))) {
        alternative_warnings.push(t`Remove song numbers from alternative titles and put them in other information.`);
    }

    const language_errors: string[] = [];
    if (!input.language_code) {
        language_errors.push(t`Choose a language`);
    } else if (input.language_code === '__new__' && !input.new_language_name.trim()) {
        language_errors.push(t`Enter the language name`);
    }

    const content_validation = validate_song_content(input.format, input.content);

    const attribution_warnings: string[] = [];
    const filled_attributions = input.attributions.filter((item) => item.value.trim().length > 0);
    if (filled_attributions.some((item) => ['words', 'music', 'wordsandmusic', 'translator', 'arrangedby'].includes(item.type) && /[,;&/]/.test(item.value))) {
        attribution_warnings.push(t`Use one attribution per person where possible.`);
    }

    const video_link_errors: string[] = [];
    if (input.video_links.some((url) => url.trim().length > 0 && !is_valid_video_url(url))) {
        video_link_errors.push(t`Enter a valid video link starting with http:// or https://`);
    }

    const upload_errors: string[] = [];
    if (input.upload_count > 0 && !input.copyright_confirmed) {
        upload_errors.push(t`Confirm you created these files or have permission to upload them.`);
    }

    const fields: FieldValidation[] = [
        field_validation(email_errors),
        field_validation(title_errors, title_warnings),
        field_validation([], alternative_warnings),
        field_validation(language_errors),
        content_validation,
        field_validation([], attribution_warnings),
        field_validation(video_link_errors),
        field_validation(upload_errors),
    ];

    return {
        email: fields[0],
        title: fields[1],
        alternative_titles: fields[2],
        language: fields[3],
        content: fields[4],
        attributions: fields[5],
        video_links: fields[6],
        uploads: fields[7],
        has_errors: fields.some((field) => field.errors.length > 0),
        has_warnings: fields.some((field) => field.warnings.length > 0),
    };
}

export const NEW_LANGUAGE_VALUE = '__new__';
