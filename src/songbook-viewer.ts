import { t } from '@lingui/core/macro';
import * as Comlink from 'comlink';
import { lang_name, lang_setup } from './i18n';
import { locale_dir } from './i18n/locales';
import { song_info_label } from './i18n/messages';
import { i18n } from './i18n/runtime';

import { handlePrint } from './print-util';
import type { Song, SongShortData } from './song';
import { load_song_languages } from './song-languages';
import './songbook-viewer.scss';
import { format_html_chords, render_chord, songxml_to_divs, split_songxml_chords } from './songxml-util';
import { is_rtl, is_vertical } from './util';

export type PaperSize = 'a4' | 'a5';
export const SONGBOOK_FONT_SIZE_MIN = 8;
export const SONGBOOK_FONT_SIZE_MAX = 16;
export const SONGBOOK_FONT_SIZE_STEP = 1;
export const SONGBOOK_FONT_SIZE_DEFAULT = 10;
export type FontSize = number;
export const SONGBOOK_CHORD_SIZE_MIN = 50;
export const SONGBOOK_CHORD_SIZE_MAX = 200;
export const SONGBOOK_CHORD_SIZE_STEP = 10;
export const SONGBOOK_CHORD_SIZE_DEFAULT = 100;
export type Columns = 1 | 2 | 3 | 4;

export interface SongbookConfig {
    paperSize: PaperSize;
    fontSize: FontSize;
    chordFontSize: number;
    columns: Columns;
    twoside: boolean;
    wantChords: boolean;
    doubleSpace: boolean;
    includeFrontPage: boolean;
    includeCapo: boolean;
    includeTranslationSource: boolean;
    includeSources: boolean;
    includeTranslationSourceIndex: boolean;
    includeKeyIndex: boolean;
    includeAlbums: boolean;
    includeSrefs: boolean;
    includeAuthors: boolean;
    includeId: boolean;
    songbookLanguage: string;
    songbookSideBySide: string;
}
export interface SongbookData {
    songs: Song[];
    config: SongbookConfig;
    setName: string;
    otherSongs: SongShortData[]; // Related songs etc that shouldnt be in by default but may be needed for titles etc
    translationMap: Record<number, Song>; // For side-by-side translations, the map of original song ID to translation song
}

interface IndexEntry {
    id: number;
    title: string;
    songbookPosition: number;
    lang?: string;
}

interface LanguageIndex {
    language: string;
    languageName: string;
    entries: IndexEntry[];
}

interface KeyGroup {
    key: string;
    entries: IndexEntry[];
}

let currentData: SongbookData | null = null;

function setDirection(element: HTMLElement, lang?: string, isBlock = false): void {
    const text = element.textContent || '';
    const rtl = is_rtl(text);
    const vertical = is_vertical(text);

    element.dir = rtl ? 'rtl' : 'ltr';
    if (lang) element.lang = lang;

    if (isBlock && vertical) {
        element.classList.add('vertical-lr');
    }
}

function escapeHtml(text: string): string {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function getAuthors(song: Song): string[] {
    if (!song.info) return [];

    const authorTypes = ['words', 'music', 'wordsandmusic'];

    return song.info.filter((info) => authorTypes.includes(info.type)).map((info) => `${song_info_label(info.type)}: ${info.value}`);
}

function getSources(song: Song): string[] {
    if (!song.sources) return [];

    return song.sources.filter((source) => source.number > 0).map((source) => `${source.name} ${source.number}`);
}

function getAlbums(song: Song): string[] {
    if (!song.albums) return [];

    const albumLabel = t`Album`;
    return song.albums
        .filter((albumSong) => albumSong.album?.title)
        .map((albumSong) => {
            const title = albumSong.album.title;
            return albumSong.track ? `${albumLabel}: ${title} (${albumSong.track})` : `${albumLabel}: ${title}`;
        });
}

function getScriptureRefs(song: Song): string[] {
    if (!song.info) return [];

    const srefLabel = t`Scripture Reference`;
    return song.info.filter((info) => info.type === 'sref').map((info) => `${srefLabel}: ${info.value}`);
}

function getOriginalSong(song: Song): SongShortData | undefined {
    // Given a song, returns the original (translation source) song if it exists
    if (song.is_original) return;
    // IIRC this is likely flattened so includes all related songs
    const original_song_id = song.related_songs.find((s) => s.type === 'pri')?.id;
    if (!original_song_id) return;
    return currentData!.otherSongs.find((s) => s.id === original_song_id);
}

function getOriginalSongTitle(song: Song): string[] {
    const original_song = getOriginalSong(song);
    if (!original_song) return [];

    const sidebyside = currentData!.config.songbookSideBySide ? currentData!.translationMap[song.id] : undefined;
    if (sidebyside && sidebyside.id === original_song.id) return []; // Already shown as side-by-side so no need to repeat

    return [`${t`Translation of`}: ${original_song.title}`];
}

function renderSongMetadata(song: Song, config: SongbookConfig): HTMLElement | null {
    const metadataItems: string[] = [];

    if (config.includeAuthors) metadataItems.push(...getAuthors(song));
    if (config.includeSources) metadataItems.push(...getSources(song));
    if (config.includeAlbums) metadataItems.push(...getAlbums(song));
    if (config.includeSrefs) metadataItems.push(...getScriptureRefs(song));
    if (config.includeTranslationSource) metadataItems.push(...getOriginalSongTitle(song));
    if (config.includeCapo && song.songkey) metadataItems.push(`${t`Key`}: ${song.songkey}`);
    if (config.includeCapo && song.capo) metadataItems.push(`${t`Capo`}: ${song.capo}`);
    if (config.includeId) metadataItems.push(`${t`ID`}: i${song.id}`);

    if (metadataItems.length === 0) return null;

    const metadataDiv = document.createElement('div');
    metadataDiv.className = 'song-metadata';
    metadataDiv.innerHTML = metadataItems.map((item) => `<div class="metadata-item">${escapeHtml(item)}</div>`).join('');
    setDirection(metadataDiv, song.lang);

    return metadataDiv;
}

function renderSongContent(song: Song, config: SongbookConfig): HTMLElement {
    const songxmlDiv = document.createElement('div');
    const showChords = config.wantChords;
    songxmlDiv.className = `songxml ${showChords ? 'showchords' : ''}`;
    if (config.doubleSpace && showChords) {
        songxmlDiv.classList.add('double-space');
    }
    songxmlDiv.innerHTML = split_songxml_chords(songxml_to_divs(song.songxml, !showChords));
    setDirection(songxmlDiv, song.lang, true);
    return songxmlDiv;
}

function renderSongColumn(song: Song, index: number | null, config: SongbookConfig): HTMLElement {
    const column = document.createElement('div');
    column.className = 'song-column';

    const header = document.createElement('div');
    header.className = 'song-header';

    const title = document.createElement('p');
    title.className = 'song-title';
    title.innerHTML = index !== null ? `<span class="song-number">${index + 1}.</span> ${escapeHtml(song.title)}` : escapeHtml(song.title);
    setDirection(title, song.lang);
    header.appendChild(title);

    for (const alt of song.alternative_titles) {
        const altTitle = document.createElement('p');
        altTitle.className = 'song-alttitle';
        altTitle.innerHTML = escapeHtml(alt);
        setDirection(altTitle, song.lang);
        header.appendChild(altTitle);
    }

    const metadata = renderSongMetadata(song, config);
    if (metadata) {
        header.appendChild(metadata);
    }

    column.appendChild(header);
    column.appendChild(renderSongContent(song, config));

    return column;
}

function renderSong(song: Song, index: number, config: SongbookConfig): HTMLElement {
    const sidebyside = config.songbookSideBySide ? currentData!.translationMap[song.id] : undefined;

    const div = document.createElement('div');
    div.className = 'song';
    div.id = `song-${song.id}`;
    div.dataset.id = String(song.id);

    if (sidebyside) {
        div.classList.add('song-sidebyside');
        div.appendChild(renderSongColumn(song, index, config));
        div.appendChild(renderSongColumn(sidebyside, index, config));
    } else {
        div.appendChild(renderSongColumn(song, index, config));
    }

    return div;
}

function markSectionsWithChords(): void {
    document.querySelectorAll('.chord-inner').forEach((inner) => {
        const chord = inner.parentElement!;
        const section = chord.closest('.bridge, .chorus, .verse, .prechorus');
        if (section) section.classList.add('has-chords');
        if (inner.textContent) inner.textContent = render_chord(inner.textContent);
    });
}

function applyConfigStyles(config: SongbookConfig): void {
    const root = document.documentElement;
    const chordFontSize = Number.isFinite(config.chordFontSize) ? config.chordFontSize : SONGBOOK_CHORD_SIZE_DEFAULT;
    root.style.setProperty('--songbook-font-size', `${config.fontSize}pt`);
    root.style.setProperty('--songbook-chord-size', `${chordFontSize * 0.8}%`);
    root.style.setProperty('--songbook-columns', String(config.columns));

    document.body.classList.remove('paper-a4', 'paper-a5');
    document.body.classList.add(`paper-${config.paperSize}`);

    document.body.classList.toggle('twoside', config.twoside);
}

function renderFrontPage(setName: string, config: SongbookConfig): HTMLElement {
    const page = document.createElement('div');
    page.className = 'page-group front-page';

    // A4 and A5 have different aspect ratios - we simulate the page dimensions
    // A4: 210mm x 297mm, A5: 148mm x 210mm
    if (config.paperSize === 'a5') {
        page.classList.add('paper-a5');
    }

    const titleWrapper = document.createElement('div');
    titleWrapper.className = 'front-page-title-wrapper';

    const title = document.createElement('h1');
    title.className = 'front-page-title';
    title.textContent = setName;
    setDirection(title);

    titleWrapper.appendChild(title);
    page.appendChild(titleWrapper);

    return page;
}

function getIndexSeparator(lang?: string): string {
    const text = lang ? lang_name(lang) : '';
    return is_rtl(text) ? '\u060C ' : ', ';
}

function buildMainIndex(songs: Song[], config: SongbookConfig): LanguageIndex[] {
    const languageGroups = new Map<string, IndexEntry[]>();

    songs.forEach((song, idx) => {
        if (!song.songxml) return;

        const lang = song.lang;
        if (!languageGroups.has(lang)) languageGroups.set(lang, []);

        [...song.alternative_titles, song.title]
            .filter((title) => !!title)
            .forEach((title) => {
                languageGroups.get(lang)!.push({
                    id: song.id,
                    title,
                    songbookPosition: idx,
                    lang,
                });
            });

        // If translations are also included. add them to an index also
        const tsong = config.songbookSideBySide ? currentData!.translationMap[song.id] : undefined;
        if (tsong) {
            const tlang = tsong.lang;
            if (!languageGroups.has(tlang)) languageGroups.set(tlang, []);

            [...tsong.alternative_titles, tsong.title]
                .filter((title) => !!title)
                .forEach((title) => {
                    languageGroups.get(tlang)!.push({
                        id: song.id,
                        title,
                        songbookPosition: idx,
                        lang: tlang,
                    });
                });
        }
    });

    const indexes: LanguageIndex[] = [];
    for (const [lang, entries] of languageGroups) {
        entries.sort((a, b) => a.title.localeCompare(b.title, lang));
        indexes.push({
            language: lang,
            languageName: lang_name(lang),
            entries,
        });
    }

    indexes.sort((a, b) => a.languageName.localeCompare(b.languageName));
    return indexes;
}

function buildKeyIndex(songs: Song[]): KeyGroup[] {
    const keyGroups = new Map<string, IndexEntry[]>();

    songs.forEach((song, idx) => {
        if (!song.songxml || !song.songkey) return;
        const key = song.songkey;
        if (!keyGroups.has(key)) keyGroups.set(key, []);

        [...song.alternative_titles, song.title]
            .filter((title) => !!title)
            .forEach((title) => {
                keyGroups.get(key)!.push({
                    id: song.id,
                    title: title,
                    songbookPosition: idx,
                    lang: song.lang,
                });
            });
    });

    const groups: KeyGroup[] = [];
    for (const [key, entries] of keyGroups) {
        entries.sort((a, b) => a.title.localeCompare(b.title));
        groups.push({ key, entries });
    }

    groups.sort((a, b) => a.key.localeCompare(b.key));
    return groups;
}

function buildTranslationSourceIndex(songs: Song[]): IndexEntry[] {
    const entries: IndexEntry[] = [];

    songs.forEach((song, idx) => {
        const original_song = getOriginalSong(song);
        if (!original_song) return;

        [...original_song.alternative_titles, original_song.title]
            .filter((title) => !!title)
            .forEach((title) => {
                entries.push({
                    id: song.id,
                    title,
                    songbookPosition: idx,
                    lang: original_song.lang,
                });
            });
    });

    entries.sort((a, b) => a.title.localeCompare(b.title));
    return entries;
}

function renderIndexEntry(entry: IndexEntry): HTMLElement {
    const item = document.createElement('li');
    item.className = 'index-entry';
    const separator = getIndexSeparator(entry.lang);
    item.innerHTML = `<a href="#song-${entry.id}">${escapeHtml(entry.title)}${separator}${entry.songbookPosition + 1}</a>`;
    setDirection(item, entry.lang);
    return item;
}

function renderMainIndex(songs: Song[], config: SongbookConfig): HTMLElement {
    const indexes = buildMainIndex(songs, config);
    const container = document.createElement('div');
    container.className = 'page-group index-section main-index';

    for (const langIndex of indexes) {
        const section = document.createElement('div');
        section.className = 'index-language-section';

        const header = document.createElement('h2');
        header.className = 'index-header';
        const indexLabel = t`Index`;
        header.textContent = `${langIndex.languageName} ${indexLabel}`;
        setDirection(header, langIndex.language);
        section.appendChild(header);

        const list = document.createElement('ul');
        list.className = 'index-list';
        setDirection(list, langIndex.language);

        for (const entry of langIndex.entries) {
            list.appendChild(renderIndexEntry(entry));
        }

        section.appendChild(list);
        container.appendChild(section);
    }

    return container;
}

function renderKeyIndex(songs: Song[]): HTMLElement {
    const groups = buildKeyIndex(songs);
    const container = document.createElement('div');
    container.className = 'page-group index-section key-index';

    const mainHeader = document.createElement('h2');
    mainHeader.className = 'index-header';
    mainHeader.textContent = t`Index of Song Keys`;
    container.appendChild(mainHeader);

    for (const group of groups) {
        const section = document.createElement('div');
        section.className = 'index-key-section';

        const keyHeader = document.createElement('h3');
        keyHeader.className = 'index-subheader';
        keyHeader.textContent = group.key;
        section.appendChild(keyHeader);

        const list = document.createElement('ul');
        list.className = 'index-list';

        for (const entry of group.entries) {
            list.appendChild(renderIndexEntry(entry));
        }

        section.appendChild(list);
        container.appendChild(section);
    }

    return container;
}

function renderTranslationSourceIndex(songs: Song[]): HTMLElement {
    const entries = buildTranslationSourceIndex(songs);
    const container = document.createElement('div');
    container.className = 'page-group index-section translation-source-index';

    const header = document.createElement('h2');
    header.className = 'index-header';
    header.textContent = t`Include Index of Translation Source Songs`;
    container.appendChild(header);

    const list = document.createElement('ul');
    list.className = 'index-list';

    for (const entry of entries) {
        list.appendChild(renderIndexEntry(entry));
    }

    container.appendChild(list);
    return container;
}

let currentLanguage = '';

async function renderSongbook(data: SongbookData): Promise<void> {
    const songbookEl = document.getElementById('songbook');

    if (!songbookEl) return;

    load_song_languages(true);

    if (data.config.songbookLanguage && data.config.songbookLanguage !== currentLanguage) {
        await lang_setup(data.config.songbookLanguage);
        currentLanguage = data.config.songbookLanguage;
        document.body.dir = locale_dir(i18n.locale);
        document.body.lang = currentLanguage;

        // Update print button text with new language
        const printBtn = document.getElementById('print-btn');
        if (printBtn) {
            printBtn.textContent = t`Print`;
        }
    }

    currentData = data;
    songbookEl.innerHTML = '';

    applyConfigStyles(data.config);

    if (data.config.includeFrontPage && data.setName) {
        songbookEl.appendChild(renderFrontPage(data.setName, data.config));
    }

    songbookEl.appendChild(renderMainIndex(data.songs, data.config));

    const songSection = document.createElement('div');
    songSection.className = 'page-group songs';
    songbookEl.appendChild(songSection);

    data.songs.forEach((song, i) => {
        if (song.songxml) {
            songSection.appendChild(renderSong(song, i, data.config));
        }
    });

    if (data.config.includeKeyIndex) {
        songbookEl.appendChild(renderKeyIndex(data.songs));
    }

    if (data.config.includeTranslationSourceIndex) {
        songbookEl.appendChild(renderTranslationSourceIndex(data.songs));
    }

    markSectionsWithChords();

    setTimeout(() => {
        document.querySelectorAll('.songxml.showchords').forEach((el) => {
            format_html_chords(el as HTMLElement);
        });
    }, 50);

    document.getElementById('loading')!.style.display = 'none';
}

async function updateConfig(config: SongbookConfig): Promise<void> {
    if (currentData) {
        currentData.config = config;
        await renderSongbook(currentData);
    }
}

export const songbookViewerApi = {
    async setSongbookData(data: SongbookData): Promise<void> {
        await renderSongbook(data);
    },

    async updateConfig(config: SongbookConfig): Promise<void> {
        await updateConfig(config);
    },

    ping(): string {
        return 'pong';
    },
};

export type SongbookViewerApi = typeof songbookViewerApi;

function setupPrintButton(): void {
    const printBtn = document.getElementById('print-btn');
    if (printBtn) {
        // Localize the button text
        printBtn.textContent = t`Print`;

        // Add click handler
        printBtn.addEventListener('click', () => {
            handlePrint();
        });
    }
}

function init(): void {
    // Expose API for both popup window (window.opener) and iframe (window.parent) scenarios
    if (window.opener) {
        Comlink.expose(songbookViewerApi, Comlink.windowEndpoint(window.opener));
    } else if (window.parent && window.parent !== window) {
        Comlink.expose(songbookViewerApi, Comlink.windowEndpoint(window.parent));
    }

    (window as unknown as { songbookViewerApi: typeof songbookViewerApi }).songbookViewerApi = songbookViewerApi;

    setupPrintButton();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
