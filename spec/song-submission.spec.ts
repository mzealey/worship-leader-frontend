import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { validate_upload_files, type SongSubmissionPayload } from '../src/song-submission';
import { validate_song_content, validate_song_submission, type SongSubmissionValidationInput } from '../src/song-submission-validation';

const CHORDS_SONG = `G        C        G
Amazing grace how sweet the sound
G          C      G
That saved a wretch like me`;

const OPENSONG_SONG = `[V1]
.G   C     G
 Amazing grace how sweet the sound
`;

const ELVANTO_SONG = `[Verse 1]
[G]Amazing grace how [C]sweet the [G]sound`;

function valid_input(overrides: Partial<SongSubmissionValidationInput> = {}): SongSubmissionValidationInput {
    return {
        email: 'user@example.com',
        title: 'Amazing Grace',
        alternative_titles: [],
        language_code: 'en',
        new_language_name: '',
        format: 'chords',
        content: CHORDS_SONG,
        attributions: [{ type: 'wordsandmusic', value: 'John Newton' }],
        other_info: '',
        video_links: [],
        upload_count: 0,
        copyright_confirmed: false,
        ...overrides,
    };
}

function upload_file(name = 'recording.mp3', size = 1024, type = 'audio/mpeg'): File {
    const file = new File(['data'], name, { type });
    Object.defineProperty(file, 'size', { value: size });
    return file;
}

describe('song content validation', () => {
    it('validates chords format songs with lyrics', () => {
        const result = validate_song_content('chords', CHORDS_SONG);
        expect(result).toEqual({ errors: [], warnings: [] });
    });

    it('rejects empty, chord-only and very short chords content', () => {
        expect(validate_song_content('chords', '   ').errors).toContain('Enter the song lyrics');
        expect(validate_song_content('chords', 'G  C  D\nG  C  G').errors).toContain('The song needs lyrics, not just chord symbols.');
        expect(validate_song_content('chords', 'G\nAmen').errors).toContain('The song lyrics look too short. Check that you have pasted the whole song.');
    });

    it('warns when chords content looks like another format', () => {
        expect(validate_song_content('chords', OPENSONG_SONG).warnings[0]).toContain('OpenSong format');
        expect(validate_song_content('chords', ELVANTO_SONG).warnings[0]).toContain('Elvanto format');
    });

    it('validates OpenSong songs', () => {
        expect(validate_song_content('opensong', OPENSONG_SONG)).toEqual({ errors: [], warnings: [] });

        const no_indent = validate_song_content('opensong', '[V1]\n.G C\nAmazing grace how sweet the sound');
        expect(no_indent.errors).toContain('In OpenSong format, lyric lines must start with a space and chord lines with a dot (.).');

        const chord_only = validate_song_content('opensong', '[V1]\n.G  C  G');
        expect(chord_only.errors).toContain('The song needs lyrics, not just chord symbols.');

        const no_header = validate_song_content('opensong', '.G C\n Amazing grace how sweet the sound');
        expect(no_header.warnings).toContain('Add section headings such as [V1], [C1], [B1] or [P1].');

        const elvanto_like = validate_song_content('opensong', '[Verse 1]\n[G]Amazing grace how [C]sweet the sound');
        expect(elvanto_like.warnings).toContain('This looks like Elvanto format with chords in square brackets. Check the format selector above.');

        const bad_line = validate_song_content('opensong', '[V1]\n.G C\n Amazing grace how sweet the sound\nBad line here');
        expect(bad_line.warnings).toContain('Some lines in OpenSong format do not start with a space, chord dot, section heading or note marker.');
    });

    it('validates Elvanto songs', () => {
        expect(validate_song_content('elvanto', ELVANTO_SONG)).toEqual({ errors: [], warnings: [] });

        expect(validate_song_content('elvanto', '[Verse 1]\n[G][C][D]').errors).toContain('The song needs lyrics, not just chord symbols.');
        expect(validate_song_content('elvanto', '[Verse 1]\n[G]Hi').errors).toContain(
            'The song lyrics look too short. Check that you have pasted the whole song.',
        );
        expect(validate_song_content('elvanto', '[G]Amazing grace how sweet the sound').warnings).toContain(
            'Add section headings such as [Verse 1] or [Chorus].',
        );
        expect(validate_song_content('elvanto', '[Verse 1]\n[G]Amazing grace how sweet the sound [C').warnings).toContain(
            'There is an unmatched square bracket in the song.',
        );
        expect(validate_song_content('elvanto', '[V1]\n.G C\n Amazing grace how sweet the sound').warnings).toContain(
            'This looks like OpenSong format with section markers or dot chord lines. Check the format selector above.',
        );
    });
});

describe('song submission validation', () => {
    it('accepts a complete valid submission', () => {
        const result = validate_song_submission(valid_input());
        expect(result.has_errors).toBe(false);
        expect(result.has_warnings).toBe(false);
    });

    it('requires email, title, language and lyrics but not attributions', () => {
        const result = validate_song_submission(
            valid_input({
                email: '',
                title: '',
                language_code: '',
                content: '',
                attributions: [{ type: 'wordsandmusic', value: '   ' }],
            }),
        );
        expect(result.has_errors).toBe(true);
        expect(result.email.errors).toContain('Enter your email address');
        expect(result.title.errors).toContain('Enter the title');
        expect(result.language.errors).toContain('Choose a language');
        expect(result.content.errors).toContain('Enter the song lyrics');
        expect(result.attributions.errors).toEqual([]);
    });

    it('validates email format and new language names', () => {
        const result = validate_song_submission(valid_input({ email: 'invalid', language_code: '__new__', new_language_name: ' ' }));
        expect(result.email.errors).toEqual(['Enter a valid email address']);
        expect(result.language.errors).toEqual(['Enter the language name']);

        expect(validate_song_submission(valid_input({ language_code: '__new__', new_language_name: 'Kurdish' })).has_errors).toBe(false);
    });

    it('warns about title and attribution quality issues without blocking submission', () => {
        const title_result = validate_song_submission(valid_input({ title: 'Amazing Grace (My Chains Are Gone) 12', alternative_titles: ['Grace 2'] }));
        expect(title_result.has_errors).toBe(false);
        expect(title_result.title.warnings).toContain('Use alternative titles instead of brackets or slashes in the title.');
        expect(title_result.title.warnings).toContain('Remove song numbers from the title and put them in other information.');
        expect(title_result.alternative_titles.warnings).toContain('Remove song numbers from alternative titles and put them in other information.');

        const attribution_result = validate_song_submission(valid_input({ attributions: [{ type: 'words', value: 'John Newton / William Cowper' }] }));
        expect(attribution_result.has_errors).toBe(false);
        expect(attribution_result.attributions.warnings).toContain('Use one attribution per person where possible.');
    });

    it('validates video links', () => {
        expect(validate_song_submission(valid_input({ video_links: ['', '   '] })).has_errors).toBe(false);
        expect(validate_song_submission(valid_input({ video_links: ['https://www.youtube.com/watch?v=abcdefghijk', ''] })).has_errors).toBe(false);

        const invalid = validate_song_submission(valid_input({ video_links: ['youtube.com/watch?v=x'] }));
        expect(invalid.video_links.errors).toEqual(['Enter a valid video link starting with http:// or https://']);
    });

    it('accepts a submission with no attributions', () => {
        expect(validate_song_submission(valid_input({ attributions: [] })).has_errors).toBe(false);
        expect(validate_song_submission(valid_input({ attributions: [{ type: 'wordsandmusic', value: '   ' }] })).has_errors).toBe(false);
    });

    it('requires copyright confirmation when files are attached', () => {
        const missing = validate_song_submission(valid_input({ upload_count: 1, copyright_confirmed: false }));
        expect(missing.uploads.errors).toContain('Confirm you created these files or have permission to upload them.');

        const confirmed = validate_song_submission(valid_input({ upload_count: 1, copyright_confirmed: true }));
        expect(confirmed.has_errors).toBe(false);
    });
});

describe('upload file validation', () => {
    it('accepts the file types the editor accepts', () => {
        const files = [
            upload_file('song.mp3', 1000),
            upload_file('alt.wav', 1000, 'audio/wav'),
            upload_file('score.pdf', 1000, 'application/pdf'),
            upload_file('scan.png', 1000, 'image/png'),
            upload_file('photo.jpeg', 1000, 'image/jpeg'),
            upload_file('song.mscz', 1000),
            upload_file('song.abc', 1000),
            upload_file('song.musicxml', 1000),
        ];
        expect(validate_upload_files(files)).toEqual({ accepted: files, errors: [] });
    });

    it('rejects unsupported and huge files', () => {
        expect(validate_upload_files([upload_file('notes.txt', 1000, 'text/plain')])).toEqual({
            accepted: [],
            errors: ['Unsupported file type: notes.txt'],
        });
        expect(validate_upload_files([upload_file('noextension', 1000)])).toEqual({
            accepted: [],
            errors: ['Unsupported file type: noextension'],
        });
        expect(validate_upload_files([upload_file('huge.mp3', 51 * 1024 * 1024)])).toEqual({
            accepted: [],
            errors: ['huge.mp3 is too large (maximum 50 MB)'],
        });
    });

    it('skips duplicates and enforces the maximum count', () => {
        const first = upload_file('same.mp3', 1000);
        const duplicate = upload_file('same.mp3', 1000);
        expect(validate_upload_files([first, duplicate])).toEqual({ accepted: [first], errors: [] });

        const existing = Array.from({ length: 20 }, (_, index) => upload_file(`file${index}.mp3`, 1000));
        const extra = upload_file('extra.mp3', 1000);
        expect(validate_upload_files([extra], existing)).toEqual({
            accepted: [],
            errors: ['You can upload up to 20 files.'],
        });
    });
});

describe('song submission form data and API client', () => {
    let fetchMock: ReturnType<typeof vi.fn>;

    beforeEach(() => {
        vi.resetModules();
        vi.clearAllMocks();
        fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200, json: vi.fn().mockResolvedValue({ success: true }) });
        vi.stubGlobal('fetch', fetchMock);
        vi.doMock('../src/globals', () => ({
            API_HOST: 'https://api.example.com',
            APP_VERSION: '10.2.3',
            get_uuid: () => 'uuid-123',
            get_client_type: () => 'www',
        }));
        vi.doMock('../src/i18n', () => ({
            useAppLang: { getState: () => ({ appLang: 'en' }) },
        }));
        vi.doMock('../src/app-feedback', () => ({
            get_browser_languages: () => ['en-GB', 'en'],
        }));
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    function payload(overrides: Partial<SongSubmissionPayload> = {}): SongSubmissionPayload {
        return {
            email: ' user@example.com ',
            title: ' Amazing Grace ',
            alternative_titles: ['  Grace  ', '   '],
            language_code: 'en',
            format: 'chords',
            content: CHORDS_SONG,
            attributions: [
                { type: 'wordsandmusic', value: ' John Newton ' },
                { type: 'copyright', value: '  ' },
            ],
            other_info: '  Public domain  ',
            files: [],
            video_links: [],
            copyright_confirmed: false,
            ...overrides,
        };
    }

    it('builds multipart form data with structured fields, files and video links', async () => {
        const mod = await import('../src/song-submission');
        const recording_file = upload_file('recording.mp3', 2048);
        const sheet_file = upload_file('lead-sheet.pdf', 4096, 'application/pdf');
        const form = mod.build_song_submission_form_data(
            payload({
                song_id: 42,
                new_language_name: 'Kurdish',
                files: [recording_file, sheet_file],
                video_links: ['https://www.youtube.com/watch?v=one', '   '],
                copyright_confirmed: true,
            }),
        );

        expect(form.get('song_id')).toBe('42');
        expect(form.get('email')).toBe('user@example.com');
        expect(form.get('title')).toBe('Amazing Grace');
        expect(form.get('alternative_titles')).toBe('["Grace"]');
        expect(form.get('language')).toBe('en');
        expect(form.get('new_language_name')).toBe('Kurdish');
        expect(form.get('format')).toBe('chords');
        expect(form.get('content')).toBe(CHORDS_SONG);
        expect(form.get('attributions')).toBe('[{"type":"wordsandmusic","value":"John Newton"}]');
        expect(form.get('other_info')).toBe('Public domain');
        expect(form.getAll('files')).toEqual([recording_file, sheet_file]);
        expect(form.get('video_links')).toBe('["https://www.youtube.com/watch?v=one"]');
        expect(form.get('copyright_confirmed')).toBe('true');
        expect(form.get('uuid')).toBe('uuid-123');
        expect(form.get('client_type')).toBe('www');
        expect(form.get('app_version')).toBe('10.2.3');
        expect(form.get('ui_language')).toBe('en');
        expect(form.get('browser_languages')).toBe('["en-GB","en"]');
    });

    it('omits blank optional fields and copyright confirmation when there are no files', async () => {
        const mod = await import('../src/song-submission');
        const form = mod.build_song_submission_form_data(
            payload({
                language_code: undefined,
                new_language_name: 'Kurdish',
                attributions: [{ type: 'wordsandmusic', value: 'John Newton' }],
                other_info: '',
            }),
        );
        expect(form.has('song_id')).toBe(false);
        expect(form.has('language')).toBe(false);
        expect(form.get('new_language_name')).toBe('Kurdish');
        expect(form.get('other_info')).toBe('');
        expect(form.get('video_links')).toBe('[]');
        expect(form.get('copyright_confirmed')).toBe('false');
        expect(form.getAll('files')).toEqual([]);
    });

    it('posts to the song submission endpoint with fetch', async () => {
        const mod = await import('../src/song-submission');
        await mod.submit_song_submission(
            payload({
                files: [upload_file()],
                copyright_confirmed: true,
            }),
        );

        expect(fetchMock).toHaveBeenCalledTimes(1);
        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe('https://api.example.com/api/app/v2/song_submission');
        expect(init.method).toBe('POST');
        expect(init.body).toBeInstanceOf(FormData);
        expect(init.headers).toBeUndefined();
    });

    it('throws useful errors on failed responses', async () => {
        const mod = await import('../src/song-submission');

        fetchMock.mockResolvedValueOnce({ ok: false, status: 422, json: vi.fn().mockResolvedValue({ success: false, error: 'Bad title' }) });
        await expect(mod.submit_song_submission(payload())).rejects.toThrow('Bad title');

        fetchMock.mockResolvedValueOnce({ ok: false, status: 500, json: vi.fn().mockRejectedValue(new Error('not json')) });
        await expect(mod.submit_song_submission(payload())).rejects.toThrow('HTTP 500');

        fetchMock.mockResolvedValueOnce({ ok: false, status: 400, json: vi.fn().mockResolvedValue({ detail: 'Missing field' }) });
        await expect(mod.submit_song_submission(payload())).rejects.toThrow('Missing field');

        fetchMock.mockResolvedValueOnce({ ok: true, status: 200, json: vi.fn().mockResolvedValue({ success: false, error: 'Rejected' }) });
        await expect(mod.submit_song_submission(payload())).rejects.toThrow('Rejected');
    });
});
