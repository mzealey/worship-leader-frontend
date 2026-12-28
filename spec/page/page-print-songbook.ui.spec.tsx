import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { persistentStorage } from '../../src/persistent-storage.es5';
import { createI18nMock } from '../helpers/mocks/i18n';
import { renderWithRouter } from '../helpers/render';

let PagePrintSongbook: typeof import('../../src/page/page-print-songbook').PagePrintSongbook;
let setSongsMock: ReturnType<typeof vi.fn>;
let getSongMock: ReturnType<typeof vi.fn>;
let getSongsMock: ReturnType<typeof vi.fn>;
let pingMock: ReturnType<typeof vi.fn>;
let printMock: ReturnType<typeof vi.fn>;
let setSongbookDataMock: ReturnType<typeof vi.fn>;
let timeoutMock: ReturnType<typeof vi.fn>;

describe('PagePrintSongbook', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        persistentStorage.clear();

        setSongsMock = vi.fn(() => []);
        getSongMock = vi.fn().mockResolvedValue({ id: 10, title: 'Song', related_songs: [] });
        getSongsMock = vi.fn().mockResolvedValue([]);
        pingMock = vi.fn().mockResolvedValue(true);
        printMock = vi.fn();
        setSongbookDataMock = vi.fn().mockResolvedValue(undefined);
        timeoutMock = vi.fn((promise: Promise<unknown>) => promise);

        vi.doMock('../../src/i18n', createI18nMock);
        // The viewer module pulls in viewer-only CSS and DOM setup; the page
        // must use the shared config module instead.
        vi.doMock('../../src/songbook-viewer', () => {
            throw new Error('PagePrintSongbook must not import the iframe-only songbook viewer module');
        });
        vi.doMock('../../src/db', () => ({
            DB: Promise.resolve({
                get_song: getSongMock,
                get_songs: getSongsMock,
            }),
            DB_AVAILABLE: Promise.resolve({}),
        }));
        vi.doMock('../../src/db/common', () => ({
            get_db_chosen_langs: vi.fn(() => []),
        }));
        vi.doMock('../../src/set-db', () => ({
            SET_DB: {
                get_songs: setSongsMock,
                get_set_title: vi.fn().mockResolvedValue(''),
            },
            on_set_db_update: { subscribe: vi.fn(() => ({ unsubscribe: vi.fn() })) },
        }));
        vi.doMock('../../src/util', () => ({
            timeout: timeoutMock,
        }));
        vi.doMock('comlink', () => ({
            wrap: vi.fn(() => ({
                ping: pingMock,
                print: printMock,
                setSongbookData: setSongbookDataMock,
                updateConfig: vi.fn(),
            })),
            windowEndpoint: vi.fn(),
            proxy: vi.fn(),
        }));
        vi.doMock('../../src/component/top-bar', () => ({
            TopBar: ({ title, before, children }: any) => (
                <div data-testid="topbar">
                    {before}
                    <span>{title}</span>
                    {children}
                </div>
            ),
        }));
        vi.doMock('../../src/component/router-link', () => ({
            Link: ({ to, children, ...props }: any) => (
                <a href={to} {...props}>
                    {children}
                </a>
            ),
        }));

        const mod = await import('../../src/page/page-print-songbook');
        PagePrintSongbook = mod.PagePrintSongbook;
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('renders print songbook page without a Set top bar item', () => {
        renderWithRouter(<PagePrintSongbook set_id={1} />);

        expect(screen.getByText('Print Songbook')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Set' })).toBeNull();
        expect(screen.queryByRole('link', { name: 'Set' })).toBeNull();
    });

    it('renders paper size options', () => {
        renderWithRouter(<PagePrintSongbook set_id={1} />);

        expect(screen.getByText('Paper Size')).toBeInTheDocument();
        expect(screen.getByText('Font size')).toBeInTheDocument();
        expect(screen.getByText('Columns')).toBeInTheDocument();
    });

    it('groups the controls into settings-style cards with headings and icons', () => {
        renderWithRouter(<PagePrintSongbook set_id={1} />);

        const sections = document.querySelectorAll('.print-songbook-settings .settings-section');
        expect(sections).toHaveLength(3);
        expect([...sections].map((section) => section.querySelector('.settings-section-heading')?.textContent)).toEqual(['Layout', 'Include', 'Print']);
        for (const section of sections) {
            expect(section.querySelector('.settings-section-heading svg')).toBeInTheDocument();
            expect(section.querySelector('.settings-section-content')).toBeInTheDocument();
        }
        expect(document.querySelector('.print-songbook-page')).toHaveClass('settings-page');
    });

    it('renders language selector', () => {
        renderWithRouter(<PagePrintSongbook set_id={1} />);

        expect(screen.getByRole('combobox', { name: 'Language to use for text in the songbook' })).toBeInTheDocument();
        expect(screen.getByRole('combobox', { name: 'Add in song translations?' })).toBeInTheDocument();
    });

    it('uses toggle button groups for paper size and columns', () => {
        renderWithRouter(<PagePrintSongbook set_id={1} />);

        const a4 = screen.getByRole('button', { name: 'A4' });
        const a5 = screen.getByRole('button', { name: 'A5' });
        expect(a4).toHaveAttribute('aria-pressed', 'true');
        expect(a5).toHaveAttribute('aria-pressed', 'false');
        fireEvent.click(a5);
        expect(a4).toHaveAttribute('aria-pressed', 'false');
        expect(a5).toHaveAttribute('aria-pressed', 'true');

        const cols2 = screen.getByRole('button', { name: '2' });
        const cols4 = screen.getByRole('button', { name: '4' });
        expect(cols2).toHaveAttribute('aria-pressed', 'true');
        fireEvent.click(cols4);
        expect(cols2).toHaveAttribute('aria-pressed', 'false');
        expect(cols4).toHaveAttribute('aria-pressed', 'true');
    });

    it('adjusts font size and chord size with increment buttons', () => {
        renderWithRouter(<PagePrintSongbook set_id={1} />);

        expect(screen.getByText('10pt')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Increase font size' }));
        expect(screen.getByText('11pt')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Decrease font size' }));
        expect(screen.getByText('10pt')).toBeInTheDocument();

        expect(screen.getByText('100%')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Increase chord font size' }));
        expect(screen.getByText('110%')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Decrease chord font size' }));
        expect(screen.getByText('100%')).toBeInTheDocument();
    });

    it('renders boolean setting switches', () => {
        renderWithRouter(<PagePrintSongbook set_id={1} />);

        expect(screen.getByText('Include Chords?')).toBeInTheDocument();
        expect(screen.getByText('Include Front Page')).toBeInTheDocument();
        expect(screen.getByRole('switch', { name: 'Include Chords?' })).toBeChecked();
    });

    it('persists layout settings and resets them to defaults', () => {
        const first = renderWithRouter(<PagePrintSongbook set_id={1} />);
        fireEvent.click(screen.getByRole('button', { name: 'A5' }));
        fireEvent.click(screen.getByRole('button', { name: 'Increase font size' }));
        fireEvent.click(screen.getByRole('switch', { name: 'Include Chords?' }));
        fireEvent.click(screen.getByRole('button', { name: '3' }));

        expect(JSON.parse(persistentStorage.get('print-songbook-config')!)).toMatchObject({
            paperSize: 'a5',
            fontSize: 11,
            columns: 3,
            wantChords: false,
        });
        first.unmount();

        renderWithRouter(<PagePrintSongbook set_id={1} />);
        expect(screen.getByRole('button', { name: 'A5' })).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByText('11pt')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: '3' })).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByRole('switch', { name: 'Include Chords?' })).not.toBeChecked();

        fireEvent.click(screen.getByRole('button', { name: 'Reset to defaults' }));
        expect(screen.getByRole('button', { name: 'A4' })).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByText('10pt')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: '2' })).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByRole('switch', { name: 'Include Chords?' })).toBeChecked();
        expect(JSON.parse(persistentStorage.get('print-songbook-config')!)).toMatchObject({
            paperSize: 'a4',
            fontSize: 10,
            columns: 2,
            wantChords: true,
        });
    });

    it('sanitises invalid stored layout settings', () => {
        persistentStorage.setObj('print-songbook-config', {
            paperSize: 'letter',
            fontSize: 999,
            chordFontSize: 1,
            columns: 9,
            wantChords: 'no',
        });
        renderWithRouter(<PagePrintSongbook set_id={1} />);

        expect(screen.getByRole('button', { name: 'A4' })).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByText('16pt')).toBeInTheDocument();
        expect(screen.getByText('50%')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: '2' })).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByRole('switch', { name: 'Include Chords?' })).toBeChecked();
    });

    it('renders an iframe for the songbook viewer', () => {
        const { container } = renderWithRouter(<PagePrintSongbook set_id={1} />);

        const iframe = container.querySelector('iframe');
        expect(iframe).toBeInTheDocument();
        expect(iframe?.getAttribute('src')).toBe('songbook-viewer.html');
    });

    it('shows loading spinner while base data is loading', () => {
        const { container } = renderWithRouter(<PagePrintSongbook set_id={1} />);

        const spinner = container.querySelector('.MuiCircularProgress-root');
        expect(spinner).toBeInTheDocument();
    });

    it('renders an icon-only back button', () => {
        renderWithRouter(<PagePrintSongbook set_id={1} />);

        const back = screen.getByRole('link', { name: 'Back' });
        expect(back).toHaveAttribute('href', '/set-view/1');
        expect(back).not.toHaveTextContent('Back');
    });

    it('loads missing songs using the ajax fallback', async () => {
        setSongsMock.mockReturnValue([{ song_id: 10 }, { song_id: 11 }]);
        getSongMock.mockImplementation((id: number) => Promise.resolve({ id, title: `Song ${id}`, related_songs: [] }));
        renderWithRouter(<PagePrintSongbook set_id={1} />);

        await waitFor(() => expect(getSongMock).toHaveBeenCalledTimes(2));
        expect(getSongMock).toHaveBeenCalledWith(10, true);
        expect(getSongMock).toHaveBeenCalledWith(11, true);
    });

    it('prints through the viewer api from both print buttons', async () => {
        const song = { id: 10, title: 'Song', related_songs: [] };
        setSongsMock.mockReturnValue([{ song_id: 10 }]);
        getSongMock.mockResolvedValue(song);
        const { container } = renderWithRouter(<PagePrintSongbook set_id={1} />);

        const printButtons = screen.getAllByRole('button', { name: 'Print' });
        expect(printButtons).toHaveLength(2);
        for (const button of printButtons) expect(button).toBeDisabled();

        fireEvent.load(container.querySelector('iframe')!);
        await waitFor(() => expect(setSongbookDataMock).toHaveBeenCalled(), { timeout: 1000 });

        for (const button of printButtons) {
            expect(button).toBeEnabled();
            fireEvent.click(button);
        }
        expect(printMock).toHaveBeenCalledTimes(2);
    });

    it('intercepts Ctrl-P and Cmd-P to print through the viewer api', async () => {
        const song = { id: 10, title: 'Song', related_songs: [] };
        setSongsMock.mockReturnValue([{ song_id: 10 }]);
        getSongMock.mockResolvedValue(song);
        const { container, unmount } = renderWithRouter(<PagePrintSongbook set_id={1} />);

        const not_ready = new KeyboardEvent('keydown', { key: 'p', ctrlKey: true, bubbles: true, cancelable: true });
        window.dispatchEvent(not_ready);
        expect(not_ready.defaultPrevented).toBe(true);
        expect(printMock).not.toHaveBeenCalled();

        fireEvent.load(container.querySelector('iframe')!);
        await waitFor(() => expect(setSongbookDataMock).toHaveBeenCalled(), { timeout: 1000 });

        const ctrl_p = new KeyboardEvent('keydown', { key: 'P', ctrlKey: true, bubbles: true, cancelable: true });
        window.dispatchEvent(ctrl_p);
        expect(ctrl_p.defaultPrevented).toBe(true);
        expect(printMock).toHaveBeenCalledTimes(1);

        const cmd_p = new KeyboardEvent('keydown', { key: 'p', metaKey: true, bubbles: true, cancelable: true });
        window.dispatchEvent(cmd_p);
        expect(cmd_p.defaultPrevented).toBe(true);
        expect(printMock).toHaveBeenCalledTimes(2);

        const plain_p = new KeyboardEvent('keydown', { key: 'p', bubbles: true, cancelable: true });
        window.dispatchEvent(plain_p);
        expect(plain_p.defaultPrevented).toBe(false);
        expect(printMock).toHaveBeenCalledTimes(2);

        unmount();
        const after_unmount = new KeyboardEvent('keydown', { key: 'p', ctrlKey: true, bubbles: true, cancelable: true });
        window.dispatchEvent(after_unmount);
        expect(after_unmount.defaultPrevented).toBe(false);
        expect(printMock).toHaveBeenCalledTimes(2);
    });

    it('stops loading and shows an empty state for an empty set', async () => {
        setSongsMock.mockReturnValue([]);
        const { container } = renderWithRouter(<PagePrintSongbook set_id={1} />);

        expect(await screen.findByText('No songs currently in book. Please drag a song from the list into this area to add.')).toBeInTheDocument();
        expect(container.querySelector('.MuiCircularProgress-root')).toBeNull();
    });

    it('shows an error and retries loading base data', async () => {
        const song = { id: 10, title: 'Song', related_songs: [] };
        setSongsMock.mockReturnValue([{ song_id: 10 }]);
        getSongMock.mockRejectedValueOnce(new Error('db offline')).mockResolvedValue(song);
        renderWithRouter(<PagePrintSongbook set_id={1} />);

        expect(await screen.findByText('Database update failed, please check your internet connection')).toBeInTheDocument();
        fireEvent.click(screen.getByText('Retry'));

        await waitFor(() => {
            expect(getSongMock).toHaveBeenCalledTimes(2);
            expect(screen.queryByText('Database update failed, please check your internet connection')).toBeNull();
        });
    });

    it('shows an error and retries when the viewer connection times out', async () => {
        const song = { id: 10, title: 'Song', related_songs: [] };
        setSongsMock.mockReturnValue([{ song_id: 10 }]);
        getSongMock.mockResolvedValue(song);
        pingMock.mockRejectedValueOnce(new Error('timeout'));
        const { container } = renderWithRouter(<PagePrintSongbook set_id={1} />);

        await waitFor(() => expect(getSongMock).toHaveBeenCalled());
        const iframe = container.querySelector('iframe')!;
        fireEvent.load(iframe);

        expect(await screen.findByText('Database update failed, please check your internet connection', {}, { timeout: 1000 })).toBeInTheDocument();

        fireEvent.click(screen.getByText('Retry'));
        const newIframe = container.querySelector('iframe')!;
        fireEvent.load(newIframe);

        await waitFor(() => expect(pingMock).toHaveBeenCalledTimes(2), { timeout: 1000 });
    });
});
