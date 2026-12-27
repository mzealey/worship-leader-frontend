import { DEFAULT_BIBLE_VERSION } from './bible-versions';

// Split a scripture metadata value into individual references. Semicolons,
// newlines and pipes separate references; a comma only starts a new reference
// when it is followed by a book name (so "John 3:16, 18" stays one reference).
// Rough shape of a scripture reference: an optional leading book number, a
// book name and a chapter number, optionally with verse/range parts.
const SCRIPTURE_REFERENCE_RE =
    /^[1-3]?\s*[A-Za-z\u00c0-\u024f\u0400-\u04ff\u0600-\u06ff][A-Za-z\u00c0-\u024f\u0400-\u04ff\u0600-\u06ff .'’-]*?\s+\d+(?::\d+(?:[-–]\d+)?)?(?:\s*,\s*\d+(?::\d+(?:[-–]\d+)?)?)*$/u;

function is_scripture_reference(value: string): boolean {
    return SCRIPTURE_REFERENCE_RE.test(value.trim());
}

export function parse_scripture_references(value: string): string[] {
    if (!value) return [];
    return value
        .replace(/\u00a0/g, ' ')
        .split(/[;\n\r|]+/)
        .flatMap((part) => part.split(/,\s*(?=[1-3]?\s*[A-Za-z\u00c0-\u024f\u0400-\u04ff\u0600-\u06ff])/))
        .map((part) => part.trim().replace(/[\s,;]+$/, ''))
        .filter((part) => part.length > 0 && is_scripture_reference(part));
}

export function scripture_reference_url(reference: string, version: string = DEFAULT_BIBLE_VERSION): string {
    const normalized_version = version.trim() || DEFAULT_BIBLE_VERSION;
    return `https://www.biblegateway.com/passage/?search=${encodeURIComponent(reference)}&version=${encodeURIComponent(normalized_version)}`;
}
