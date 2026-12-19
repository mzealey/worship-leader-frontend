import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEventSocketMock } from '../helpers/mocks/event-socket';
import { createGlobalsMock } from '../helpers/mocks/globals';
import { createLangpackMock } from '../helpers/mocks/langpack';
import { createSettingsStoreMock } from '../helpers/mocks/settings-store';
import { renderWithRouter } from '../helpers/render';

let PageSettings: typeof import('../../src/page/settings').PageSettings;
let currentDbType = 'offline';
let currentVersion = '1.0';
let dbChangeSubscribers: (() => void)[] = [];
let switchDbApiMock: ReturnType<typeof vi.fn>;

describe('PageSettings', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        currentDbType = 'offline';
        currentVersion = '1.0';
        dbChangeSubscribers = [];
        switchDbApiMock = vi.fn().mockResolvedValue({});

        vi.doMock('../../src/langpack', createLangpackMock);
        vi.doMock('../../src/globals', () => createGlobalsMock());
        vi.doMock('../../src/settings-store', () => createSettingsStoreMock());
        vi.doMock('../../src/event-socket', createEventSocketMock);
        vi.doMock('../../src/meta-db', () => ({
            get_meta_db_update_ts: () => Date.now(),
            get_meta_db: () => Promise.resolve({ tag_groups: {}, tag_mappings: {}, tags: {} }),
        }));
        vi.doMock('../../src/persistent-storage.es5', () => ({
            persistentStorage: { type: () => 'localStorage', get: vi.fn(), set: vi.fn() },
        }));
        vi.doMock('../../src/db', () => ({
            DB_AVAILABLE: Promise.resolve({
                type: () => currentDbType,
                get_version_string: () => currentVersion,
                refresh_languages: vi.fn((_force, _sync, cb) => {
                    cb(1);
                    return Promise.resolve();
                }),
            }),
            DB: Promise.resolve({
                type: () => 'offline',
                refresh_languages: vi.fn((_force, _sync, cb) => {
                    cb(1);
                    return Promise.resolve();
                }),
            }),
            on_db_change: {
                subscribe: vi.fn((fn: () => void) => {
                    dbChangeSubscribers.push(fn);
                    return { unsubscribe: vi.fn() };
                }),
            },
            on_db_languages_update: { subscribe: vi.fn(() => ({ unsubscribe: vi.fn() })) },
            on_dbload_failed: { subscribe: vi.fn(() => ({ unsubscribe: vi.fn() })) },
        }));
        vi.doMock('../../src/db-init', () => ({
            may_support_offline: () => true,
            switch_db_api: switchDbApiMock,
        }));
        vi.doMock('../../src/dual-present', () => ({
            useCast: vi.fn(() => ({ supported: false, available: false })),
            get_presentation: () => Promise.resolve({ enter_cast_mode: vi.fn() }),
        }));
        vi.doMock('../../src/util', () => ({
            is_cordova: () => false,
            date_as_utc: (d: Date) => d.toISOString(),
            clear_object: vi.fn(),
            scroll_to: vi.fn(),
        }));
        vi.doMock('../../src/component/top-bar', () => ({
            TopBar: ({ title, children }: any) => (
                <div data-testid="topbar">
                    <span>{title}</span>
                    {children}
                </div>
            ),
        }));
        vi.doMock('../../src/component/chord-color-picker', () => ({
            ChordColorPicker: () => <div data-testid="chord-color-picker" />,
        }));
        vi.doMock('../../src/component/uilanguagechooser', () => ({
            UILanguageChooser: () => <select data-testid="ui-lang-chooser" />,
        }));
        vi.doMock('../../src/page/db-langs', () => ({
            DialogDbLangs: ({ onClose }: any) => (
                <div data-testid="db-langs-dialog">
                    <button onClick={onClose}>close</button>
                </div>
            ),
        }));
        vi.doMock('../../src/component/notify', () => ({
            send_ui_notification: vi.fn(),
        }));

        const mod = await import('../../src/page/settings');
        PageSettings = mod.PageSettings;
    });

    it('renders settings page with title', () => {
        renderWithRouter(<PageSettings />);
        expect(screen.getByText('Settings')).toBeInTheDocument();
    });

    it('renders language and theme selectors', () => {
        renderWithRouter(<PageSettings />);
        expect(screen.getByText('App language')).toBeInTheDocument();
        expect(screen.getByText('setting-theme')).toBeInTheDocument();
    });

    it('renders song language button', () => {
        renderWithRouter(<PageSettings />);
        expect(screen.getByText('Choose Song Languages')).toBeInTheDocument();
    });

    it('renders display checkboxes', () => {
        renderWithRouter(<PageSettings />);
        expect(screen.getByText('Display Lyrics? (security measure for people in countries where phones may be searched)')).toBeInTheDocument();
        expect(screen.getByText('Display Chords?')).toBeInTheDocument();
        expect(screen.getByText('Hide top button text to make titles wider')).toBeInTheDocument();
    });

    it('renders contact button in topbar', () => {
        renderWithRouter(<PageSettings />);
        expect(screen.getByText('Contact')).toBeInTheDocument();
    });

    it('renders version info section', () => {
        renderWithRouter(<PageSettings />);
        const topbar = screen.getByTestId('topbar');
        expect(topbar).toBeInTheDocument();
    });

    const getDbSelect = () => {
        const label = screen.getByText('Song Database').closest('label');
        return label!.querySelector('select') as HTMLSelectElement;
    };

    it('updates database type and version info when the database changes', async () => {
        renderWithRouter(<PageSettings />);

        expect(await screen.findByText(/db: 1.0/)).toBeInTheDocument();
        await waitFor(() => expect(getDbSelect().value).toBe('offline'));

        currentDbType = 'online';
        currentVersion = '2.0';
        act(() => {
            dbChangeSubscribers.forEach((fn) => fn());
        });

        expect(await screen.findByText(/db: 2.0/)).toBeInTheDocument();
        await waitFor(() => expect(getDbSelect().value).toBe('online'));
        await waitFor(() => expect(screen.queryByText('Update Songs')).toBeNull());
    });

    it('switches database type through db-init', async () => {
        renderWithRouter(<PageSettings />);
        await waitFor(() => expect(getDbSelect().value).toBe('offline'));
        const select = getDbSelect();

        fireEvent.change(select, { target: { value: 'online' } });

        expect(switchDbApiMock).toHaveBeenCalledWith(false, true);
    });

    it('shows an error and retries when switching database type fails', async () => {
        switchDbApiMock.mockRejectedValueOnce(new Error('switch failed')).mockResolvedValueOnce({});
        renderWithRouter(<PageSettings />);
        await waitFor(() => expect(getDbSelect().value).toBe('offline'));

        fireEvent.change(getDbSelect(), { target: { value: 'online' } });

        expect(await screen.findByText('Database update failed, please check your internet connection')).toBeInTheDocument();
        fireEvent.click(screen.getByText('Retry'));

        await waitFor(() => {
            expect(switchDbApiMock).toHaveBeenCalledTimes(2);
            expect(screen.queryByText('Database update failed, please check your internet connection')).toBeNull();
        });
        expect(switchDbApiMock).toHaveBeenLastCalledWith(false, true);
    });
});
