import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18nMock } from '../helpers/mocks/i18n';

let PageSetView: typeof import('../../src/page/set-view').PageSetView;
let getSongsDetailsMock: ReturnType<typeof vi.fn>;
let getSetMock: ReturnType<typeof vi.fn>;
let getSetSongsMock: ReturnType<typeof vi.fn>;
let setDbDeleteSong: ReturnType<typeof vi.fn>;
let updateSetDbOrder: ReturnType<typeof vi.fn>;
let generateShareLink: ReturnType<typeof vi.fn>;
let dndProps: any;
let setDbUpdateCallback: (() => void) | undefined;
let dbType: string;
let shareSet: any;

const baseSet = {
    id: 1,
    name: 'My Set',
    songs: [],
    ro: 0,
    uuid: 'uuid',
    total_songs: 2,
    live: 0,
};

function createSong(id: number, title = `Song ${id}`) {
    return { id, title, lang: 'en', songxml: '<verse>x</verse>' } as any;
}

async function loadSetView() {
    vi.resetModules();
    vi.clearAllMocks();
    dbType = 'offline';
    dndProps = undefined;
    setDbUpdateCallback = undefined;
    shareSet = { ...baseSet };
    getSetSongsMock = vi.fn(() => [{ song_id: 10 }, { song_id: 20 }]);
    getSongsDetailsMock = vi.fn(async () => [createSong(20), createSong(10)]);
    getSetMock = vi.fn(async () => ({ ...shareSet }));
    setDbDeleteSong = vi.fn();
    updateSetDbOrder = vi.fn();
    generateShareLink = vi.fn((set: any, live: boolean) => `https://share/${set.id}/${live}`);

    vi.doMock('../../src/i18n', createI18nMock);
    vi.doMock('../../src/db', () => ({
        DB: Promise.resolve({ get_songs: getSongsDetailsMock }),
        DB_AVAILABLE: Promise.resolve({ type: () => dbType }),
        on_db_change: { subscribe: vi.fn(() => ({ unsubscribe: vi.fn() })) },
    }));
    vi.doMock('../../src/set-db', () => ({
        SET_DB: {
            get_songs: getSetSongsMock,
            get_set: getSetMock,
            delete_song_from_set: setDbDeleteSong,
            remove_song_from_set: vi.fn(),
            update_set_db_order: updateSetDbOrder,
        },
        on_set_db_update: {
            subscribe: vi.fn((cb: () => void) => {
                setDbUpdateCallback = cb;
                return { unsubscribe: vi.fn() };
            }),
        },
    }));
    vi.doMock('../../src/set-utils', () => ({ generate_set_share_link: generateShareLink }));
    vi.doMock('../../src/page/dialog-set-share', () => ({
        PageSetShare: ({ set, onClose, onShare }: any) => (
            <div data-testid="share-dialog" data-set={set.id}>
                <button data-testid="share-dialog-close" onClick={onClose}>
                    close
                </button>
                <button data-testid="share-dialog-share" onClick={() => onShare('https://shared/url')}>
                    share
                </button>
            </div>
        ),
    }));
    vi.doMock('../../src/page/sharer', () => ({
        PageSharer: ({ url, onClose }: any) => (
            <div data-testid="sharer" data-url={url}>
                <button data-testid="sharer-close" onClick={onClose}>
                    close
                </button>
            </div>
        ),
    }));
    vi.doMock('../../src/component/top-bar', () => ({
        TopBar: ({ title, before, children }: any) => (
            <div data-testid="topbar">
                {before}
                <span data-testid="title">{title}</span>
                {children}
            </div>
        ),
    }));
    vi.doMock('../../src/component/song-list', () => ({
        SongListLink: ({ song, children }: any) => (
            <div data-testid={`song-link-${song?.id || 'x'}`}>
                <span>{song?.title || (song?.not_loaded ? 'unknown song' : 'no title')}</span>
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
    vi.doMock('../../src/component/icons', () => ({
        Back: () => <span data-testid="icon-back" />,
        Delete: () => <span data-testid="icon-delete" />,
        Drag: () => <span data-testid="icon-drag" />,
        Present: () => <span data-testid="icon-present" />,
        Print: () => <span data-testid="icon-print" />,
        Share: () => <span data-testid="icon-share" />,
    }));
    vi.doMock('@dnd-kit/core', () => ({
        DndContext: (props: any) => {
            dndProps = props;
            return <div data-testid="dnd-context">{props.children}</div>;
        },
        MouseSensor: class {},
        TouchSensor: class {},
        closestCenter: vi.fn(),
        useSensor: vi.fn(() => ({})),
        useSensors: vi.fn(() => []),
    }));
    vi.doMock('@dnd-kit/modifiers', () => ({
        restrictToVerticalAxis: vi.fn(),
        restrictToWindowEdges: vi.fn(),
    }));
    vi.doMock('@dnd-kit/sortable', () => ({
        SortableContext: ({ children }: any) => <div data-testid="sortable-context">{children}</div>,
        useSortable: vi.fn(({ id }: any) => ({
            setNodeRef: vi.fn(),
            transform: { x: 1, y: 2, scaleX: 1, scaleY: 1 },
            attributes: { 'data-sortable-id': id },
            listeners: { onPointerDown: vi.fn() },
            transition: 'transform 100ms',
        })),
        verticalListSortingStrategy: vi.fn(),
    }));
    vi.doMock('@dnd-kit/utilities', () => ({
        CSS: { Transform: { toString: vi.fn(() => 'translate3d(0, 10px, 0)') } },
    }));

    const mod = await import('../../src/page/set-view');
    PageSetView = mod.PageSetView;
}

function swipe_left(element: Element) {
    fireEvent.touchStart(element, { touches: [{ clientX: 220, clientY: 40 }] });
    fireEvent.touchMove(element, { touches: [{ clientX: 100, clientY: 42 }] });
    fireEvent.touchEnd(element, { changedTouches: [{ clientX: 100, clientY: 42 }] });
}

function renderPage(ui = <PageSetView set_id={1} />) {
    return render(
        <MemoryRouter initialEntries={['/']}>
            <Routes>
                <Route path="/" element={ui} />
                <Route path="/print-songbook/:id" element={<div data-testid="print-page">print</div>} />
                <Route path="/set-list" element={<div data-testid="set-list-page">list</div>} />
            </Routes>
        </MemoryRouter>,
    );
}

import { render } from '@testing-library/react';

describe('PageSetView extended', () => {
    beforeEach(async () => {
        await loadSetView();
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
        document.getElementById('dnd-drag-prevents-clicks')?.remove();
    });

    it('renders live sets with the live title and print button when online', async () => {
        dbType = 'online';
        shareSet = { ...baseSet, live: 1 };
        renderPage();
        expect(await screen.findByTestId('title')).toHaveTextContent('Live Set: My Set');
        expect(screen.getByText('Print Songbook')).toBeInTheDocument();
    });

    it('sorts songs according to the set order and handles non-live share dialog', async () => {
        renderPage();
        await screen.findByTestId('song-link-10');
        const links = Array.from(document.querySelectorAll('[data-testid^="song-link-"]'));
        expect(links.map((el) => el.getAttribute('data-testid'))).toEqual(['song-link-10', 'song-link-20']);

        fireEvent.click(screen.getByText('Share'));
        expect(screen.getByTestId('share-dialog')).toHaveAttribute('data-set', '1');
        fireEvent.click(screen.getByTestId('share-dialog-share'));
        expect(screen.getByTestId('sharer')).toHaveAttribute('data-url', 'https://shared/url');

        fireEvent.click(screen.getByTestId('sharer-close'));
        expect(screen.queryByTestId('sharer')).toBeNull();

        fireEvent.click(screen.getByText('Share'));
        fireEvent.click(screen.getByTestId('share-dialog-close'));
        expect(screen.queryByTestId('share-dialog')).toBeNull();
    });

    it('shares live sets directly to the sharer', async () => {
        shareSet = { ...baseSet, live: 1 };
        renderPage();
        await screen.findByTestId('song-link-10');

        fireEvent.click(screen.getByText('Share'));

        expect(generateShareLink).toHaveBeenCalledWith(expect.objectContaining({ id: 1, live: 1 }), true);
        expect(screen.getByTestId('sharer')).toHaveAttribute('data-url', 'https://share/1/true');
    });

    it('navigates to the print songbook page when available', async () => {
        renderPage();
        const printBtn = await screen.findByText('Print Songbook');
        fireEvent.click(printBtn);
        expect(await screen.findByTestId('print-page')).toBeInTheDocument();
    });

    it('shows print without waiting for DB_AVAILABLE to resolve', async () => {
        vi.doMock('../../src/db', () => ({
            DB: Promise.resolve({ get_songs: getSongsDetailsMock }),
            DB_AVAILABLE: new Promise(() => {}),
            on_db_change: { subscribe: vi.fn(() => ({ unsubscribe: vi.fn() })) },
        }));
        vi.resetModules();
        const mod = await import('../../src/page/set-view');
        const PendingPage = mod.PageSetView;
        renderPage(<PendingPage set_id={1} />);
        expect(await screen.findByText('Print Songbook')).toBeInTheDocument();
        expect(screen.getByText('Share')).toBeInTheDocument();
    });

    it('does not throw when unmounted before DB_AVAILABLE resolves', async () => {
        let resolveDb!: (value: any) => void;
        const pending = new Promise((resolve) => {
            resolveDb = resolve;
        });
        vi.doMock('../../src/db', () => ({
            DB: Promise.resolve({ get_songs: getSongsDetailsMock }),
            DB_AVAILABLE: pending,
            on_db_change: { subscribe: vi.fn(() => ({ unsubscribe: vi.fn() })) },
        }));
        vi.resetModules();
        const mod = await import('../../src/page/set-view');
        const PendingPage = mod.PageSetView;
        const view = renderPage(<PendingPage set_id={1} />);
        view.unmount();
        resolveDb({ type: () => 'offline' });
        await Promise.resolve();
        expect(view.container).toBeEmptyDOMElement();
    });

    it('deletes songs from the set when not read-only', async () => {
        renderPage();
        await screen.findByTestId('song-link-10');

        fireEvent.click(screen.getAllByTestId('icon-delete')[0].closest('button')!);

        expect(setDbDeleteSong).toHaveBeenCalledWith(10, 1);
        expect(screen.queryByTestId('song-link-10')).toBeNull();
        expect(screen.getByTestId('song-link-20')).toBeInTheDocument();
    });

    it('puts the unhighlighted drag handle on the left of each set song', async () => {
        renderPage();
        await screen.findByTestId('song-link-10');

        const row = document.querySelector('.sortable-set-row')!;
        const drag_button = row.firstElementChild!;
        expect(drag_button).toHaveClass('set-drag-handle');
        expect(drag_button).toHaveAttribute('aria-label', 'Sort');
        expect(row.querySelector('.sortable-set-row-content [data-testid="song-link-10"]')).toBeInTheDocument();
    });

    it('swipes left on a set song to delete it', async () => {
        renderPage();
        await screen.findByTestId('song-link-10');

        swipe_left(document.querySelector('.sortable-set-row-content')!);

        expect(setDbDeleteSong).toHaveBeenCalledWith(10, 1);
        expect(screen.queryByTestId('song-link-10')).toBeNull();
    });

    it('does not swipe-delete set songs from a read-only set', async () => {
        shareSet = { ...baseSet, ro: 1 };
        renderPage();
        await screen.findByTestId('song-link-10');

        swipe_left(document.querySelector('.sortable-set-row-content')!);

        expect(setDbDeleteSong).not.toHaveBeenCalled();
        expect(screen.getByTestId('song-link-10')).toBeInTheDocument();
    });

    it('hides delete and drag controls for read-only sets', async () => {
        shareSet = { ...baseSet, ro: 1 };
        renderPage();
        await screen.findByTestId('song-link-10');
        expect(screen.queryByTestId('icon-delete')).toBeNull();
        expect(screen.queryByTestId('icon-drag')).toBeNull();
    });

    it('handles drag start, drop reordering, cancel and duplicate styles', async () => {
        renderPage();
        await screen.findByTestId('song-link-10');

        expect(dndProps).toBeDefined();
        act(() => {
            dndProps.onDragStart({ active: null });
        });
        expect(document.getElementById('dnd-drag-prevents-clicks')).toBeNull();

        act(() => {
            dndProps.onDragStart({ active: { id: 10 } });
        });
        expect(document.getElementById('dnd-drag-prevents-clicks')).toBeInTheDocument();
        // Second start does not duplicate the style
        act(() => {
            dndProps.onDragStart({ active: { id: 10 } });
        });
        expect(document.querySelectorAll('#dnd-drag-prevents-clicks')).toHaveLength(1);

        act(() => {
            dndProps.onDragEnd({ over: { id: 20 } });
        });
        expect(updateSetDbOrder).toHaveBeenCalledWith(1, [20, 10]);
        await waitFor(() => expect(document.getElementById('dnd-drag-prevents-clicks')).toBeNull());
        const links = Array.from(document.querySelectorAll('[data-testid^="song-link-"]'));
        expect(links.map((el) => el.getAttribute('data-testid'))).toEqual(['song-link-20', 'song-link-10']);

        // Dropping on the same item or nowhere does not reorder
        updateSetDbOrder.mockClear();
        act(() => {
            dndProps.onDragStart({ active: { id: 10 } });
            dndProps.onDragEnd({ over: { id: 10 } });
        });
        expect(updateSetDbOrder).not.toHaveBeenCalled();
        await waitFor(() => expect(document.getElementById('dnd-drag-prevents-clicks')).toBeNull());

        // Cancelling a drag removes styles
        act(() => {
            dndProps.onDragStart({ active: { id: 20 } });
        });
        expect(document.getElementById('dnd-drag-prevents-clicks')).toBeInTheDocument();
        act(() => {
            dndProps.onDragCancel();
        });
        await waitFor(() => expect(document.getElementById('dnd-drag-prevents-clicks')).toBeNull());
    });

    it('reloads songs without showing the full loading state on set db updates', async () => {
        renderPage();
        await screen.findByTestId('song-link-10');
        getSongsDetailsMock.mockResolvedValueOnce([createSong(10), createSong(20), createSong(30)]);
        getSetSongsMock.mockReturnValueOnce([{ song_id: 10 }, { song_id: 20 }, { song_id: 30 }]);

        act(() => {
            setDbUpdateCallback?.();
        });

        expect(await screen.findByTestId('song-link-30')).toBeInTheDocument();
        expect(screen.getByTestId('song-link-10')).toBeInTheDocument();
    });

    it('handles load failures and retries via the alert button', async () => {
        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        getSetMock.mockRejectedValueOnce(new Error('failed'));
        renderPage();

        expect(await screen.findByText('Database update failed, please check your internet connection')).toBeInTheDocument();
        expect(errorSpy).toHaveBeenCalledWith('Failed to load set', 1, expect.any(Error));

        fireEvent.click(screen.getByText('Retry'));
        expect(await screen.findByTestId('song-link-10')).toBeInTheDocument();
    });

    it('renders unknown songs returned from the DB', async () => {
        getSongsDetailsMock.mockResolvedValueOnce([{ id: 10, not_loaded: 1 }]);
        renderPage();
        expect(await screen.findByText('unknown song')).toBeInTheDocument();
    });
});
