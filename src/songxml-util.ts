import GraphemeSplitter from 'grapheme-splitter';
import { convert_chord_notation } from './chord-notation-util';
import { getSetting } from './settings-store';
import { maybe_convert_solfege } from './solfege-util';
import { is_rtl, is_vertical } from './util';

const splitter = new GraphemeSplitter();

function preprocess_songxml(songxml: string): Document {
    // Handle repeats. Doesn't allow nesting unfortunately
    let last_count = 2;
    songxml = songxml.replace(/<\/?repeat([^>]*)>/gi, (match: string, capture: string) => {
        const is_close = /<\/repeat/.test(match);

        if (!is_close) {
            const [, count] = capture.match(/count=['"]?(\d+)/) || [];
            last_count = count ? parseInt(count, 10) : 2;
        }

        const str = '/'.repeat(last_count);
        return is_close ? ` ${str}` : `${str} `;
    });

    // Fix broken xml
    songxml = songxml.replace(/<br>/gi, '<br />');

    songxml = songxml.replace(/\n/g, '');
    return new window.DOMParser().parseFromString('<songxml>' + songxml + '</songxml>', 'text/xml');
}

export function convert_to_pre(songxml: string, opensong = false, without_chords = false): string {
    let cur_lyrics = '';
    let cur_chords = '';
    let out = '';
    let indent = '';
    const nl = '\n';
    const counter: Record<string, number> = {};

    const fill_char = opensong ? '_' : '-';

    const flush = () => {
        if (!without_chords && /\S/.test(cur_chords)) {
            out += (opensong ? '.' : '') + indent + cur_chords + nl;
            if (!cur_lyrics.length)
                // chords-only line
                cur_lyrics = ' ';
        }
        if (cur_lyrics !== '') out += (opensong ? ' ' : '') + indent + cur_lyrics + nl;

        cur_chords = '';
        cur_lyrics = '';
    };

    const doc = preprocess_songxml(songxml);

    Array.from(doc.querySelectorAll('songxml > *')).forEach((verse) => {
        if (verse.nodeType === Node.TEXT_NODE) return;
        if (opensong) {
            const type = verse.nodeName.toUpperCase().substring(0, 1);
            if (!counter[type]) counter[type] = 1;
            out += '[' + type + counter[type]++ + ']' + nl;
        }

        indent = verse.nodeName.toUpperCase() === 'VERSE' ? '' : '  ';

        Array.from(verse.childNodes).forEach((child) => {
            if (child.nodeType === Node.TEXT_NODE) {
                cur_lyrics += child.textContent ?? '';
            } else {
                const element = child as Element;
                const nodeName = element.nodeName.toUpperCase();
                if (nodeName === 'BR') {
                    flush();
                } else if (nodeName === 'INDENT') {
                    cur_chords += '    ';
                    cur_lyrics += '    ';
                } else if (nodeName === 'CHORD' && /\S/.test(element.textContent ?? '') && !without_chords) {
                    const chord = (element.textContent ?? '').replace(/\s+/, ' ');

                    if (cur_lyrics.length) {
                        const length_diff = splitter.splitGraphemes(cur_lyrics).length - cur_chords.length;
                        if (cur_chords.length === 0 || length_diff > 0) {
                            cur_chords += ' '.repeat(length_diff);
                        } else {
                            const fill = /[ ,:.]$/.test(cur_lyrics) ? ' ' : fill_char;
                            const len = -length_diff + 1;
                            const extra_fill = fill === fill_char && len < 2 ? 1 : 0;

                            cur_chords += ' '.repeat(extra_fill + 1);
                            cur_lyrics += fill.repeat(len + extra_fill);
                        }
                    }
                    cur_chords += chord.replace('&', 'b');
                }
            }
        });
        flush();

        out += nl;
    });

    return out.replace(/\n+$/, '');
}

export function convert_to_elvanto(songxml: string, without_chords = false): string {
    let out = '';
    const nl = '\n';
    const counter: Record<string, number> = {};

    const doc = preprocess_songxml(songxml);
    Array.from(doc.querySelectorAll('songxml > *')).forEach((verse) => {
        if (verse.nodeType === Node.TEXT_NODE) return;

        const type = verse.nodeName.toLowerCase();
        if (!counter[type]) counter[type] = 1;
        out += `[${type} ${counter[type]++}]${nl}`;

        Array.from(verse.childNodes).forEach((child) => {
            if (child.nodeType === Node.TEXT_NODE) {
                out += child.textContent ?? '';
            } else {
                const element = child as Element;
                const nodeName = element.nodeName.toUpperCase();
                if (nodeName === 'BR') {
                    out += nl;
                } else if (nodeName === 'INDENT') {
                    out += '    ';
                } else if (nodeName === 'CHORD' && /\S/.test(element.textContent ?? '') && !without_chords) {
                    out += '[' + (element.textContent ?? '').replace(/\s+/, ' ').replace('&', 'b') + ']';
                }
            }
        });

        out += nl + nl;
    });

    return out.replace(/\n+$/, '');
}

/**
 * Prevents chord annotations from overlapping when displayed above lyrics.
 *
 * PROBLEM: Chords are styled with `width: 0` and `position: relative; top: -1.2em`
 * so they float above the text without affecting document flow. However, when
 * multiple chords appear close together on the same line, they visually overlap
 * because they occupy no horizontal space in the layout.
 *
 * SOLUTION: This function measures the actual rendered positions of chord elements
 * and injects `<span class="gapfill">` spacer elements with explicit pixel widths
 * when chords would overlap. The spacers push the underlying text apart, creating
 * room for the chords above.
 *
 * The algorithm:
 * 1. Iterate through all chord elements in reading order
 * 2. For each chord on the same line as the previous one, calculate if they overlap
 * 3. If overlap detected, insert a gapfill spacer before the chord
 * 4. Optionally add a visual line (border) to connect the chord to its syllable
 *
 * BROWSER TIMING: Since this requires measuring offsetLeft/offsetTop, it must run
 * after the browser has rendered the DOM. If many chords report position 0 (not
 * yet rendered), the function reschedules itself via setTimeout.
 *
 * WRITING MODES: The function handles LTR, RTL, and vertical (Mongolian) scripts
 * by transforming coordinates—conceptually rotating the layout so the algorithm
 * always processes in a consistent "reading direction".
 *
 * WHY NOT PURE CSS? CSS cannot dynamically measure element overlap and inject
 * spacing. CSS Ruby (https://github.com/mzealey/worship-leader-frontend/pull/14)
 * may be a potential alternative in the future.
 */
const CHORD_WRAP_BREAK_CLASS = 'chord-wrap-break';
const CHORD_WRAP_FIX_CLASS = 'chord-wrap-fix';

function clear_chord_wrap_fixes(elem: HTMLElement | null): void {
    elem?.querySelectorAll<HTMLElement>(`.${CHORD_WRAP_BREAK_CLASS}`).forEach((br) => br.remove());
    elem?.querySelectorAll<HTMLElement>(`.${CHORD_WRAP_FIX_CLASS}`).forEach((chord) => {
        chord.classList.remove(CHORD_WRAP_FIX_CLASS);
        chord.style.removeProperty('transform');
    });
}

function px(value: string): number {
    return parseFloat(value) || 0;
}

function isWordAtLineStart(word: HTMLElement, parent: HTMLElement, vertical: boolean, rtl: boolean): boolean {
    const parentRect = parent.getBoundingClientRect();
    const style = getComputedStyle(parent);
    const rect = word.getBoundingClientRect();
    if (vertical) {
        const top = parentRect.top + px(style.borderTopWidth) + px(style.paddingTop);
        return rect.top <= top + 1;
    }
    if (rtl) {
        const right = parentRect.right - px(style.borderRightWidth) - px(style.paddingRight);
        return rect.right >= right - 1;
    }
    const left = parentRect.left + px(style.borderLeftWidth) + px(style.paddingLeft);
    return rect.left <= left + 1;
}

function _fixup_chord_rendering(elem: HTMLElement | null, wrap_pass = 0): void {
    if (!elem) return;
    const chords = Array.from(elem.getElementsByClassName('chord')) as HTMLElement[];
    if (!chords.length) {
        elem.classList.remove('in-progress');
        return;
    }

    let last_offset_top = 0;
    let last_right_pos = 0;
    let zero_chord_position_count = 0;
    const text = elem.textContent || '';
    const rtl = is_rtl(text);
    const vertical = is_vertical(text);

    Array.from(elem.getElementsByClassName('gapfill')).forEach((gapfill) => gapfill.parentElement?.removeChild(gapfill));

    const dimension: 'height' | 'width' = vertical ? 'height' : 'width';
    const elemRect = elem.getBoundingClientRect();
    const wrapBreaks = new Set<HTMLElement>();
    const wrapFallbacks = new Map<HTMLElement, number>();

    // Think of the algo as doing ltr standard script and then rotating
    // this for different cases eg vertical or rtl
    for (const chordElem of chords) {
        const offset_top = vertical ? chordElem.offsetLeft : chordElem.offsetTop;
        let offset_left = vertical ? chordElem.offsetTop : chordElem.offsetLeft;

        if (last_offset_top === offset_top) {
            if (offset_left === 0) {
                // probably the browser hasn't rendered the html yet
                zero_chord_position_count++;
            } else {
                // same line - pad by 10px
                const dif = rtl ? last_right_pos - offset_left : offset_left - last_right_pos - 4;

                if (dif < 0) {
                    // things overlap or are too close together
                    let classes = 'gapfill';
                    let needs_line = true;

                    // No need for line on the first chord element - only ones after will affect the spacing
                    if (chordElem.parentElement?.firstChild === chordElem) needs_line = false;

                    let sibling: ChildNode | null = chordElem;
                    while (sibling) {
                        if (sibling.nodeType === Node.TEXT_NODE) break;

                        // non chord node (can be no gapfills as we removed them all above)
                        // classList.contains would be nice but ie doesn't support it.
                        if (sibling.nodeType === Node.ELEMENT_NODE && !/\bchord\b/i.test((sibling as Element).className)) break;

                        sibling = sibling.nextSibling;
                    }

                    // Only chords until the end of the word - just make it a space
                    if (!sibling) needs_line = false;

                    if (needs_line) classes += ' line';

                    chordElem.insertAdjacentHTML('beforebegin', `<span class="${classes}" style="${dimension}: ${-dif}px">&nbsp;</span>`);
                }
            }
        } else {
            // start of new line
            last_offset_top = offset_top;
        }

        // If we gapfill'd it then it needs updating...
        offset_left = vertical ? chordElem.offsetTop : chordElem.offsetLeft;
        let chord_width = vertical ? chordElem.scrollHeight : chordElem.scrollWidth;
        if (chord_width === 0) {
            // For firefox need to have this extra code because of the css elements are 0-width.
            chordElem.style[dimension] = 'auto';
            chord_width = vertical ? chordElem.scrollHeight : chordElem.scrollWidth;
            chordElem.style[dimension] = '0';
        }

        last_right_pos = offset_left + (rtl ? -1 : 1) * chord_width;

        // Chords are zero-width and overflow visually, so a chord near the end
        // of a line can spill past the column/container edge. Break before the
        // word containing the chord so the word and chord wrap onto the next
        // line together. If the word is already at the start of a line there is
        // nowhere left to wrap, so shift the chord inner back inside instead.
        if (elemRect.width > 0) {
            const inner = chordElem.querySelector<HTMLElement>('.chord-inner') ?? chordElem;
            const innerRect = inner.getBoundingClientRect();
            if (innerRect.width > 0) {
                const overflow = vertical ? innerRect.bottom - elemRect.bottom : rtl ? elemRect.left - innerRect.left : innerRect.right - elemRect.right;

                if (overflow > 0.5) {
                    const word = chordElem.closest<HTMLElement>('.word-with-chord') ?? chordElem.parentElement;
                    if (word) {
                        const parent = word.parentElement ?? elem;
                        const alreadyBroken = word.previousElementSibling?.classList.contains(CHORD_WRAP_BREAK_CLASS);
                        if (!alreadyBroken && !isWordAtLineStart(word, parent, vertical, rtl)) {
                            wrapBreaks.add(word);
                        } else {
                            const existing = wrapFallbacks.get(chordElem);
                            wrapFallbacks.set(chordElem, Math.max(existing ?? 0, overflow));
                        }
                    }
                }
            }
        }
    }

    for (const word of wrapBreaks) {
        const br = word.ownerDocument.createElement('br');
        br.className = CHORD_WRAP_BREAK_CLASS;
        word.parentElement?.insertBefore(br, word);
    }

    for (const [chord, overflow] of wrapFallbacks) {
        const shift = Math.ceil(overflow + 1);
        const current = /translate[XY]\((-?[\d.]+)px\)/.exec(chord.style.transform || '')?.[1];
        const existingShift = current ? parseFloat(current) : 0;
        // LTR/vertical overflow is on the right/bottom so move back left/up;
        // RTL overflow is on the left so move right.
        const nextShift = existingShift + (rtl && !vertical ? shift : -shift);
        chord.style.transform = vertical ? `translateY(${nextShift}px)` : `translateX(${nextShift}px)`;
        chord.classList.add(CHORD_WRAP_FIX_CLASS);
    }

    const madeAdjustments = wrapBreaks.size > 0 || wrapFallbacks.size > 0;

    // many of the chords offsets were set to 0 - the browser didn't render
    // the page yet so wait a bit and try again.
    if (zero_chord_position_count > chords.length / 3) {
        setTimeout(() => _fixup_chord_rendering(elem, wrap_pass), 20);
    } else if (madeAdjustments && wrap_pass < 8) {
        // Recompute chord positions and gapfills after any line breaks/wraps.
        setTimeout(() => _fixup_chord_rendering(elem, wrap_pass + 1), 10);
    } else {
        elem.classList.add('rendered');
        elem.classList.remove('in-progress');
    }
}

// Add spacers into the html to ensure chords do not overlap. May need to call
// _fixup_chord_rendering periodically to only do the rendering after browser
// has rendered the page initially.
export function format_html_chords(elem: HTMLElement | null): void {
    if (!elem || elem.classList.contains('in-progress')) return;

    // Remove any wrap fixes from a previous pass so font/size changes are
    // recomputed from the natural line layout.
    clear_chord_wrap_fixes(elem);
    elem.classList.remove('rendered'); // only add the invisible large background to chord fingerings after spacing has been done correctly.
    elem.classList.add('in-progress');
    setTimeout(() => _fixup_chord_rendering(elem), 10);
}

// Try to prevent mid-word breaks when there are chords using a zero-width join
// (for joined-up langs such as Arabic). The list of unicode escapes is
// characters in Arabic that don't have a joined up type for the next
// character. In this case if we did zwj's then they would stay the same but
// the following character would appear to be a mid rather than a start form.
//
// NOTE: Update lib/Songs/SongXML.pm code and tinymce chord plugin when changed
export function add_chord_zwjs(songxml: string): string {
    return songxml.replace(
        /([^-\s?!"';.,>\u200D\u0627\u06D5\u062F\u0631\u0632\u0698\u0648\u06C7\u06C6\u06C8\u06CB\u06C5\u06C9\u060C\u0674\u061F\u061B])(<chord[^>]*>[^<]*<\/chord>)([^-\s"';!?.,<\u200D])/gi,
        '$1\u200D$2\u200D$3',
    );
}

// Split a song into its top-level verse/chorus/bridge/prechorus sections.
export function split_songxml_sections(songxml: string | null | undefined): string[] {
    if (!songxml) return [];

    const sections: string[] = [];
    const section_re = /<(verse|chorus|bridge|prechorus)\b[^>]*>[\s\S]*?<\/\1>/gi;
    let match: RegExpExecArray | null;
    while ((match = section_re.exec(songxml))) {
        sections.push(match[0]);
    }
    return sections;
}

// Transpose <verse> etc to <div class="verse"> for IE etc
export function songxml_to_divs(songxml: string | null | undefined, without_chords = false, chord_color?: string): string {
    // Transpose <verse> etc to <div class="verse"> for IE etc
    if (!songxml) return '';

    let result = songxml;

    // If we have chords in a word then wrap it in a span so that the word
    // doesn't get a line-break at the point where there is a chord put in
    if (!without_chords) result = result.replace(/([^\s>]*(<chord[^>]*>[^<]*<\/chord>[^\s<]*)+)/g, "<span class='word-with-chord'>$1</span>");

    result = result
        .replace(/<(verse|bridge|chorus|prechorus)>/gi, '<div class="$1">')
        .replace(/<\/(verse|bridge|chorus|prechorus)>/gi, '</div>')

        .replace(/<(indent)>/gi, '<span class="$1">')
        .replace(/<\/(indent)>/gi, '</span>')

        .replace(/<repeat([^>]*)>/gi, '<span class="repeat" $1>')
        .replace(/<\/repeat>/gi, '</span>');

    if (without_chords) result = result.replace(/<(chord|chordsonly)[^>]*>[^<]*<\/\1>/gi, '');
    else {
        result = add_chord_zwjs(result);
        const safe_chord_color = typeof chord_color === 'string' && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(chord_color.trim()) ? chord_color.trim() : '';

        // Set a U+202D (LEFT-TO-RIGHT OVERRIDE) character within the chord to
        // force it to be the right way around, even though we set the chord
        // itself to be the standard text direction to get it starting at the
        // correct point.
        result = result
            .replace(
                /<chord((?:[^>"']|"[^"]*"|'[^']*')*)>/gi,
                '<span class="chord"' + (safe_chord_color ? ` style="color: ${safe_chord_color}"` : '') + '$1><span class="chord-inner">&#x202D;',
            )
            .replace(/<\/chord>/gi, '</span></span>');
    }

    // songxml has tags but no actual text - behave as if none.
    if (!/\S/.test(result.replace(/<[^>]+>/g, ''))) return '';

    return result;
}

// Reduce a chord to its root (plus minor/major quality when explicitly
// minor) so musicians who want simple chords don't get extensions or slash
// bass notes. For example Cmaj7 -> C, C/G -> C, C#m7 -> C#m, Bbsus4 -> Bb.
type SongSectionType = 'verse' | 'chorus' | 'bridge' | 'prechorus';

export interface SongSlide {
    songxml: string;
    section_type: SongSectionType;
    section_number: number;
    section_index: number;
    part_index: number;
    part_count: number;
}

type StackEntry = { open: string; close: string; name: string };
interface SplitLine {
    content: string;
    start_stack: StackEntry[];
    end_stack: StackEntry[];
}

function split_section_into_lines(inner: string): SplitLine[] {
    const lines: SplitLine[] = [];
    const stack: StackEntry[] = [];
    let current = '';
    let start_stack = stack.slice();

    const push_line = () => {
        lines.push({ content: current.trim(), start_stack, end_stack: stack.slice() });
        current = '';
        start_stack = stack.slice();
    };

    const tokens = inner.match(/<[^>]*>|[^<]+/g) ?? [];
    for (const token of tokens) {
        if (/^<br\b[^>]*>$/i.test(token)) {
            push_line();
            continue;
        }
        if (/^<\//.test(token)) {
            const name = token
                .slice(2)
                .replace(/[^a-zA-Z0-9].*$/, '')
                .toLowerCase();
            const reverse_index = stack
                .slice()
                .reverse()
                .findIndex((entry) => entry.name === name);
            if (reverse_index >= 0) stack.splice(stack.length - 1 - reverse_index, 1);
            current += token;
            continue;
        }
        if (/^<[a-zA-Z]/.test(token) && !/\/\s*>$/.test(token)) {
            const name = token
                .slice(1)
                .replace(/[^a-zA-Z0-9].*$/, '')
                .toLowerCase();
            stack.push({ open: token, close: `</${name}>`, name });
            current += token;
            continue;
        }
        current += token;
    }
    push_line();

    // Trailing <br /> tags shouldn't create an extra blank slide line.
    while (lines.length > 1 && !lines[lines.length - 1].content.replace(/<[^>]+>/g, '').trim()) lines.pop();
    return lines;
}

// Return ordered song slides, one per section or split into chunks of max_lines
// lines when a positive limit is given. When max_lines is 0 the original
// section markup is preserved exactly.
export function get_song_slides(songxml: string | null | undefined, max_lines = 0): SongSlide[] {
    if (!songxml) return [];
    const slides: SongSlide[] = [];
    const counters: Record<SongSectionType, number> = { verse: 0, chorus: 0, bridge: 0, prechorus: 0 };
    const section_re = /<(verse|chorus|bridge|prechorus)\b[^>]*>([\s\S]*?)<\/\1>/gi;
    let section_index = 0;
    let match: RegExpExecArray | null;

    while ((match = section_re.exec(songxml))) {
        const section_type = match[1].toLowerCase() as SongSectionType;
        const section_number = ++counters[section_type];
        const current_section_index = section_index++;
        const inner = match[2];
        const limit = Number.isFinite(max_lines) && max_lines > 0 ? Math.floor(max_lines) : 0;

        if (!limit) {
            slides.push({
                songxml: match[0],
                section_type,
                section_number,
                section_index: current_section_index,
                part_index: 0,
                part_count: 1,
            });
            continue;
        }

        const opening_tag = match[0].slice(0, match[0].indexOf('>') + 1);
        const parsed_lines = split_section_into_lines(inner);
        const part_count = Math.max(1, Math.ceil(parsed_lines.length / limit));
        for (let part_index = 0; part_index < part_count; part_index++) {
            const chunk = parsed_lines.slice(part_index * limit, (part_index + 1) * limit);
            const first = chunk[0];
            const last = chunk[chunk.length - 1];
            const prefix = first ? first.start_stack.map((entry) => entry.open).join('') : '';
            const suffix = last
                ? last.end_stack
                      .slice()
                      .reverse()
                      .map((entry) => entry.close)
                      .join('')
                : '';
            slides.push({
                songxml: `${opening_tag}${prefix}${chunk.map((line) => line.content).join('<br />')}${suffix}</${section_type}>`,
                section_type,
                section_number,
                section_index: current_section_index,
                part_index,
                part_count,
            });
        }
    }

    return slides;
}

export function simplify_chord(chord: string): string {
    if (!chord) return chord;
    const match = chord.match(/^(\s*)([([]?)([A-GH][b#&\u266D\u266F]?)(m(?!aj))?/);
    if (!match) return chord;
    const [, leading, open, root, minor] = match;
    const trimmed_end = chord.trimEnd();
    const close = open === '(' && trimmed_end.endsWith(')') ? ')' : open === '[' && trimmed_end.endsWith(']') ? ']' : '';
    return leading + open + root + (minor ?? '') + close;
}

// Simplify each chord in a songxml string without changing the surrounding
// markup, lyrics or whitespace. HTML entities in chords are decoded first and
// re-encoded afterwards so escaped flats like B&amp; remain valid.
export function simplify_songxml_chords(songxml: string): string {
    return songxml.replace(/(<chord\b[^>]*>)([\s\S]*?)(<\/chord>)/gi, (_match, open, content: string, close) => {
        const decoded = content
            .replace(/&lt;/g, '<')
            .replace(/&gt;/g, '>')
            .replace(/&quot;/g, '"')
            .replace(/&#0*39;|&#x0*27;|&apos;/gi, "'")
            .replace(/&amp;/g, '&');
        const simplified = decoded.replace(/\S+/g, (token) => simplify_chord(token));
        const escaped = simplified.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        return open + escaped + close;
    });
}

export function split_songxml_chords(songxml: string): string {
    // split into multiple chord blocks so each only has 1 chord in it. We
    // do this simalar to the songxml_to_divs() function, but as that is
    // shared with the editor we don't want to split there to make it
    // easier to edit correctly.
    return songxml.replace(/(<chord>)(.*?)(<\/chord>)/gi, (_, start, chord_content, end) => {
        return chord_content
            .replace(/\u202D/g, '') // Hopefully no zwj's in here yet.
            .replace(/^\s+|\s+$/g, '') // kill spacing
            .split(/\s+/)
            .map((chord: string) => `${start}${chord}${end}`)
            .join('');
    });
}

export function display_chord(
    chord: string,
    use_solfege: boolean = !!getSetting('use-solfege'),
    use_h_notation: boolean = !!getSetting('use-h-notation'),
): string {
    // Map # and &/b into sharp/flat symbols
    const with_symbols = chord.replace(/[&b]/, '\u266D').replace(/#/, '\u266F');

    // Apply solfege before H notation so Bb keeps its flat when converted to solfege
    return convert_chord_notation(maybe_convert_solfege(with_symbols, use_solfege), use_h_notation);
}

// Ensure each chord has 1 and 1 only utf8 ltr forcer
export function render_chord(chord: string): string {
    return '\u202D' + display_chord(chord);
}

function decode_chord_text(value: string): string {
    return value
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#0*39;|&#x0*27;|&apos;/gi, "'")
        .replace(/&nbsp;/g, '\u00a0')
        .replace(/&amp;/g, '&');
}

function escape_chord_text(value: string): string {
    return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// Format chords inside a songxml string for display without needing a DOM pass.
// Used by the presentation preview and cast display, which render directly from
// songxml HTML rather than going through SongXMLDisplay's render_chords().
export function format_songxml_chords(songxml: string, use_solfege?: boolean, use_h_notation?: boolean): string {
    return songxml.replace(/(<chord\b[^>]*>)([\s\S]*?)(<\/chord>)/gi, (_match, open, content: string, close) => {
        const decoded = decode_chord_text(content);
        const formatted = decoded.replace(/\S+/g, (token) => display_chord(token, use_solfege, use_h_notation));
        return open + escape_chord_text(formatted) + close;
    });
}
