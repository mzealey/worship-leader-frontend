import type { Album, Song, SongFile } from './song';

/**
 * A "quality MP3" is a recording of the sung song (not an instrumental,
 * backing track or promo) at good or professional quality.
 */
export function is_quality_mp3(file: { type?: unknown; quality?: unknown } | null | undefined): boolean {
    return !!file && file.type === 'mp3' && (file.quality === 'good' || file.quality === 'professional');
}

export function has_quality_mp3_file(files: unknown): boolean {
    if (!Array.isArray(files)) return false;
    return files.some((file) => is_quality_mp3(file as { type?: unknown; quality?: unknown }));
}

// All playable word MP3 recordings for a song, best quality first.
export function get_mp3_files(song: Song): SongFile[] {
    const files = Array.isArray(song.files) ? song.files.filter((file) => file && file.type === 'mp3') : [];
    const rank = (quality: unknown) => {
        if (quality === 'professional') return 0;
        if (quality === 'good') return 1;
        if (quality === 'medium') return 2;
        if (quality === 'poor') return 3;
        return 4;
    };
    return [...files].sort((a, b) => rank(a.quality) - rank(b.quality) || (a.id ?? 0) - (b.id ?? 0));
}

// Automatically choose the first available qualifying MP3, falling back to
// any regular mp3 recording if a song was opened directly.
export function get_default_mp3_file(song: Song): SongFile | undefined {
    const files = get_mp3_files(song);
    return files.find((file) => is_quality_mp3(file)) ?? files[0];
}

export function get_default_mp3_file_by_id(song: Song, file_id?: number): SongFile | undefined {
    if (file_id !== undefined) {
        const explicit = get_mp3_files(song).find((file) => file.id === file_id);
        if (explicit) return explicit;
    }
    return get_default_mp3_file(song);
}

export function get_album_image(song: Song): string | undefined {
    const albums: Array<{ album?: Album }> | undefined = song.albums;
    return (albums || []).map((entry) => entry?.album?.image_path).find((path) => !!path);
}

export function song_has_quality_mp3s(song: { has_quality_mp3s?: number; files?: unknown }): boolean {
    if (typeof song.has_quality_mp3s === 'number') return !!song.has_quality_mp3s;
    return has_quality_mp3_file(song.files);
}
