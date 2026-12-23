import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
    get_album_image,
    get_default_mp3_file,
    get_default_mp3_file_by_id,
    get_mp3_files,
    has_quality_mp3_file,
    is_quality_mp3,
    song_has_quality_mp3s,
} from '../src/quality-mp3';
import type { Song, SongFile } from '../src/song';

function file(overrides: Partial<SongFile> & { quality?: string; type?: string; id?: number; path?: string } = {}): SongFile {
    return {
        id: overrides.id ?? 1,
        type: overrides.type ?? 'mp3',
        path: overrides.path ?? '/song.mp3',
        quality: overrides.quality ?? 'medium',
        ...overrides,
    } as SongFile;
}

function song(files: SongFile[], albums: any[] = []): Song {
    return { files, albums } as unknown as Song;
}

describe('quality-mp3 helpers', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('only treats good/professional exact mp3 files as quality recordings', () => {
        expect(is_quality_mp3({ type: 'mp3', quality: 'good' })).toBe(true);
        expect(is_quality_mp3({ type: 'mp3', quality: 'professional' })).toBe(true);
        expect(is_quality_mp3({ type: 'mp3', quality: 'medium' })).toBe(false);
        expect(is_quality_mp3({ type: 'mp3', quality: 'poor' })).toBe(false);
        expect(is_quality_mp3({ type: 'instmp3', quality: 'professional' })).toBe(false);
        expect(is_quality_mp3({ type: 'backmp3', quality: 'good' })).toBe(false);
        expect(is_quality_mp3({ type: 'promomp3', quality: 'good' })).toBe(false);
        expect(is_quality_mp3({ type: 'audio/mp3', quality: 'good' })).toBe(false);
        expect(is_quality_mp3(null)).toBe(false);
    });

    it('detects quality mp3 files in imported song file arrays', () => {
        expect(has_quality_mp3_file([{ type: 'mp3', quality: 'good' }])).toBe(true);
        expect(
            has_quality_mp3_file([
                { type: 'mp3', quality: 'poor' },
                { type: 'instmp3', quality: 'professional' },
            ]),
        ).toBe(false);
        expect(has_quality_mp3_file('not-an-array')).toBe(false);
    });

    it('returns word mp3 files best quality first and excludes other audio types', () => {
        const files = [
            file({ id: 1, quality: 'poor' }),
            file({ id: 2, quality: 'good' }),
            file({ id: 3, quality: 'professional' }),
            file({ id: 4, quality: 'medium' }),
            file({ id: 5, type: 'instmp3', quality: 'professional' }),
            file({ id: 6, type: 'promomp3', quality: 'good' }),
        ];

        const result = get_mp3_files(song(files));
        expect(result.map((entry) => entry.id)).toEqual([3, 2, 4, 1]);
        expect(get_default_mp3_file(song(files))?.id).toBe(3);
        expect(get_default_mp3_file_by_id(song(files), 4)?.id).toBe(4);
        expect(get_default_mp3_file_by_id(song(files), 999)?.id).toBe(3);
    });

    it('falls back to the first regular mp3 when none have good quality', () => {
        const files = [file({ id: 8, quality: 'medium' }), file({ id: 9, quality: 'poor' })];
        expect(get_default_mp3_file(song(files))?.id).toBe(8);
        expect(get_default_mp3_file(song([file({ id: 10, type: 'instmp3', quality: 'professional' })]))).toBeUndefined();
    });

    it('returns the first available album image', () => {
        const result = song(
            [],
            [
                { album: { id: 1, title: 'No image' } },
                { album: { id: 2, title: 'Has image', image_path: 'kapak/img.jpg' } },
                { album: { id: 3, title: 'Later', image_path: 'kapak/later.jpg' } },
            ],
        );
        expect(get_album_image(result)).toBe('kapak/img.jpg');
        expect(get_album_image(song([]))).toBeUndefined();
        expect(get_album_image(song([], [{}, { album: { id: 4, title: 'Empty image', image_path: '' } }]))).toBeUndefined();
    });

    it('handles songs without a files array', () => {
        expect(get_mp3_files({} as Song)).toEqual([]);
        expect(get_default_mp3_file({} as Song)).toBeUndefined();
        expect(get_default_mp3_file_by_id({ files: undefined } as unknown as Song, 4)).toBeUndefined();
    });

    it('prefers the has_quality_mp3s flag and falls back to inspecting files', () => {
        expect(song_has_quality_mp3s({ has_quality_mp3s: 1, files: [] })).toBe(true);
        expect(song_has_quality_mp3s({ has_quality_mp3s: 0, files: [file({ quality: 'professional' })] as any })).toBe(false);
        expect(song_has_quality_mp3s({ files: [file({ quality: 'professional' })] } as any)).toBe(true);
        expect(song_has_quality_mp3s({ files: [file({ quality: 'poor' })] } as any)).toBe(false);
    });
});
