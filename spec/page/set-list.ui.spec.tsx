import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18nMock } from '../helpers/mocks/i18n';
import { renderWithProviders } from '../helpers/render';

let SetList: typeof import('../../src/page/set-list').SetList;
let PageSetList: typeof import('../../src/page/set-list').PageSetList;
let mockSET_DB: {
    get_set_list: ReturnType<typeof vi.fn>;
};
let playerMode = false;
let generateShareMock: any;

function swipe_left(element: Element) {
    fireEvent.touchStart(element, { touches: [{ clientX: 220, clientY: 40 }] });
    fireEvent.touchMove(element, { touches: [{ clientX: 100, clientY: 42 }] });
    fireEvent.touchEnd(element, { changedTouches: [{ clientX: 100, clientY: 42 }] });
}

describe('SetList', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        playerMode = false;
        generateShareMock = vi.fn((set: any, live: boolean) => `https://example.com/${live ? 'live' : 'copy'}/${set.id}`);

        mockSET_DB = {
            get_set_list: vi.fn().mockResolvedValue([
                { id: 1, name: 'Set One', total: 3, ro: 0, uuid: 'uuid-1', songs: [{ song_id: 10 }] },
                { id: 2, name: 'Set Two', total: 5, ro: 0, shared_live: 1, live: 1, uuid: 'uuid-2', songs: [{ song_id: 20 }] },
                { id: 3, name: 'Read Only Set', total: 2, ro: 1, uuid: 'uuid-3', songs: [] },
            ]),
        };

        vi.doMock('../../src/i18n', createI18nMock);
        vi.doMock('../../src/component/router-link', () => ({
            Link: 'a',
        }));
        vi.doMock('../../src/set-db', () => ({
            SET_DB: mockSET_DB,
            on_set_db_update: {
                subscribe: vi.fn(() => ({ unsubscribe: vi.fn() })),
            },
        }));
        vi.doMock('../../src/page/dialog-set-delete', () => ({
            PageSetDelete: () => <div data-testid="set-delete-dialog" />,
        }));
        vi.doMock('../../src/page/dialog-set-rename', () => ({
            PageSetRename: () => <div data-testid="set-rename-dialog" />,
        }));
        vi.doMock('../../src/set-utils', () => ({
            generate_set_share_link: (...args: any[]) => generateShareMock(...args),
        }));
        vi.doMock('../../src/page/dialog-set-share', () => ({
            PageSetShare: ({ set, onClose, onShare }: any) => (
                <div data-testid="set-share-dialog" data-set-id={set.id}>
                    <button onClick={() => onShare?.(`https://example.com/chosen/${set.id}`)}>choose-share</button>
                    <button onClick={onClose}>close-set-share</button>
                </div>
            ),
        }));
        vi.doMock('../../src/page/sharer', () => ({
            PageSharer: ({ url, subject, title, onClose }: any) => (
                <div data-testid="set-sharer" data-url={url} data-subject={subject}>
                    <span>{title}</span>
                    <button onClick={onClose}>close-sharer</button>
                </div>
            ),
        }));
        vi.doMock('../../src/page/dialog-set-create', () => ({
            DialogSetCreate: ({ onClose, onCreated }: any) => (
                <div data-testid="set-create-dialog">
                    <button onClick={onClose}>close-create</button>
                    <button onClick={() => onCreated?.(42)}>created-create</button>
                </div>
            ),
        }));
        vi.doMock('../../src/app-mode', () => ({
            useIsPlayerMode: () => playerMode,
            useAppMode: () => (playerMode ? 'player' : 'worship'),
            getAppMode: () => (playerMode ? 'player' : 'worship'),
        }));
        vi.doMock('../../src/page/dialog-set-import-export', () => ({
            PageSetImportExport: ({ onClose }: { onClose?: () => void }) => (
                <div data-testid="set-import-export-dialog">
                    <button onClick={onClose}>close-import-export</button>
                </div>
            ),
        }));

        const mod = await import('../../src/page/set-list');
        SetList = mod.SetList;
        PageSetList = mod.PageSetList;
    });

    describe('SetList component', () => {
        it('renders list of sets', async () => {
            renderWithProviders(<SetList withActions divider />);

            expect(await screen.findByText('Set One')).toBeInTheDocument();
            expect(screen.getByText('Set Two')).toBeInTheDocument();
            expect(screen.getByText('Read Only Set')).toBeInTheDocument();
        });

        it('shows empty message when no sets', async () => {
            mockSET_DB.get_set_list.mockResolvedValue([]);

            renderWithProviders(<SetList />);

            expect(await screen.findByText("You don't have any sets yet, choose a song and click 'Add Song to Set' to make one")).toBeInTheDocument();
        });

        it('returns nothing when noEmptyText is true and no sets', async () => {
            mockSET_DB.get_set_list.mockResolvedValue([]);

            const { container } = renderWithProviders(<SetList noEmptyText />);

            await vi.waitFor(() => {
                expect(container.textContent).toBe('');
            });
        });

        it('respects maxItems limit', async () => {
            renderWithProviders(<SetList maxItems={2} />);

            await screen.findByText('Set One');
            expect(screen.getByText('Set One')).toBeInTheDocument();
            expect(screen.getByText('Set Two')).toBeInTheDocument();
            expect(screen.queryByText('Read Only Set')).toBeNull();
        });

        it('swipes left on a set to open the delete dialog', async () => {
            renderWithProviders(<SetList withActions />);
            await screen.findByText('Set One');

            swipe_left(document.querySelector('.set-list-item')!);

            expect(await screen.findByTestId('set-delete-dialog')).toBeInTheDocument();
        });

        it('ignores swipe-to-delete when actions are not available', async () => {
            renderWithProviders(<SetList />);
            await screen.findByText('Set One');

            swipe_left(document.querySelector('.set-list-item')!);

            expect(screen.queryByTestId('set-delete-dialog')).toBeNull();
        });

        it('shows a share button on every set item including inline lists', async () => {
            renderWithProviders(<SetList maxItems={2} />);
            await screen.findByText('Set One');
            expect(screen.getAllByRole('button', { name: 'Share' })).toHaveLength(2);
        });

        it('shares a live set directly in Worship Leader mode', async () => {
            renderWithProviders(<SetList />);
            await screen.findByText('Set Two');
            const shareButtons = screen.getAllByRole('button', { name: 'Share' });
            fireEvent.click(shareButtons[1]);
            expect(generateShareMock).toHaveBeenCalledWith(expect.objectContaining({ id: 2, live: 1 }), true);
            expect(screen.queryByTestId('set-share-dialog')).toBeNull();
            expect(await screen.findByTestId('set-sharer')).toHaveAttribute('data-url', 'https://example.com/live/2');
            expect(screen.getByTestId('set-sharer')).toHaveAttribute('data-subject', 'A set from Worship Leader');
            fireEvent.click(screen.getByText('close-sharer'));
            expect(screen.queryByTestId('set-sharer')).toBeNull();
        });

        it('offers copy/live sharing for a normal set item in Worship Leader mode', async () => {
            renderWithProviders(<SetList />);
            await screen.findByText('Set One');
            fireEvent.click(screen.getAllByRole('button', { name: 'Share' })[0]);
            expect(screen.getByTestId('set-share-dialog')).toHaveAttribute('data-set-id', '1');
            fireEvent.click(screen.getByText('choose-share'));
            expect(await screen.findByTestId('set-sharer')).toHaveAttribute('data-url', 'https://example.com/chosen/1');
            expect(screen.getByTestId('set-sharer')).toHaveAttribute('data-subject', 'A set from Worship Leader');
        });
    });

    describe('PageSetList component', () => {
        it('is exported as a function', () => {
            expect(typeof PageSetList).toBe('function');
        });

        it('opens and closes the import/export dialog', async () => {
            renderWithProviders(<PageSetList />);

            const button = await screen.findByRole('button', { name: 'Import/Export' });
            expect(screen.queryByTestId('set-import-export-dialog')).toBeNull();

            fireEvent.click(button);
            expect(screen.getByTestId('set-import-export-dialog')).toBeInTheDocument();

            fireEvent.click(screen.getByText('close-import-export'));
            expect(screen.queryByTestId('set-import-export-dialog')).toBeNull();
        });
    });

    describe('Player mode playlists', () => {
        it('uses playlist wording and hides live indicators', async () => {
            playerMode = true;
            renderWithProviders(<PageSetList />);

            expect(await screen.findByText('Playlists')).toBeInTheDocument();
            expect(await screen.findByText('Set One')).toBeInTheDocument();
            expect(document.querySelector('[data-testid="RssFeedIcon"]')).toBeNull();
            expect(screen.getByRole('button', { name: 'New Playlist' })).toBeInTheDocument();
            expect(screen.getByRole('button', { name: 'Import/Export' })).toBeInTheDocument();
        });

        it('shows live indicators in Worship Leader mode', async () => {
            renderWithProviders(<PageSetList />);
            expect(await screen.findByText('Sets')).toBeInTheDocument();
            await screen.findByText('Set Two');
            expect(document.querySelector('[data-testid="RssFeedIcon"]')).toBeTruthy();
        });

        it('shows Player empty playlist message', async () => {
            playerMode = true;
            mockSET_DB.get_set_list.mockResolvedValue([]);
            renderWithProviders(<SetList />);
            expect(await screen.findByText("You don't have any playlists yet. Add songs from a song page to create one.")).toBeInTheDocument();
        });

        it('opens and closes the new playlist dialog', async () => {
            playerMode = true;
            renderWithProviders(<PageSetList />);
            const button = await screen.findByRole('button', { name: 'New Playlist' });
            expect(screen.queryByTestId('set-create-dialog')).toBeNull();
            fireEvent.click(button);
            expect(screen.getByTestId('set-create-dialog')).toBeInTheDocument();
            fireEvent.click(screen.getByText('close-create'));
            expect(screen.queryByTestId('set-create-dialog')).toBeNull();

            fireEvent.click(button);
            fireEvent.click(screen.getByText('created-create'));
            expect(screen.queryByTestId('set-create-dialog')).toBeNull();
        });

        it('uses playlist wording for rename actions', async () => {
            playerMode = true;
            renderWithProviders(<SetList withActions />);
            await screen.findByText('Set One');
            const renameButtons = screen.getAllByRole('button', { name: 'Rename Playlist' });
            expect(renameButtons).toHaveLength(2);
            fireEvent.click(renameButtons[0]);
            expect(screen.getByTestId('set-rename-dialog')).toBeInTheDocument();
        });

        it('shares playlist items as copy-only links in Player mode', async () => {
            playerMode = true;
            renderWithProviders(<SetList />);
            await screen.findByText('Set One');
            fireEvent.click(screen.getAllByRole('button', { name: 'Share' })[0]);
            expect(generateShareMock).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }), false);
            expect(screen.queryByTestId('set-share-dialog')).toBeNull();
            expect(await screen.findByTestId('set-sharer')).toHaveAttribute('data-url', 'https://example.com/copy/1');
            expect(screen.getByTestId('set-sharer')).toHaveAttribute('data-subject', 'A playlist from Worship Leader');
            expect(screen.getByText('How do you want to share this?')).toBeInTheDocument();
        });
    });
});
