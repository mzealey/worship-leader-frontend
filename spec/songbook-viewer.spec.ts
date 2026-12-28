import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const formatHtmlChords = vi.fn();
const handlePrint = vi.fn();

function song(overrides: Record<string, unknown> = {}): any {
    return {
        id: 1,
        title: 'Amazing Grace',
        alternative_titles: [],
        lang: 'en',
        songxml: '<song><verse><chord>G</chord>Amazing grace</verse></song>',
        info: [],
        sources: [],
        albums: [],
        related_songs: [],
        is_original: false,
        songkey: '',
        capo: 0,
        ...overrides,
    };
}

function config(overrides: Record<string, unknown> = {}): any {
    return {
        paperSize: 'a4',
        fontSize: 12,
        chordFontSize: 100,
        columns: 2,
        twoside: false,
        wantChords: true,
        doubleSpace: true,
        includeFrontPage: true,
        includeCapo: true,
        includeTranslationSource: true,
        includeSources: true,
        includeTranslationSourceIndex: true,
        includeKeyIndex: true,
        includeAlbums: true,
        includeSrefs: true,
        includeAuthors: true,
        includeId: true,
        songbookLanguage: 'en',
        songbookSideBySide: '',
        ...overrides,
    };
}

describe('songbook viewer', () => {
    let songbookViewerApi: typeof import('../src/songbook-viewer').songbookViewerApi;

    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        document.body.innerHTML = '<div id="songbook"></div><div id="loading">Loading</div><div class="chord-inner">G</div>';
        document.body.className = '';
        document.documentElement.removeAttribute('style');

        vi.doMock('../src/song-languages', () => ({
            load_song_languages: vi.fn(),
            song_language_translations: vi.fn(() => ({})),
        }));
        vi.doMock('../src/print-util', () => ({
            handlePrint,
        }));
        vi.doMock('../src/songxml-util', () => ({
            songxml_to_divs: vi.fn(
                (xml: string, noChords: boolean) =>
                    `<div class="verse"><span class="chord"><span class="chord-inner">G</span></span>${xml.includes('ᠮ') ? 'ᠮᠣᠩᠭᠣᠯ' : noChords ? 'no chords' : 'chords'}</div>`,
            ),
            split_songxml_chords: vi.fn((html: string) => html),
            format_html_chords: formatHtmlChords,
            render_chord: vi.fn((chord: string) => `<b>${chord}</b>`),
        }));

        const mod = await import('../src/songbook-viewer');
        songbookViewerApi = mod.songbookViewerApi;
    });

    afterEach(async () => {
        // Allow the deferred chord layout pass scheduled by renderSongbook to
        // run before the jsdom environment is torn down.
        await new Promise((resolve) => setTimeout(resolve, 60));
        vi.useRealTimers();
    });

    it('renders a full songbook with metadata, indexes, side-by-side translations, and RTL/vertical text', async () => {
        const original = song({
            id: 10,
            title: 'Original',
            alternative_titles: ['Alt Original'],
            lang: 'ar',
            songkey: 'G',
            capo: 2,
            info: [
                { type: 'words', value: 'Writer' },
                { type: 'music', value: 'Composer' },
                { type: 'wordsandmusic', value: 'Both' },
                { type: 'sref', value: 'John 3:16' },
                { type: 'other', value: 'Ignored' },
            ],
            sources: [
                { name: 'Hymnal', number: 12 },
                { name: 'No Number', number: 0 },
            ],
            albums: [
                { album: { title: 'Album A' }, track: 3 },
                { album: { title: 'Album B' }, track: 0 },
                { album: { title: '' }, track: 1 },
            ],
        });
        const translated = song({
            id: 11,
            title: 'Translated',
            lang: 'ar',
            related_songs: [{ type: 'pri', id: 10 }],
            info: undefined,
            sources: undefined,
            albums: undefined,
        });
        const unrelatedTranslation = song({
            id: 12,
            title: 'Other Translation',
            lang: 'ar',
            related_songs: [{ type: 'pri', id: 10 }],
        });
        const vertical = song({
            id: 13,
            title: 'ᠮᠣᠩᠭᠣᠯ',
            songxml: '<song><verse>ᠮᠣᠩᠭᠣᠯ</verse></song>',
            lang: 'mn',
            alternative_titles: ['', 'Vertical Alt'],
        });

        await songbookViewerApi.setSongbookData({
            setName: 'Test Songbook',
            config: config({ songbookSideBySide: '1' }),
            songs: [original, translated, unrelatedTranslation, vertical],
            otherSongs: [original],
            translationMap: { 11: original },
        });

        await new Promise((resolve) => setTimeout(resolve, 60));

        expect(songbookViewerApi.ping()).toBe('pong');
        expect((window as any).songbookViewerApi).toBe(songbookViewerApi);
        expect(document.body.classList.contains('paper-a4')).toBe(true);
        expect(document.body.classList.contains('twoside')).toBe(false);
        expect(document.documentElement.style.getPropertyValue('--songbook-font-size')).toBe('12pt');
        expect(document.documentElement.style.getPropertyValue('--songbook-chord-size')).toBe('80%');
        expect(document.getElementById('loading')!.style.display).toBe('none');

        const songbook = document.getElementById('songbook')!;
        expect(songbook.querySelector('.front-page-title')!.textContent).toBe('Test Songbook');
        expect(songbook.querySelectorAll('.song-column').length).toBeGreaterThanOrEqual(5);
        expect(songbook.querySelector('.song-sidebyside')).not.toBeNull();
        expect(songbook.textContent).toContain('Words: Writer');
        expect(songbook.textContent).toContain('Music: Composer');
        expect(songbook.textContent).toContain('Words and Music: Both');
        expect(songbook.textContent).toContain('Scripture Reference: John 3:16');
        expect(songbook.textContent).toContain('Hymnal 12');
        expect(songbook.textContent).toContain('Album: Album A (3)');
        expect(songbook.textContent).toContain('Album: Album B');
        expect(songbook.textContent).toContain('Capo: 2');
        expect(songbook.textContent).toContain('ID: i10');
        expect(songbook.textContent).toContain('Vertical Alt');
        expect(songbook.querySelector('.vertical-lr')).not.toBeNull();
        expect(songbook.querySelector('#song-13')).toHaveClass('vertical-song');
        expect(songbook.querySelector('#song-10')).not.toHaveClass('vertical-song');
        expect(songbook.textContent).toContain('العربية Index');
        expect(songbook.textContent).toContain('Монгол Index');
        expect(songbook.textContent).toContain('Index of Song Keys');
        expect(songbook.textContent).toContain('Include Index of Translation Source Songs');
        expect(songbook.querySelector('.translation-source-index a')!.textContent).toContain('Alt Original');
        expect(songbook.querySelector('.index-entry a')!.getAttribute('href')).toMatch(/#song-/);
        expect(document.querySelector('.verse')!.classList.contains('has-chords')).toBe(true);
        expect(document.querySelector('.chord-inner')!.textContent).toBe('<b>G</b>');
        expect(formatHtmlChords).toHaveBeenCalled();

        songbookViewerApi.print();
        expect(handlePrint).toHaveBeenCalled();
    });

    it('updates config, handles missing metadata and no front page, and supports a5 paper', async () => {
        const minimal = song({
            id: 20,
            title: 'Minimal',
            lang: 'en',
            alternative_titles: [],
            songkey: '',
            info: undefined,
            sources: undefined,
            albums: undefined,
            related_songs: [{ type: 'sec', id: 99 }],
        });
        await songbookViewerApi.setSongbookData({
            setName: '',
            config: config({
                paperSize: 'a5',
                fontSize: 10,
                chordFontSize: 150,
                columns: 1,
                twoside: true,
                wantChords: false,
                doubleSpace: false,
                includeFrontPage: false,
                includeCapo: false,
                includeTranslationSource: false,
                includeSources: false,
                includeTranslationSourceIndex: false,
                includeKeyIndex: false,
                includeAlbums: false,
                includeSrefs: false,
                includeAuthors: false,
                includeId: false,
                songbookLanguage: 'ar',
            }),
            songs: [minimal],
            otherSongs: [],
            translationMap: {},
        });

        expect(document.body.classList.contains('paper-a5')).toBe(true);
        expect(document.body.classList.contains('twoside')).toBe(true);
        expect(document.documentElement.style.getPropertyValue('--songbook-chord-size')).toBe('120%');
        expect(document.body.dir).toBe('rtl');
        expect(document.querySelector('.front-page')).toBeNull();
        expect(document.querySelector('.song-metadata')).toBeNull();
        expect(document.querySelector('.songxml')!.className).not.toContain('showchords');
        expect(document.querySelector('.songxml')!.className).not.toContain('double-space');

        await songbookViewerApi.updateConfig(config({ wantChords: false, columns: 3, includeKeyIndex: false }));
        expect(document.documentElement.style.getPropertyValue('--songbook-columns')).toBe('3');
    });

    it('does nothing without a songbook element', async () => {
        document.body.innerHTML = '';
        await expect(
            songbookViewerApi.setSongbookData({
                setName: 'Missing',
                config: config(),
                songs: [],
                otherSongs: [],
                translationMap: {},
            }),
        ).resolves.toBeUndefined();
    });
});
