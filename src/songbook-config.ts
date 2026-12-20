import type { Song, SongShortData } from './song';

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

export interface SongbookViewerApi {
    setSongbookData(data: SongbookData): Promise<void>;
    updateConfig(config: SongbookConfig): Promise<void>;
    ping(): string;
    print(): void;
}
