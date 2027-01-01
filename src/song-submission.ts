import { t } from '@lingui/core/macro';
import { get_browser_languages } from './app-feedback';
import { API_HOST, APP_VERSION, get_client_type, get_uuid } from './globals';
import { useAppLang } from './i18n';
import type { SongSubmissionAttribution, SongSubmissionFormat } from './song-submission-validation';

/**
 * API contract (see docs/song-submission-api.md):
 *
 * POST /api/app/v2/song_submission
 * multipart/form-data with the song details, optional file uploads and video
 * links. The backend will create a submission for review and notify the admins.
 */
export const SONG_SUBMISSION_ENDPOINT = '/api/app/v2/song_submission';
export const SONG_FILE_FIELD = 'files';
export const MAX_UPLOAD_FILES = 20;
export const MAX_UPLOAD_FILE_SIZE = 50 * 1024 * 1024;

// File extensions accepted by the editor's file upload endpoint
// (Songs::Controller::API::Edit::file_upload), plus .jpeg for phone photos.
export const ACCEPTED_UPLOAD_EXTENSIONS = [
    'mp3',
    'm4a',
    'aiff',
    'mp4',
    'aac',
    '3gpp',
    'wma',
    'wav',
    'mpg',
    'mpeg',
    'ogg',
    'qta',
    'xml',
    'sib',
    'mscz',
    'mscx',
    'mus',
    'abc',
    'cap',
    'musicxml',
    'mxl',
    'nwc',
    'pdf',
    'png',
    'jpg',
    'jpeg',
];

export interface SongSubmissionPayload {
    song_id?: number;
    email: string;
    title: string;
    alternative_titles: string[];
    language_code?: string;
    new_language_name?: string;
    format: SongSubmissionFormat;
    content: string;
    attributions: SongSubmissionAttribution[];
    other_info: string;
    files: File[];
    video_links: string[];
    copyright_confirmed: boolean;
}

function json_field(value: unknown): string {
    return JSON.stringify(value);
}

export interface UploadSelectionResult {
    accepted: File[];
    errors: string[];
}

export function validate_upload_files(files: File[], existing_files: File[] = []): UploadSelectionResult {
    const accepted: File[] = [];
    const errors: string[] = [];
    const all_files = [...existing_files];

    for (const file of files) {
        const extension = file.name.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1];
        if (!extension || !ACCEPTED_UPLOAD_EXTENSIONS.includes(extension)) {
            errors.push(t`Unsupported file type: ${file.name}`);
            continue;
        }
        if (file.size > MAX_UPLOAD_FILE_SIZE) {
            errors.push(t`${file.name} is too large (maximum 50 MB)`);
            continue;
        }
        if (all_files.length >= MAX_UPLOAD_FILES) {
            errors.push(t`You can upload up to 20 files.`);
            break;
        }
        if (all_files.some((existing) => existing.name === file.name && existing.size === file.size && existing.lastModified === file.lastModified)) {
            continue;
        }
        all_files.push(file);
        accepted.push(file);
    }
    return { accepted, errors };
}

export function build_song_submission_form_data(payload: SongSubmissionPayload): FormData {
    const form_data = new FormData();

    if (payload.song_id !== undefined) form_data.append('song_id', String(payload.song_id));
    form_data.append('email', payload.email.trim());
    form_data.append('title', payload.title.trim());
    form_data.append('alternative_titles', json_field(payload.alternative_titles.map((title) => title.trim()).filter((title) => title.length > 0)));
    if (payload.language_code) form_data.append('language', payload.language_code);
    if (payload.new_language_name?.trim()) form_data.append('new_language_name', payload.new_language_name.trim());
    form_data.append('format', payload.format);
    form_data.append('content', payload.content);
    form_data.append(
        'attributions',
        json_field(payload.attributions.map((item) => ({ type: item.type, value: item.value.trim() })).filter((item) => item.value.length > 0)),
    );
    form_data.append('other_info', payload.other_info.trim());
    for (const file of payload.files) {
        form_data.append(SONG_FILE_FIELD, file, file.name);
    }
    form_data.append('video_links', json_field(payload.video_links.map((url) => url.trim()).filter((url) => url.length > 0)));
    form_data.append('copyright_confirmed', payload.files.length > 0 && payload.copyright_confirmed ? 'true' : 'false');
    form_data.append('uuid', get_uuid());
    form_data.append('client_type', get_client_type());
    form_data.append('app_version', APP_VERSION);
    form_data.append('ui_language', useAppLang.getState().appLang ?? '');
    form_data.append('browser_languages', json_field(get_browser_languages()));

    return form_data;
}

function error_message(body: unknown, status: number): string {
    if (body && typeof body === 'object') {
        const record = body as Record<string, unknown>;
        if (typeof record.error === 'string' && record.error.trim()) return record.error;
        if (typeof record.detail === 'string' && record.detail.trim()) return record.detail;
    }
    return `HTTP ${status}`;
}

export async function submit_song_submission(payload: SongSubmissionPayload): Promise<void> {
    const response = await window.fetch(`${API_HOST}${SONG_SUBMISSION_ENDPOINT}`, {
        method: 'POST',
        body: build_song_submission_form_data(payload),
    });

    let body: unknown;
    try {
        body = await response.json();
    } catch {
        body = undefined;
    }

    if (!response.ok) {
        throw new Error(error_message(body, response.status));
    }
    if (body && typeof body === 'object' && (body as Record<string, unknown>).success === false) {
        throw new Error(error_message(body, response.status));
    }
}
