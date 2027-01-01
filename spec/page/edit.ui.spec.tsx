import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { persistentStorage } from '../../src/persistent-storage.es5';
import { createGlobalsMock } from '../helpers/mocks/globals';
import { createI18nMock } from '../helpers/mocks/i18n';
import { renderWithRouter } from '../helpers/render';

const CHORDS_SONG = `G        C        G
Amazing grace how sweet the sound
G          C      G
That saved a wretch like me`;

let PageEditTextarea: typeof import('../../src/page/edit').PageEditTextarea;
let EditTypeChooser: typeof import('../../src/page/edit').EditTypeChooser;
let fetchMock: ReturnType<typeof vi.fn>;
let notifyMock: ReturnType<typeof vi.fn>;
let convert_to_pre: ReturnType<typeof vi.fn>;
let convert_to_elvanto: ReturnType<typeof vi.fn>;
let get_song: ReturnType<typeof vi.fn>;

function set_online(online: boolean) {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: online });
}

async function setupModules() {
    vi.resetModules();
    vi.clearAllMocks();
    persistentStorage.clear();
    set_online(true);

    fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200, json: vi.fn().mockResolvedValue({ success: true }) });
    vi.stubGlobal('fetch', fetchMock);
    notifyMock = vi.fn();
    convert_to_pre = vi.fn((_xml: string, opensong?: boolean) => (opensong ? 'opensong converted' : 'chords converted'));
    convert_to_elvanto = vi.fn(() => 'elvanto converted');
    get_song = vi.fn().mockResolvedValue({
        id: 7,
        title: 'Test Song',
        alternative_titles: ['Alt Title'],
        lang: 'en',
        songxml: '<song/>',
        info: [
            { type: 'words', value: 'A Writer' },
            { type: 'comment', value: 'Some note' },
        ],
    });

    vi.doMock('../../src/i18n', createI18nMock);
    vi.doMock('../../src/globals', () => createGlobalsMock({ API_HOST: '' }));
    vi.doMock('../../src/db', () => ({
        DB: Promise.resolve({
            get_song,
        }),
        DB_AVAILABLE: Promise.resolve({ ideal_debounce: () => 300 }),
    }));
    vi.doMock('../../src/song-languages', () => ({
        load_song_languages: vi.fn(() => ({ en: { count: 10 }, tr: { count: 5 } })),
    }));
    vi.doMock('../../src/songxml-util', () => ({
        convert_to_pre,
        convert_to_elvanto,
    }));
    vi.doMock('../../src/component/notify', () => ({
        send_ui_notification: notifyMock,
    }));

    const mod = await import('../../src/page/edit');
    PageEditTextarea = mod.PageEditTextarea;
    EditTypeChooser = mod.EditTypeChooser;
}

function expect_support_email_link() {
    const link = screen.getByRole('link', { name: 'info@worshipleaderapp.com' });
    expect(link).toHaveAttribute('href', 'mailto:info@worshipleaderapp.com');
    expect(link.closest('p')).toHaveTextContent('If you have any problems, you can email us directly at info@worshipleaderapp.com.');
}

function fillRequiredFields({
    email = 'user@example.com',
    title = 'Amazing Grace',
    language = 'en',
    content = CHORDS_SONG,
    attribution = 'John Newton',
}: Partial<{ email: string; title: string; language: string; content: string; attribution: string }> = {}) {
    if (email) fireEvent.input(screen.getByLabelText(/Your email address/), { target: { value: email } });
    if (title) fireEvent.input(screen.getByLabelText(/^Title/), { target: { value: title } });
    if (language) fireEvent.change(screen.getByLabelText('Language'), { target: { value: language } });
    if (content) fireEvent.input(screen.getByLabelText('Lyrics and Chords'), { target: { value: content } });
    if (attribution) fireEvent.input(screen.getByLabelText('Name'), { target: { value: attribution } });
}

describe('EditTypeChooser', () => {
    beforeEach(async () => {
        await setupModules();
    });

    it('renders format toggle buttons', () => {
        renderWithRouter(<EditTypeChooser format="chords" onChange={() => {}} />);
        expect(screen.getByText('Chords')).toBeInTheDocument();
        expect(screen.getByText('Opensong')).toBeInTheDocument();
        expect(document.querySelector('fieldset.edit-type-chooser legend')).toHaveTextContent('Format');
    });

    it('renders elvanto option when elvanto prop set', () => {
        renderWithRouter(<EditTypeChooser format="chords" onChange={() => {}} elvanto={1} />);
        expect(screen.getByText('Elvanto')).toBeInTheDocument();
    });
});

describe('PageEditTextarea', () => {
    beforeEach(async () => {
        await setupModules();
    });

    afterEach(() => {
        persistentStorage.clear();
        set_online(true);
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
        Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
    });

    it('renders the new song form split into sections with dividers', () => {
        renderWithRouter(<PageEditTextarea type="new" />);

        expect(screen.getByRole('dialog')).toBeInTheDocument();
        expect(document.querySelector('.MuiDialogContent-root')).toHaveClass('edit-dialog-content');
        expect(screen.getByText('Submit New Song')).toBeInTheDocument();
        expect(screen.getByLabelText(/Your email address/)).toBeInTheDocument();
        expect(screen.getByLabelText(/^Title/)).toBeInTheDocument();
        expect(screen.getByLabelText('Language')).toBeInTheDocument();
        expect(screen.getByLabelText('Lyrics and Chords')).toBeInTheDocument();
        expect(screen.getByLabelText('Name')).toBeInTheDocument();
        expect(screen.getByLabelText('Other information (optional)')).toBeInTheDocument();
        expect(screen.getByText('Files')).toBeInTheDocument();
        expect(screen.getByLabelText('Add files')).toBeInTheDocument();
        expect(screen.getByText('Video links')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Add video link' })).toBeInTheDocument();
        expect(document.querySelectorAll('hr.submission-divider')).toHaveLength(6);
        expect(screen.queryByRole('link', { name: 'info@worshipleaderapp.com' })).toBeNull();
    });

    it('orders video links above files, the copyright tick box under files and other information at the bottom', () => {
        renderWithRouter(<PageEditTextarea type="new" />);
        const video_button = screen.getByRole('button', { name: 'Add video link' });
        const add_files_button = screen.getByRole('button', { name: 'Add files' });
        const other = screen.getByLabelText('Other information (optional)');

        expect(screen.queryByLabelText('I created these files or have copyright permission to upload them')).toBeNull();

        fireEvent.change(screen.getByLabelText('Add files'), {
            target: { files: [new File(['audio'], 'song.mp3', { type: 'audio/mpeg' })] },
        });
        const copyright = screen.getByLabelText('I created these files or have copyright permission to upload them');

        expect(video_button.compareDocumentPosition(add_files_button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(add_files_button.compareDocumentPosition(copyright) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(copyright.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: 'Remove song.mp3' }));
        expect(screen.queryByLabelText('I created these files or have copyright permission to upload them')).toBeNull();
    });

    it('accepts files dropped anywhere on the window and shows a drop overlay while dragging', () => {
        renderWithRouter(<PageEditTextarea type="new" />);
        const file = new File(['audio'], 'dropped.mp3', { type: 'audio/mpeg' });

        const drag_event = new Event('dragenter', { bubbles: true, cancelable: true });
        Object.defineProperty(drag_event, 'dataTransfer', { value: { types: ['Files'], files: [file], dropEffect: 'none' } });
        act(() => {
            window.dispatchEvent(drag_event);
        });
        expect(screen.getByText('Drop files to add them')).toBeInTheDocument();

        const leave_event = new Event('dragleave', { bubbles: true, cancelable: true });
        Object.defineProperty(leave_event, 'dataTransfer', { value: { types: ['Files'], files: [] } });
        Object.defineProperty(leave_event, 'relatedTarget', { value: null });
        act(() => {
            window.dispatchEvent(leave_event);
        });
        expect(screen.queryByText('Drop files to add them')).toBeNull();

        const drop_event = new Event('drop', { bubbles: true, cancelable: true });
        Object.defineProperty(drop_event, 'dataTransfer', { value: { types: ['Files'], files: [file] } });
        act(() => {
            window.dispatchEvent(drop_event);
        });
        expect(screen.getByText('dropped.mp3')).toBeInTheDocument();
        expect(screen.queryByText('Drop files to add them')).toBeNull();
    });

    it('renders the upload button and dialog close button without a cancel button', () => {
        renderWithRouter(<PageEditTextarea type="new" />);
        const upload_button = screen.getByRole('button', { name: 'Upload Song' });
        expect(upload_button).toBeInTheDocument();
        expect(upload_button.querySelector('svg')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
        expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
    });

    it('prefills a remembered contact email', () => {
        persistentStorage.setObj('contact-email', 'saved@example.com');
        renderWithRouter(<PageEditTextarea type="new" />);
        expect(screen.getByLabelText(/Your email address/)).toHaveValue('saved@example.com');
    });

    it('lists existing languages and allows selecting a new language', () => {
        renderWithRouter(<PageEditTextarea type="new" />);
        const select = screen.getByLabelText('Language') as HTMLSelectElement;
        expect([...select.querySelectorAll('option')].map((option) => option.value)).toEqual(['', 'en', 'tr', '__new__']);

        fireEvent.change(select, { target: { value: '__new__' } });
        expect(screen.getByLabelText(/New language name/)).toBeInTheDocument();
    });

    it('shows the lyrics and chords heading, format selector and full inline format help', () => {
        renderWithRouter(<PageEditTextarea type="new" />);
        const heading = screen.getByRole('heading', { name: 'Lyrics and Chords' });
        const format = screen.getByText('Format');
        expect(heading.compareDocumentPosition(format) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(screen.queryByText(/Wrap a line in \/\/ to repeat it twice/)).toBeNull();
        expect(screen.queryByText(/See Help > Song editing/)).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'Show format help guide' }));
        expect(screen.getByText(/Wrap a line in \/\/ to repeat it twice/)).toBeInTheDocument();
        expect(screen.getByText('chords converted')).toBeInTheDocument();

        fireEvent.click(screen.getByText('Elvanto'));
        expect(screen.getByText('elvanto converted')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Hide format help guide' }));
        expect(screen.queryByText('elvanto converted')).toBeNull();
        expect(screen.queryByText(/Wrap a line in \/\/ to repeat it twice/)).toBeNull();
    });

    it('warns at the top and does not submit while offline, then submits when online returns', async () => {
        set_online(false);
        renderWithRouter(<PageEditTextarea type="new" />);
        fillRequiredFields();
        fireEvent.click(screen.getByRole('button', { name: 'Upload Song' }));

        expect(fetchMock).not.toHaveBeenCalled();
        const warning = screen.getByText('You need to be online to submit a song.');
        const email_field = screen.getByLabelText(/Your email address/);
        expect(warning.compareDocumentPosition(email_field) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(screen.getByRole('link', { name: 'info@worshipleaderapp.com' })).toBeInTheDocument();

        act(() => {
            set_online(true);
            window.dispatchEvent(new Event('online'));
        });
        await waitFor(() => expect(screen.queryByText('You need to be online to submit a song.')).toBeNull());
        fireEvent.click(screen.getByRole('button', { name: 'Upload Song' }));
        await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    });

    it('shows all validation errors clearly and scrolls to the error summary', () => {
        const scroll_spy = vi.fn();
        Object.defineProperty(Element.prototype, 'scrollIntoView', { value: scroll_spy, configurable: true, writable: true });
        renderWithRouter(<PageEditTextarea type="new" />);
        fireEvent.click(screen.getByRole('button', { name: 'Upload Song' }));

        expect(fetchMock).not.toHaveBeenCalled();
        expect(screen.getByText('Please fix the following before uploading')).toBeInTheDocument();
        for (const message of ['Enter your email address', 'Enter the title', 'Choose a language', 'Enter the song lyrics']) {
            expect(screen.getAllByText(message).length).toBeGreaterThan(0);
        }
        expect_support_email_link();
        expect(scroll_spy).toHaveBeenCalled();
    });

    it('requires a new language name when adding a new language', () => {
        renderWithRouter(<PageEditTextarea type="new" />);
        fillRequiredFields({ language: '__new__' });
        fireEvent.click(screen.getByRole('button', { name: 'Upload Song' }));

        expect(fetchMock).not.toHaveBeenCalled();
        expect(screen.getAllByText('Enter the language name').length).toBeGreaterThan(0);

        fireEvent.input(screen.getByLabelText(/New language name/), { target: { value: 'Kurdish' } });
        fireEvent.click(screen.getByRole('button', { name: 'Upload Song' }));
        return waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    });

    it('submits the song fields as multipart form data and remembers the email', async () => {
        const onClose = vi.fn();
        renderWithRouter(<PageEditTextarea type="new" onClose={onClose} />);
        fillRequiredFields({ language: 'tr' });
        fireEvent.input(screen.getByLabelText(/^Title/), { target: { value: '  Amazing Grace  ' } });
        fireEvent.click(screen.getByRole('button', { name: 'Add alternative title' }));
        fireEvent.input(screen.getAllByLabelText('Alternative title')[0], { target: { value: '  Grace  ' } });
        fireEvent.input(screen.getByLabelText('Other information (optional)'), { target: { value: 'A hymn' } });

        fireEvent.click(screen.getByRole('button', { name: 'Upload Song' }));

        await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe('/api/app/v2/song_submission');
        expect(init.method).toBe('POST');
        const form = init.body as FormData;
        expect(form.get('email')).toBe('user@example.com');
        expect(form.get('title')).toBe('Amazing Grace');
        expect(form.get('alternative_titles')).toBe('["Grace"]');
        expect(form.get('language')).toBe('tr');
        expect(form.has('new_language_name')).toBe(false);
        expect(form.get('format')).toBe('chords');
        expect(form.get('content')).toBe(CHORDS_SONG);
        expect(form.get('attributions')).toBe('[{"type":"wordsandmusic","value":"John Newton"}]');
        expect(form.get('other_info')).toBe('A hymn');
        expect(form.get('video_links')).toBe('[]');
        expect(form.getAll('files')).toEqual([]);
        expect(form.get('uuid')).toBeTruthy();
        expect(persistentStorage.getObj('contact-email')).toBe('user@example.com');
        expect(notifyMock).toHaveBeenCalledWith({
            message: 'Thanks! Your song has been submitted, please wait a day or two for it to be added to the database.',
        });
        await waitFor(() => expect(onClose).toHaveBeenCalled());
    });

    it('submits a new language name instead of a language code', async () => {
        renderWithRouter(<PageEditTextarea type="new" />);
        fillRequiredFields({ language: '__new__' });
        fireEvent.input(screen.getByLabelText(/New language name/), { target: { value: 'Kurdish' } });
        fireEvent.click(screen.getByRole('button', { name: 'Upload Song' }));

        await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
        const form = fetchMock.mock.calls[0][1].body as FormData;
        expect(form.has('language')).toBe(false);
        expect(form.get('new_language_name')).toBe('Kurdish');
    });

    it('accepts editor-supported files and requires copyright confirmation to submit them', async () => {
        renderWithRouter(<PageEditTextarea type="new" />);
        fillRequiredFields();
        const input = screen.getByLabelText('Add files') as HTMLInputElement;

        fireEvent.change(input, { target: { files: [new File(['text'], 'notes.txt', { type: 'text/plain' })] } });
        expect(screen.getByText('Unsupported file type: notes.txt')).toBeInTheDocument();
        expect_support_email_link();
        expect(screen.queryByText('notes.txt')).toBeNull();

        const audio = new File(['audio'], 'song.wav', { type: 'audio/wav' });
        const pdf = new File(['pdf'], 'lead-sheet.pdf', { type: 'application/pdf' });
        fireEvent.change(input, { target: { files: [audio, pdf] } });
        expect(screen.getByText('song.wav')).toBeInTheDocument();
        expect(screen.getByText('lead-sheet.pdf')).toBeInTheDocument();
        expect(screen.queryByRole('link', { name: 'info@worshipleaderapp.com' })).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'Upload Song' }));
        expect(fetchMock).not.toHaveBeenCalled();
        expect(screen.getAllByText('Confirm you created these files or have permission to upload them.').length).toBeGreaterThan(0);

        fireEvent.click(screen.getByLabelText('I created these files or have copyright permission to upload them'));
        fireEvent.click(screen.getByRole('button', { name: 'Upload Song' }));

        await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
        const form = fetchMock.mock.calls[0][1].body as FormData;
        expect(form.get('copyright_confirmed')).toBe('true');
        expect(form.getAll('files')).toEqual([audio, pdf]);
    });

    it('removes selected files', () => {
        renderWithRouter(<PageEditTextarea type="new" />);
        const input = screen.getByLabelText('Add files');
        fireEvent.change(input, { target: { files: [new File(['audio'], 'song.mp3', { type: 'audio/mpeg' })] } });
        expect(screen.getByText('song.mp3')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Remove song.mp3' }));
        expect(screen.queryByText('song.mp3')).toBeNull();
    });

    it('adds and validates video links', async () => {
        renderWithRouter(<PageEditTextarea type="new" />);
        fillRequiredFields();
        fireEvent.click(screen.getByRole('button', { name: 'Add video link' }));
        const input = screen.getByLabelText(/Video link/);
        fireEvent.input(input, { target: { value: 'youtube.com/watch?v=abc' } });
        fireEvent.click(screen.getByRole('button', { name: 'Upload Song' }));
        expect(fetchMock).not.toHaveBeenCalled();
        expect(screen.getAllByText('Enter a valid video link starting with http:// or https://').length).toBeGreaterThan(0);

        fireEvent.input(input, { target: { value: 'https://www.youtube.com/watch?v=abcdefghijk' } });
        fireEvent.click(screen.getByRole('button', { name: 'Upload Song' }));
        await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
        const form = fetchMock.mock.calls[0][1].body as FormData;
        expect(form.get('video_links')).toBe('["https://www.youtube.com/watch?v=abcdefghijk"]');
    });

    it('handles adding and removing alternative titles and attributions', () => {
        renderWithRouter(<PageEditTextarea type="new" />);
        fireEvent.click(screen.getByRole('button', { name: 'Add alternative title' }));
        fireEvent.input(screen.getByLabelText('Alternative title'), { target: { value: 'Alt' } });
        expect(screen.getByLabelText('Alternative title')).toHaveValue('Alt');
        fireEvent.click(screen.getByRole('button', { name: 'Remove alternative title' }));
        expect(screen.queryByLabelText('Alternative title')).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'Add attribution' }));
        expect(screen.getAllByLabelText('Name')).toHaveLength(2);
        fireEvent.click(screen.getAllByRole('button', { name: 'Remove attribution' })[0]);
        expect(screen.getAllByLabelText('Name')).toHaveLength(1);
    });

    it('shows warning for format mismatch but still allows submission', async () => {
        renderWithRouter(<PageEditTextarea type="new" />);
        fillRequiredFields({
            content: `[V1]\n.G C\n Amazing grace how sweet the sound\n.G C\n That saved a wretch like me`,
        });
        expect(screen.getByText(/looks like OpenSong format/)).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Upload Song' }));
        await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    });

    it('keeps the form open, scrolls to and shows an alert when submitting fails', async () => {
        fetchMock.mockResolvedValueOnce({ ok: false, status: 500, json: vi.fn().mockResolvedValue({ error: 'Failed' }) });
        const error_spy = vi.spyOn(console, 'error').mockImplementation(() => {});
        const scroll_spy = vi.fn();
        Object.defineProperty(Element.prototype, 'scrollIntoView', { value: scroll_spy, configurable: true, writable: true });
        const onClose = vi.fn();
        renderWithRouter(<PageEditTextarea type="new" onClose={onClose} />);
        fillRequiredFields();
        fireEvent.click(screen.getByRole('button', { name: 'Upload Song' }));

        expect(await screen.findByText('Could not submit your song - are you connected to the internet?')).toBeInTheDocument();
        expect_support_email_link();
        await waitFor(() => expect(scroll_spy).toHaveBeenCalled());
        expect(screen.getByRole('dialog')).toBeInTheDocument();
        expect(onClose).not.toHaveBeenCalled();
        expect(error_spy).toHaveBeenCalled();
    });

    it('calls onClose when the close button is clicked', () => {
        const onClose = vi.fn();
        renderWithRouter(<PageEditTextarea type="new" onClose={onClose} />);
        fireEvent.click(screen.getByRole('button', { name: 'Close' }));
        expect(onClose).toHaveBeenCalled();
    });

    it('prefills the form for correcting an existing song', () => {
        const song = {
            id: 7,
            title: 'Existing Song',
            alternative_titles: ['Alternate'],
            lang: 'en',
            songxml: '<song/>',
            info: [
                { type: 'words', value: 'A Writer' },
                { type: 'comment', value: 'Some comment' },
            ],
        } as any;
        renderWithRouter(<PageEditTextarea type="edit" song={song} />);

        expect(screen.getByText('Correct Song')).toBeInTheDocument();
        expect(screen.getByLabelText(/^Title/)).toHaveValue('Existing Song');
        expect(screen.getByLabelText('Alternative title')).toHaveValue('Alternate');
        expect(screen.getByLabelText('Language')).toHaveValue('en');
        expect(screen.getByLabelText('Lyrics and Chords')).toHaveValue('chords converted');
        expect(screen.getByLabelText('Attribution type')).toHaveValue('words');
        expect(screen.getByLabelText('Name')).toHaveValue('A Writer');
        expect(screen.getByLabelText('Other information (optional)')).toHaveValue('Some comment');
    });

    it('converts content when switching format in edit mode', () => {
        const song = { id: 7, title: 'Existing Song', alternative_titles: [], lang: 'en', songxml: '<song/>', info: [] } as any;
        renderWithRouter(<PageEditTextarea type="edit" song={song} />);

        fireEvent.click(screen.getByText('Opensong'));
        expect(screen.getByLabelText('Lyrics and Chords')).toHaveValue('opensong converted');

        fireEvent.click(screen.getByText('Elvanto'));
        expect(screen.getByLabelText('Lyrics and Chords')).toHaveValue('elvanto converted');
    });
});
