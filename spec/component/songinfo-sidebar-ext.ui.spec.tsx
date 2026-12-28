import { act, fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18nMock } from '../helpers/mocks/i18n';
import { renderWithProviders } from '../helpers/render';

let PrintCapoDisplay: typeof import('../../src/component/songinfo-sidebar').PrintCapoDisplay;
let SongTopInfoSection: typeof import('../../src/component/songinfo-sidebar').SongTopInfoSection;
let FavouriteButton: typeof import('../../src/component/songinfo-sidebar').FavouriteButton;
let SongInfoSide: typeof import('../../src/component/songinfo-sidebar').SongInfoSide;

let observeCopyright = false;
let apiHost = '';
let favourites: Record<number, boolean> = {};
let ratings: Record<number, number> = {};
let youtubeIds: Record<number, string> = {};
let collapsedPersisted: Record<string, boolean> = {};
let ratingEventMock: ReturnType<typeof vi.fn>;
let setFavouriteMock: ReturnType<typeof vi.fn>;
let setRatingMock: ReturnType<typeof vi.fn>;
let fileFeedbackMock: ReturnType<typeof vi.fn>;
let songFeedbackMock: ReturnType<typeof vi.fn>;
let openYoutubeVideoMock: ReturnType<typeof vi.fn>;
let tryWindowOpenMock: ReturnType<typeof vi.fn>;
let setFilterSourceMock: ReturnType<typeof vi.fn>;
let setSearchTextMock: ReturnType<typeof vi.fn>;
let persistentSetObjMock: ReturnType<typeof vi.fn>;

const baseSong: any = {
    id: 1,
    title: 'Test Song',
    lang: 'en',
    tags: [],
    info: [],
    files: [],
    albums: [],
    sources: [],
    year: 2023,
    rating: 0,
    songxml: '<song/>',
};

async function loadSidebar() {
    vi.resetModules();
    vi.clearAllMocks();
    observeCopyright = false;
    apiHost = '';
    favourites = {};
    ratings = {};
    youtubeIds = {};
    collapsedPersisted = {};
    ratingEventMock = vi.fn();
    setFavouriteMock = vi.fn((id: number, value: boolean) => {
        favourites[id] = value;
    });
    setRatingMock = vi.fn((id: number, value: number) => {
        ratings[id] = value;
    });
    fileFeedbackMock = vi.fn();
    songFeedbackMock = vi.fn();
    openYoutubeVideoMock = vi.fn();
    tryWindowOpenMock = vi.fn();
    setFilterSourceMock = vi.fn();
    setSearchTextMock = vi.fn();
    persistentSetObjMock = vi.fn();

    vi.doMock('../../src/event-socket', () => ({
        eventSocket: { add_queue: () => ratingEventMock },
    }));
    vi.doMock('../../src/favourite-db', () => ({
        FAVOURITE_DB: {
            get_favourite: vi.fn((id: number) => !!favourites[id]),
            set_favourite: setFavouriteMock,
            get_rating: vi.fn((id: number) => ratings[id] ?? 0),
            set_rating: setRatingMock,
        },
        useFavouriteVersion: vi.fn(),
    }));
    vi.doMock('../../src/feedback', () => ({
        file_feedback: fileFeedbackMock,
        song_feedback: songFeedbackMock,
    }));
    vi.doMock('../../src/file-download-utils', () => ({
        try_window_open_download: tryWindowOpenMock,
        get_downloaded_file: vi.fn(),
        is_local_url_allowed: () => false,
    }));
    vi.doMock('../../src/filter-sources', () => ({ toggle_filter_source: vi.fn(), set_filter_source: setFilterSourceMock }));
    vi.doMock('../../src/globals', () => ({ API_HOST: () => apiHost, DEBUG: false }));
    vi.doMock('../../src/i18n', createI18nMock);
    vi.doMock('../../src/settings-store', () => ({
        useSetting: (key: string) => (key === 'observe-copyright' ? [observeCopyright, vi.fn()] : [false, vi.fn()]),
    }));
    vi.doMock('../../src/persistent-storage.es5', () => ({
        persistentStorage: {
            get: vi.fn(),
            set: vi.fn(),
            getObj: vi.fn((key: string, def: any) => (key in collapsedPersisted ? collapsedPersisted[key] : def)),
            setObj: persistentSetObjMock,
        },
    }));
    vi.doMock('../../src/search', () => ({ set_search_text: setSearchTextMock }));
    vi.doMock('../../src/solfege-util', () => ({ maybe_convert_solfege: (s: string) => s }));
    vi.doMock('../../src/util', () => ({
        format_string: (s: string, ...args: string[]) => {
            let i = 0;
            return s.replace(/\{[0-9]+\}/g, () => args[i++] ?? '');
        },
        get_youtube_id: (file: any) => youtubeIds[file.id] ?? '',
        is_rtl: () => false,
        is_vertical_lang: () => false,
    }));
    vi.doMock('../../src/component/audio-player', () => ({
        AudioPlayer: ({ song, file }: any) => <div data-testid={`audio-${file.type}-${song.id}-${file.id ?? 'noid'}`} data-path={file.path ?? ''} />,
    }));
    vi.doMock('../../src/component/youtube-player', () => ({
        open_youtube_video: openYoutubeVideoMock,
    }));
    vi.doMock('../../src/component/basic', () => ({
        DropDownIcon: ({ collapsed }: any) => <div data-testid="dropdown-icon" data-collapsed={collapsed ? '1' : '0'} />,
        ImageButton: ({ children, onClick, icon: IconComponent, iconColor, ...rest }: any) => (
            <button data-testid="image-button" data-icon={iconColor ?? ''} onClick={onClick} {...rest}>
                {IconComponent ? <IconComponent /> : null}
                {children}
            </button>
        ),
    }));
    vi.doMock('../../src/component/tags-section', () => ({
        TagsSection: ({ tags }: any) => <div data-testid="tags-section">{tags.join(',')}</div>,
    }));
    vi.doMock('../../src/component/song-list', () => ({
        SongListLink: ({ song, prefix, withStripe }: any) => (
            <div data-testid={`song-link-${song.id}`} data-prefix={prefix} data-stripe={withStripe ? '1' : '0'}>
                {song.id}
            </div>
        ),
        TextDirection: ({ children, lang }: any) => <span data-lang={lang}>{children}</span>,
    }));
    vi.doMock('../../src/component/icons', () => ({
        SymbolFavourite: () => <svg data-testid="icon-fav" />,
        SymbolNotFavourite: () => <svg data-testid="icon-not-fav" />,
        SymbolHasMP3: () => <svg data-testid="icon-mp3" />,
        Video: () => <svg data-testid="icon-video" />,
        Download: () => <svg data-testid="icon-download" />,
        SymbolStar: () => <svg data-testid="icon-star" />,
        SymbolStarBorder: () => <svg data-testid="icon-star-border" />,
        Logo: () => <svg data-testid="icon-logo" />,
        _logo_width: 100,
        _logo_height: 100,
    }));

    const mod = await import('../../src/component/songinfo-sidebar');
    PrintCapoDisplay = mod.PrintCapoDisplay;
    SongTopInfoSection = mod.SongTopInfoSection;
    FavouriteButton = mod.FavouriteButton;
    SongInfoSide = mod.SongInfoSide;
}

describe('songinfo-sidebar extended', () => {
    beforeEach(async () => {
        await loadSidebar();
    });

    it('updates PrintCapoDisplay from transpose subscription and unsubscribes', () => {
        const unsubscribe = vi.fn();
        let listener: (() => void) | undefined;
        const transpose: any = {
            capo: 1,
            key: undefined,
            is_minor: false,
            subscribe: vi.fn((cb: () => void) => {
                listener = cb;
                return { unsubscribe };
            }),
        };
        const { rerender } = renderWithProviders(<PrintCapoDisplay transpose={transpose} />);
        expect(screen.getByText('Capo')).toBeInTheDocument();
        expect(screen.queryByText('Key')).toBeNull();

        transpose.capo = 0;
        transpose.key = { name: 'D' };
        transpose.is_minor = true;
        act(() => {
            listener?.();
        });
        expect(screen.queryByText('Capo')).toBeNull();
        expect(screen.getByText('Key').closest('.sidebar-info-line')).toHaveTextContent('Key: Dm');

        transpose.capo = 2;
        transpose.key = { name: 'G' };
        transpose.is_minor = false;
        act(() => {
            listener?.();
        });
        expect(screen.getByText('Capo').closest('.sidebar-info-line')).toHaveTextContent('Capo: 2');
        expect(screen.getByText('Key').closest('.sidebar-info-line')).toHaveTextContent('Key: G');

        rerender(<PrintCapoDisplay transpose={undefined} />);
        expect(unsubscribe).toHaveBeenCalled();
        expect(screen.queryByText('Capo')).toBeNull();
        expect(screen.queryByText('Key')).toBeNull();
    });

    it('shows and resets the top image after loading an album cover', () => {
        const song = {
            ...baseSong,
            albums: [{ album: { id: 1, title: 'Album', image_path: '/img/kapak/cover.jpg' }, track: 3 }, { album: { id: 2, title: 'Album 2' } }],
        };
        const { container, rerender } = renderWithProviders(
            <SongInfoSide update_item_refs={vi.fn()} related_songs={[]} song={song} on_filter_change={vi.fn()} />,
        );
        const img = container.querySelector('img.sidebar-top-image') as HTMLImageElement;
        expect(img.getAttribute('src')).toBe('/img/kapak/large/cover.jpg');
        expect(img).toHaveClass('top-image-hidden');
        expect(screen.getByTestId('icon-logo')).toBeInTheDocument();

        fireEvent.load(img);
        expect(img).not.toHaveClass('top-image-hidden');
        expect(screen.queryByTestId('icon-logo')).toBeNull();

        rerender(
            <SongInfoSide
                update_item_refs={vi.fn()}
                related_songs={[]}
                song={{ ...song, albums: [{ album: { id: 3, title: 'Other', image_path: '/other.jpg' } }] }}
                on_filter_change={vi.fn()}
            />,
        );
        const newImg = container.querySelector('img.sidebar-top-image') as HTMLImageElement;
        expect(newImg).toHaveClass('top-image-hidden');

        rerender(
            <SongInfoSide
                update_item_refs={vi.fn()}
                related_songs={[]}
                song={{ ...baseSong, albums: [{ album: { id: 4, title: 'No Image' } }] }}
                on_filter_change={vi.fn()}
            />,
        );
        expect(container.querySelector('img.sidebar-top-image')).toBeNull();
        expect(screen.getByTestId('icon-logo')).toBeInTheDocument();
    });

    it('collapses and expands sidebar sections and persists the state', () => {
        const song = { ...baseSong, tags: ['fast'], info: [{ type: 'copyright', value: 'Public Domain' }] };
        renderWithProviders(<SongInfoSide update_item_refs={vi.fn()} related_songs={[]} song={song} on_filter_change={vi.fn()} />);

        expect(screen.getByText('Tags')).toBeInTheDocument();
        expect(screen.getByText('fast')).toBeInTheDocument();
        const tagsHeader = screen.getByText('Tags').closest('.sidebar-header') as HTMLElement;
        const tagsToggle = tagsHeader.querySelector('.sidebar-header-toggle') as HTMLElement;
        expect(tagsToggle.tagName).toBe('BUTTON');
        expect(tagsToggle).toHaveAttribute('aria-expanded', 'true');
        fireEvent.click(tagsToggle);
        expect(persistentSetObjMock).toHaveBeenCalledWith('collapsed-tags', true);
        expect(tagsToggle).toHaveAttribute('aria-expanded', 'false');
        expect(tagsHeader.querySelector('.sidebar-header-content')).toBeNull();
        expect(screen.getByText('Tags (1)')).toBeInTheDocument();

        const tagsTitle = tagsHeader.querySelector('h3')!;
        expect(tagsTitle.tagName).toBe('H3');
        expect(tagsTitle).toHaveAttribute('tabindex', '0');
        fireEvent.keyDown(tagsTitle, { key: 'Enter' });
        expect(persistentSetObjMock).toHaveBeenCalledWith('collapsed-tags', false);
        expect(tagsToggle).toHaveAttribute('aria-expanded', 'true');
        expect(tagsHeader.querySelector('.sidebar-header-content')).not.toBeNull();
        expect(screen.queryByText('Tags (1)')).toBeNull();

        // Detail sections are partial display, so collapsed content stays rendered
        const detailsHeader = screen.getByText('Details').closest('.sidebar-header') as HTMLElement;
        fireEvent.click(detailsHeader.querySelector('.sidebar-header-toggle')!);
        expect(detailsHeader.querySelector('.sidebar-header-content')).toHaveClass('partial-collapsed');
        expect(detailsHeader.querySelector('.one-line')).toBeNull();
    });

    it('starts collapsed sections from persisted storage', () => {
        collapsedPersisted['collapsed-song-info'] = true;
        renderWithProviders(
            <SongInfoSide
                update_item_refs={vi.fn()}
                related_songs={[]}
                song={{ ...baseSong, info: [{ type: 'copyright', value: 'x' }] }}
                on_filter_change={vi.fn()}
            />,
        );
        const detailsHeader = screen.getByText('Details').closest('.sidebar-header') as HTMLElement;
        expect(detailsHeader.querySelector('.sidebar-header-content')).toHaveClass('partial-collapsed');
        expect(persistentSetObjMock).not.toHaveBeenCalled();
    });

    it('renders album links with and without purchase paths and handles missing album arrays', () => {
        const on_filter_change = vi.fn();
        const song = {
            ...baseSong,
            albums: [
                { album: { id: 1, title: 'Buy Album', purchase_path: 'https://shop/album', image_path: '/cover.jpg' }, track: 2 },
                { album: { id: 2, title: 'Search Album' } },
            ],
        };
        const { container, rerender } = renderWithProviders(
            <SongInfoSide update_item_refs={vi.fn()} related_songs={[]} song={song} on_filter_change={on_filter_change} />,
        );
        const purchase = container.querySelector('a[href="https://shop/album"]') as HTMLAnchorElement;
        expect(purchase).toHaveAttribute('target', '_blank');
        expect(purchase.textContent).toContain('Buy Album');
        expect(purchase.textContent).toContain('Track 2');
        expect(container.querySelectorAll('.sidebar-album-link')).toHaveLength(2);
        expect(container.querySelectorAll('img.sidebar-album-img')).toHaveLength(1);
        expect(screen.getByText(/Buy Album/)).toBeInTheDocument();

        const search = Array.from(container.querySelectorAll('.sidebar-album-link')).find((a) => a.textContent?.includes('Search Album'))!;
        expect(search.tagName).toBe('BUTTON');
        fireEvent.click(search);
        expect(setSearchTextMock).toHaveBeenCalledWith('album_id=2');
        expect(on_filter_change).toHaveBeenCalledTimes(1);

        rerender(<SongInfoSide update_item_refs={vi.fn()} related_songs={[]} song={{ ...baseSong, albums: undefined }} on_filter_change={on_filter_change} />);
        expect(container.querySelector('.sidebar-album-row')).toBeNull();
        expect(container.textContent).not.toContain('Albums');
    });

    it('handles audio, sheet music and video sections with edge cases', async () => {
        apiHost = 'https://cdn.example';
        await loadSidebar();
        apiHost = 'https://cdn.example';
        const song = {
            ...baseSong,
            files: [
                { type: 'mp3', id: 10, path: 'https://songs.worshipleaderapp.com/mp3/a.mp3' },
                { type: 'promomp3', path: 'http://songs.yasamkilisesi.com/mp3/p.mp3' },
                { type: 'backmp3', id: 12, path: '/mp3/back.mp3' },
                { type: 'instmp3', id: 13, path: '/mp3/inst.mp3' },
                { type: 'sheetpdf', id: 20, path: '/sheet/a.pdf', download_path: '/downloads/a.pdf' },
                { type: 'sheetpdf', id: 21, path: '/sheet/b.pdf', download_path: '/downloads/a.pdf' },
                { type: 'sheetpdf', id: 22, path: '/sheet/none.pdf', download_path: 'none' },
                { type: 'sheetpdf', path: '/sheet/fallback.pdf' },
                { type: 'video', id: 30, path: 'https://youtube.com/watch?v=abc' },
                { type: 'video', id: 31, path: 'https://youtube.com/watch?v=invalid' },
            ],
        };
        youtubeIds = { 30: 'yt123', 31: '' };
        const update_refs = vi.fn();
        const { container } = renderWithProviders(<SongInfoSide update_item_refs={update_refs} related_songs={[]} song={song} on_filter_change={vi.fn()} />);

        expect(container.querySelector('[data-testid="audio-mp3-1-10"]')).toHaveAttribute('data-path', 'https://cdn.example/mp3/a.mp3');
        expect(container.querySelector('[data-testid="audio-promomp3-1-noid"]')).toHaveAttribute('data-path', 'https://cdn.example/mp3/p.mp3');
        expect(container.querySelector('[data-testid="audio-backmp3-1-12"]')).toHaveAttribute('data-path', '/mp3/back.mp3');
        expect(container.querySelector('[data-testid="audio-backmp3-1-12"]')).toBeInTheDocument();
        expect(container.querySelector('[data-testid="audio-instmp3-1-13"]')).toBeInTheDocument();

        const downloadButtons = screen.getAllByText('Download');
        expect(downloadButtons).toHaveLength(2);
        fireEvent.click(downloadButtons[0]);
        expect(fileFeedbackMock).toHaveBeenCalledWith('download', 1, 20);
        expect(songFeedbackMock).toHaveBeenCalledWith('download', 1);
        expect(tryWindowOpenMock).toHaveBeenCalledWith('/downloads/a.pdf');
        fireEvent.click(downloadButtons[1]);
        expect(fileFeedbackMock).toHaveBeenCalledWith('download', 1, undefined);

        const videos = screen.getAllByText('Youtube');
        expect(videos).toHaveLength(1);
        expect(videos[0].closest('a')).toBeNull();
        fireEvent.click(videos[0]);
        expect(openYoutubeVideoMock).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }), expect.objectContaining({ id: 30 }), 'yt123');
        expect(fileFeedbackMock).not.toHaveBeenCalledWith('watch', 1, 30);
        expect(songFeedbackMock).toHaveBeenCalledWith('download', 1);
        expect(update_refs).toHaveBeenCalledWith('details', expect.anything());
        expect(update_refs).toHaveBeenCalledWith('music', expect.anything());
        expect(update_refs).toHaveBeenCalledWith('videos', expect.anything());
    });

    it('skips copyright restricted mp3 files but still renders later files', async () => {
        await loadSidebar();
        observeCopyright = true;
        const song = {
            ...baseSong,
            copyright_restricted: true,
            files: [
                { type: 'mp3', id: 10, path: '/mp3/a.mp3' },
                { type: 'sheetpdf', id: 20, path: '/sheet/a.pdf', download_path: '/dl/a.pdf' },
            ],
        };
        renderWithProviders(<SongInfoSide update_item_refs={vi.fn()} related_songs={[]} song={song} on_filter_change={vi.fn()} />);
        expect(screen.queryByTestId('audio-mp3-1-10')).toBeNull();
        expect(screen.getByText('Download')).toBeInTheDocument();
    });

    it('renders detailed info and links for all supported info types', () => {
        const on_filter_change = vi.fn();
        const song = {
            ...baseSong,
            year: 0,
            lang: '',
            tags: undefined,
            sources: undefined,
            info: [
                { type: 'words', value: 'Author' },
                { type: 'music', value: 'Composer' },
                { type: 'wordsandmusic', value: 'Both' },
                { type: 'translator', value: 'Trans' },
                { type: 'arrangedby', value: 'Arranger' },
                { type: 'copyright', value: 'Public Domain' },
            ],
        };
        song.tags = [];
        renderWithProviders(<SongInfoSide update_item_refs={vi.fn()} related_songs={[]} song={song} on_filter_change={on_filter_change} />);
        expect(screen.queryByText('Year written')).toBeNull();
        expect(screen.queryByText('Language')).toBeNull();
        expect(screen.queryByText('Source')).toBeNull();
        expect(screen.queryByText('Tags')).toBeNull();
        for (const label of ['Author', 'Composer', 'Both', 'Trans', 'Arranger']) {
            const link = screen.getByText(label);
            fireEvent.click(link);
        }
        expect(setSearchTextMock).toHaveBeenCalledTimes(5);
        expect(on_filter_change).toHaveBeenCalledTimes(5);
        expect(screen.getByText('Public Domain')).toBeInTheDocument();
    });

    it('filters sources by number or abbreviation and skips incomplete sources', () => {
        const on_filter_change = vi.fn();
        const song = {
            ...baseSong,
            sources: [
                { id: 1, name: 'Number Source', number: 12 },
                { id: 2, name: 'Abbrev Source', abbreviation: 'AS' },
                { id: 3, name: 'Ignored Source' },
            ],
        };
        renderWithProviders(<SongInfoSide update_item_refs={vi.fn()} related_songs={[]} song={song} on_filter_change={on_filter_change} />);
        expect(screen.getByText('Number Source')).toBeInTheDocument();
        expect(screen.getByText('Abbrev Source')).toBeInTheDocument();
        expect(screen.queryByText('Ignored Source')).toBeNull();
        fireEvent.click(screen.getByText('Abbrev Source'));
        expect(setFilterSourceMock).toHaveBeenCalledWith(2);
        expect(on_filter_change).toHaveBeenCalled();
    });

    it('renders scripture references as BibleGateway links with the version picker', () => {
        const song = { ...baseSong, info: [{ type: 'sref', value: 'John 3:16; Romans 5:8' }] };
        renderWithProviders(<SongInfoSide update_item_refs={vi.fn()} related_songs={[]} song={song} on_filter_change={vi.fn()} />);

        const links = screen.getAllByRole('link');
        expect(links.map((link) => link.textContent)).toEqual(['John 3:16', 'Romans 5:8']);
        expect(links[0]).toHaveAttribute('href', 'https://www.biblegateway.com/passage/?search=John%203%3A16&version=ESV');
        expect(screen.queryByRole('button', { name: 'Bible version' })).toBeNull();
    });

    it('handles song top info with undefined info', () => {
        const { container } = renderWithProviders(<SongTopInfoSection song={{ id: 1, lang: 'en' } as any} />);
        expect(container.querySelector('#song-info-top')?.children).toHaveLength(0);
    });

    it('toggles favourite state and icon', () => {
        favourites[1] = true;
        renderWithProviders(<FavouriteButton song={{ id: 1, lang: 'en' } as any} />);
        expect(screen.getByTestId('icon-fav')).toBeInTheDocument();
        const favourite_button = screen.getByText('My Favourite').closest('button');
        expect(favourite_button).toHaveClass('favourite-button');
        expect(favourite_button).toHaveAttribute('data-icon', 'error');
        fireEvent.click(screen.getByText('My Favourite'));
        expect(setFavouriteMock).toHaveBeenCalledWith(1, false);
        expect(songFeedbackMock).toHaveBeenCalledWith('favourite', 1);
        expect(screen.getByTestId('icon-not-fav')).toBeInTheDocument();

        fireEvent.click(screen.getByText('My Favourite'));
        expect(setFavouriteMock).toHaveBeenLastCalledWith(1, true);
        expect(screen.getByTestId('icon-fav')).toBeInTheDocument();
        expect(songFeedbackMock).toHaveBeenCalledTimes(2);
    });

    it('places the rating section above the tags section', async () => {
        await loadSidebar();
        const song = { ...baseSong, rating: 40, tags: [{ id: 1, tag: 'praise' }] };
        renderWithProviders(<SongInfoSide update_item_refs={vi.fn()} related_songs={[]} song={song} on_filter_change={vi.fn()} />);

        const rating = document.querySelector('.rating-section')!;
        const tags = screen.getByText('Tags').closest('.sidebar-header')!;
        expect(rating.compareDocumentPosition(tags) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('styles sidebar download and video buttons', async () => {
        await loadSidebar();
        const song = {
            ...baseSong,
            files: [
                { type: 'sheetpdf', id: 20, path: '/sheet/a.pdf', download_path: '/downloads/a.pdf' },
                { type: 'video', id: 30, path: 'https://youtube.com/watch?v=abc' },
            ],
        };
        youtubeIds = { 30: 'yt123' };
        renderWithProviders(<SongInfoSide update_item_refs={vi.fn()} related_songs={[]} song={song} on_filter_change={vi.fn()} />);
        expect(screen.getByRole('button', { name: 'Download' })).toHaveClass('sidebar-media-button');
        expect(screen.getByRole('button', { name: 'Youtube' })).toHaveClass('sidebar-media-button');
        expect(screen.getByRole('button', { name: 'Download' }).closest('.sidebar-header-content')).not.toHaveClass('one-line');
        expect(screen.getByRole('button', { name: 'Youtube' }).closest('.sidebar-header-content')).not.toHaveClass('one-line');
    });

    it('updates song rating and emits the rating event', () => {
        ratings[1] = 3;
        const song = { ...baseSong, rating: 45 };
        renderWithProviders(<SongInfoSide update_item_refs={vi.fn()} related_songs={[]} song={song} on_filter_change={vi.fn()} />);
        expect(screen.getByText(/\(4.5\)/)).toBeInTheDocument();
        expect(screen.getByLabelText('1 Star')).toBeInTheDocument();
        const star = screen.getByLabelText('2 Stars');
        fireEvent.click(star);
        expect(setRatingMock).toHaveBeenCalledWith(1, 2);
        expect(ratingEventMock).toHaveBeenCalledWith([1, 2], 1);
        expect(star).toHaveAttribute('aria-checked', 'true');
        expect(screen.getAllByTestId('icon-star')).toHaveLength(2);
    });

    it('previews rating stars on hover without saving until a star is clicked', () => {
        ratings[1] = 2;
        renderWithProviders(<SongInfoSide update_item_refs={vi.fn()} related_songs={[]} song={{ ...baseSong, rating: 45 }} on_filter_change={vi.fn()} />);
        const stars = screen.getAllByRole('radio');
        expect(screen.getAllByTestId('icon-star')).toHaveLength(2);
        setRatingMock.mockClear();

        fireEvent.mouseEnter(stars[3]);
        expect(screen.getAllByTestId('icon-star')).toHaveLength(4);
        expect(stars[3]).toHaveAttribute('aria-checked', 'false');
        expect(setRatingMock).not.toHaveBeenCalled();
        expect(ratingEventMock).not.toHaveBeenCalled();

        fireEvent.mouseLeave(document.querySelector('.rating-stars')!);
        expect(screen.getAllByTestId('icon-star')).toHaveLength(2);
        expect(setRatingMock).not.toHaveBeenCalled();

        fireEvent.mouseEnter(stars[4]);
        expect(screen.getAllByTestId('icon-star')).toHaveLength(5);
        expect(setRatingMock).not.toHaveBeenCalled();
        fireEvent.click(stars[4]);
        expect(setRatingMock).toHaveBeenCalledWith(1, 5);
        expect(ratingEventMock).toHaveBeenCalledWith([1, 5], 1);
        expect(stars[4]).toHaveAttribute('aria-checked', 'true');
    });

    it('shows only matching translations until Show all is clicked', () => {
        const related = [
            { id: 2, lang: 'fr', is_original: 0 },
            { id: 3, lang: 'de', is_original: 0 },
            { id: 4, lang: 'es', is_original: 0 },
        ];
        const { unmount } = renderWithProviders(
            <SongInfoSide update_item_refs={vi.fn()} related_songs={related as any} song={{ ...baseSong, lang: 'en' }} on_filter_change={vi.fn()} />,
        );
        expect(screen.getByTestId('song-link-2')).toBeInTheDocument();
        expect(screen.queryByTestId('song-link-3')).toBeNull();
        const showAll = screen.getByText('Show all 3 translations');
        fireEvent.click(showAll);
        expect(screen.getByTestId('song-link-2')).toHaveAttribute('data-prefix', 'fr: ');
        expect(screen.getByTestId('song-link-3')).toHaveAttribute('data-stripe', '0');
        expect(screen.getByTestId('song-link-4')).toHaveAttribute('data-stripe', '1');
        expect(screen.queryByText('Show all 3 translations')).toBeNull();
        unmount();

        // Matching children (original or same language) are shown without the button
        const matching = [
            { id: 5, lang: 'en', is_original: 0 },
            { id: 6, lang: 'fr', is_original: 1 },
            { id: 7, lang: 'de', is_original: 0 },
        ];
        renderWithProviders(
            <SongInfoSide update_item_refs={vi.fn()} related_songs={matching as any} song={{ ...baseSong, lang: 'en' }} on_filter_change={vi.fn()} />,
        );
        expect(screen.getByTestId('song-link-5')).toBeInTheDocument();
        expect(screen.getByTestId('song-link-6')).toBeInTheDocument();
        expect(screen.getByTestId('song-link-7')).toBeInTheDocument();
        expect(screen.queryByText(/Show all/)).toBeNull();
    });

    it('shows two translations directly and hides translations when none', () => {
        const two = [
            { id: 1, lang: 'fr', is_original: 0 },
            { id: 2, lang: 'de', is_original: 0 },
        ];
        const { unmount } = renderWithProviders(
            <SongInfoSide update_item_refs={vi.fn()} related_songs={two as any} song={{ ...baseSong, lang: 'en' }} on_filter_change={vi.fn()} />,
        );
        expect(screen.getByTestId('song-link-1')).toBeInTheDocument();
        expect(screen.getByTestId('song-link-2')).toBeInTheDocument();
        expect(screen.queryByText(/Show all/)).toBeNull();
        unmount();

        renderWithProviders(<SongInfoSide update_item_refs={vi.fn()} related_songs={[]} song={{ ...baseSong }} on_filter_change={vi.fn()} />);
        expect(screen.queryByText('Translations')).toBeNull();
    });
});
