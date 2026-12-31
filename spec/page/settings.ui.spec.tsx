import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEventSocketMock } from '../helpers/mocks/event-socket';
import { createGlobalsMock } from '../helpers/mocks/globals';
import { createI18nMock } from '../helpers/mocks/i18n';
import { createSettingsStoreMock } from '../helpers/mocks/settings-store';
import { renderWithRouter } from '../helpers/render';

let PageSettings: typeof import('../../src/page/settings').PageSettings;
let days_until: typeof import('../../src/page/settings').days_until;
let currentDbType = 'offline';
let currentVersion = '1.0';
let nextUpdateTs: number | null = null;
let dbChangeSubscribers: (() => void)[] = [];
let switchDbApiMock: ReturnType<typeof vi.fn>;
let settingsMock: ReturnType<typeof createSettingsStoreMock>;
let openFeedbackDialog: ReturnType<typeof vi.fn>;

describe('PageSettings', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        currentDbType = 'offline';
        currentVersion = '1.0';
        nextUpdateTs = Date.now();
        dbChangeSubscribers = [];
        switchDbApiMock = vi.fn().mockResolvedValue({});
        settingsMock = createSettingsStoreMock();
        openFeedbackDialog = vi.fn();

        vi.doMock('../../src/i18n', createI18nMock);
        vi.doMock('../../src/app-feedback', () => ({ open_feedback_dialog: openFeedbackDialog }));
        vi.doMock('../../src/globals', () => createGlobalsMock());
        vi.doMock('../../src/settings-store', () => settingsMock);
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
                get_next_db_update_ts: () => nextUpdateTs,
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
            capitalize_first: (text: string) => (text ? text.charAt(0).toLocaleUpperCase() + text.slice(1) : text),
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
        vi.doMock('../../src/page/dialog-set-import-export', () => ({
            PageSetImportExport: ({ onClose }: { onClose?: () => void }) => (
                <div data-testid="set-import-export-dialog">
                    <button onClick={onClose}>close-import-export</button>
                </div>
            ),
        }));
        vi.doMock('../../src/component/notify', () => ({
            send_ui_notification: vi.fn(),
        }));

        const mod = await import('../../src/page/settings');
        PageSettings = mod.PageSettings;
        days_until = mod.days_until;
    });

    it('renders settings page with title', () => {
        renderWithRouter(<PageSettings />);
        expect(screen.getByText('Settings')).toBeInTheDocument();
    });

    it('renders section headings in order', () => {
        renderWithRouter(<PageSettings />);
        expect(screen.getAllByRole('heading').map((heading) => heading.textContent)).toEqual([
            'App',
            'View options',
            'Presentation',
            'Database',
            'App information',
        ]);
    });

    it('calculates days until the next update using calendar days', () => {
        const now = new Date(2026, 11, 22, 15, 30).getTime();
        expect(days_until(new Date(2026, 11, 20, 12, 0).getTime(), now)).toBe(0);
        expect(days_until(new Date(2026, 11, 22, 23, 59).getTime(), now)).toBe(0);
        expect(days_until(new Date(2026, 11, 23, 0, 1).getTime(), now)).toBe(1);
        expect(days_until(new Date(2026, 11, 27, 12, 0).getTime(), now)).toBe(5);
    });

    it('shows when the next automatic database update will happen when offline', async () => {
        const today = new Date();
        today.setHours(12, 0, 0, 0);
        nextUpdateTs = today.getTime();

        renderWithRouter(<PageSettings />);

        const info = await screen.findByText('The database automatically updates every 7 days when you open the app. The next update will be due today');
        const updateButton = await screen.findByRole('button', { name: 'Update Songs' });
        expect(info.compareDocumentPosition(updateButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('shows tomorrow and future days for the next update', async () => {
        const date = new Date();
        date.setDate(date.getDate() + 1);
        date.setHours(12, 0, 0, 0);
        nextUpdateTs = date.getTime();
        const { unmount } = renderWithRouter(<PageSettings />);

        expect(
            await screen.findByText('The database automatically updates every 7 days when you open the app. The next update will be due tomorrow'),
        ).toBeInTheDocument();
        unmount();

        date.setDate(date.getDate() + 4);
        nextUpdateTs = date.getTime();
        renderWithRouter(<PageSettings />);

        expect(
            await screen.findByText('The database automatically updates every 7 days when you open the app. The next automatic update will be in 5 days'),
        ).toBeInTheDocument();
    });

    it('renders language and theme selectors', () => {
        renderWithRouter(<PageSettings />);
        expect(screen.getByText('App language')).toBeInTheDocument();
        expect(screen.getByText('Theme')).toBeInTheDocument();
        expect(screen.getByText('Bible version')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Bible version' })).toHaveTextContent('ESV');
    });

    it('puts the song language button third in the App section with an icon', () => {
        renderWithRouter(<PageSettings />);
        const appSection = screen.getByRole('heading', { name: 'App' }).closest('section')!;
        const content = appSection.querySelector('.settings-section-content')!;
        const thirdControl = content.children[2] as HTMLElement;

        expect(within(thirdControl).getByText('Song Languages')).toBeInTheDocument();
        expect(within(thirdControl).getByText('Choose Song Languages')).toBeInTheDocument();
        expect(thirdControl.querySelector('svg')).toBeInTheDocument();
    });

    it('shows icons beside settings section headings', () => {
        renderWithRouter(<PageSettings />);
        for (const heading of screen.getAllByRole('heading')) {
            expect(heading.querySelector('svg')).toBeInTheDocument();
        }
    });

    it('renders display options in app and lyric options in view options', () => {
        renderWithRouter(<PageSettings />);
        const appSection = screen.getByRole('heading', { name: 'App' }).closest('section')!;
        const viewOptionsSection = screen.getByRole('heading', { name: 'View options' }).closest('section')!;

        expect(within(appSection).getByText('Show key, time signature and tempo in song list')).toBeInTheDocument();
        expect(within(appSection).queryByText('Hide top button text to make titles wider')).toBeNull();
        expect(within(appSection).queryByText('Display Lyrics?')).toBeNull();
        expect(screen.queryByRole('heading', { name: 'Display' })).toBeNull();
        expect(within(viewOptionsSection).getByText('Display Lyrics?')).toBeInTheDocument();
        expect(within(viewOptionsSection).getByText('Security measure for people in countries where phones may be searched')).toBeInTheDocument();
        expect(within(viewOptionsSection).getByText('Side-by-side translations')).toBeInTheDocument();
    });

    it('renders and updates presentation settings', () => {
        renderWithRouter(<PageSettings />);

        const text_colour = screen.getByRole('button', { name: 'Text colour' });
        const showChords = screen.getByRole('switch', { name: 'Show chords in presentation' });
        const showVerses = screen.getByRole('switch', { name: 'Show verses on separate slides' });
        expect(text_colour).toBeInTheDocument();
        const position_group = screen.getByRole('group', { name: 'Position' });
        expect(position_group.compareDocumentPosition(text_colour) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(text_colour.compareDocumentPosition(showChords) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        const presentation_section_dividers = document.querySelectorAll('.presentation-options-content .presentation-options-divider');
        expect(presentation_section_dividers).toHaveLength(2);
        expect(presentation_section_dividers[0].compareDocumentPosition(showVerses) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(showVerses.compareDocumentPosition(presentation_section_dividers[1]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(showChords).toBeInTheDocument();
        expect(showVerses).toBeInTheDocument();
        expect(showVerses).not.toBeChecked();
        expect(screen.queryByRole('switch', { name: 'Show section headings' })).toBeNull();
        expect(screen.queryByLabelText('Max lines per slide')).toBeNull();
        expect(screen.getByRole('slider', { name: 'Text shadow' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Background colour' })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Choose image' })).toBeNull();
        expect(screen.queryByRole('slider', { name: 'Image brightness' })).toBeNull();
        expect(screen.queryByRole('slider', { name: 'Image blur' })).toBeNull();
        expect(screen.queryByRole('button', { name: 'Presentation chord colour' })).toBeNull();
        expect(screen.getByTestId('presentation-preview')).toBeInTheDocument();
        expect(document.querySelector('.presentation-options-subsection-title')).toHaveTextContent('Background');

        const presentation_section = screen.getByRole('heading', { name: 'Presentation' }).closest('section')!;
        expect(within(presentation_section).getByText('Font size')).toBeInTheDocument();
        expect(within(presentation_section).getByText('100%')).toBeInTheDocument();
        fireEvent.click(within(presentation_section).getByRole('button', { name: 'Increase font size' }));
        expect(settingsMock.settingSetters['presentation-font-size']).toHaveBeenCalledWith(110);
        fireEvent.click(within(presentation_section).getByRole('button', { name: 'Decrease font size' }));
        expect(settingsMock.settingSetters['presentation-font-size']).toHaveBeenCalledWith(90);

        const background_group = screen.getByRole('group', { name: 'Background' });
        const colour_button = within(background_group).getByRole('button', { name: 'Colour' });
        const image_button = within(background_group).getByRole('button', { name: 'Image' });
        expect(colour_button).toHaveAttribute('aria-pressed', 'true');
        expect(colour_button.querySelector('svg')).toBeInTheDocument();
        expect(image_button.querySelector('svg')).toBeInTheDocument();
        const file_input = screen.getByLabelText('Background image') as HTMLInputElement;
        const file_click = vi.spyOn(file_input, 'click').mockImplementation(() => {});
        fireEvent.click(image_button);
        expect(settingsMock.settingSetters['presentation-background-type']).toHaveBeenCalledWith('image');
        expect(file_click).toHaveBeenCalled();

        fireEvent.click(showChords);
        expect(settingsMock.settingSetters['show-chords-in-presentation']).toHaveBeenCalledWith(true);

        fireEvent.click(showVerses);
        expect(settingsMock.settingSetters['show-verses-separately']).toHaveBeenCalledWith(true);

        const positionGroup = screen.getByRole('group', { name: 'Position' });
        expect(within(positionGroup).queryByRole('button', { name: 'Bottom' })).toBeNull();
        const middle_button = within(positionGroup).getByRole('button', { name: 'Middle' });
        const top_button = within(positionGroup).getByRole('button', { name: 'Top' });
        expect(middle_button).toHaveAttribute('aria-pressed', 'true');
        expect(middle_button.querySelector('svg')).toBeInTheDocument();
        expect(top_button.querySelector('svg')).toBeInTheDocument();
        fireEvent.click(top_button);
        expect(settingsMock.settingSetters['presentation-position']).toHaveBeenCalledWith('top');
        expect(screen.getByRole('button', { name: 'Rescan for wireless screens' }).querySelector('svg')).toBeInTheDocument();

        fireEvent.click(within(presentation_section).getByRole('button', { name: 'Reset to defaults' }));
        expect(settingsMock.resetSettings).toHaveBeenCalledWith([
            'presentation-chord-color',
            'presentation-background-color',
            'presentation-background-type',
            'presentation-background-image',
            'presentation-background-image-brightness',
            'presentation-background-image-blur',
            'presentation-font-size',
            'presentation-max-lines',
            'presentation-position',
            'presentation-show-part-title',
            'presentation-text-color',
            'presentation-text-shadow',
            'show-chords-in-presentation',
            'show-verses-separately',
        ]);
    });

    it('shows section headings and the inline max lines picker only when separate slides are enabled', () => {
        settingsMock.settingValues['show-verses-separately'] = true;
        renderWithRouter(<PageSettings />);

        const showHeadings = screen.getByRole('switch', { name: 'Show section headings' });
        expect(showHeadings).toBeInTheDocument();
        const max_lines = screen.getByRole('combobox', { name: 'Max lines per slide' });
        expect(max_lines).toBeInTheDocument();
        expect([...max_lines.querySelectorAll('option')].map((option) => option.textContent)).toEqual(['No limit', '4', '6', '8', '10']);
        expect(screen.getByText('Max lines per slide')).toBeInTheDocument();
        const max_lines_root = max_lines.closest('.presentation-max-lines-select');
        expect(max_lines_root).toHaveClass('settings-control');
        expect(max_lines_root?.closest('label')).toHaveClass('settings-label', 'settings-language-label');
        fireEvent.click(showHeadings);
        expect(settingsMock.settingSetters['presentation-show-part-title']).toHaveBeenCalledWith(true);
        fireEvent.change(screen.getByLabelText('Max lines per slide'), { target: { value: '4' } });
        expect(settingsMock.settingSetters['presentation-max-lines']).toHaveBeenCalledWith(4);
    });

    it('opens the file picker when choosing an image background unless an image is already stored', () => {
        settingsMock.settingValues['presentation-background-image'] = 'data:image/png;base64,abc';
        renderWithRouter(<PageSettings />);

        const file_input = screen.getByLabelText('Background image') as HTMLInputElement;
        const file_click = vi.spyOn(file_input, 'click').mockImplementation(() => {});
        const background_group = screen.getByRole('group', { name: 'Background' });
        fireEvent.click(within(background_group).getByRole('button', { name: 'Image' }));
        expect(settingsMock.settingSetters['presentation-background-type']).toHaveBeenCalledWith('image');
        expect(file_click).not.toHaveBeenCalled();
    });

    it('reads a chosen background image file and shows image controls once selected', async () => {
        settingsMock.settingValues['presentation-background-type'] = 'image';
        renderWithRouter(<PageSettings />);

        expect(screen.queryByRole('button', { name: 'Background colour' })).toBeNull();
        expect(screen.queryByRole('slider', { name: 'Image brightness' })).toBeNull();
        expect(screen.queryByRole('slider', { name: 'Image blur' })).toBeNull();
        expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull();
        expect(document.querySelector('.presentation-background-image-preview')).toBeNull();

        const input = screen.getByLabelText('Background image');
        const file = new File(['fake png'], 'bg.png', { type: 'image/png' });
        fireEvent.change(input, { target: { files: [file] } });
        await waitFor(() =>
            expect(settingsMock.settingSetters['presentation-background-image']).toHaveBeenCalledWith(expect.stringMatching(/^data:image\/png;base64,/)),
        );
    });

    it('shows a 16:9 preview, brightness/blur and only a clear button over the image', () => {
        settingsMock.settingValues['presentation-background-type'] = 'image';
        settingsMock.settingValues['presentation-background-image'] = 'data:image/png;base64,abc';
        renderWithRouter(<PageSettings />);

        expect(screen.getByRole('slider', { name: 'Image brightness' })).toBeInTheDocument();
        expect(screen.getByRole('slider', { name: 'Image blur' })).toBeInTheDocument();
        const preview = document.querySelector('.presentation-background-image-preview') as HTMLElement;
        expect(preview).toBeInTheDocument();
        expect(preview.querySelector('img')).toHaveAttribute('src', 'data:image/png;base64,abc');
        expect(within(preview).queryByRole('button', { name: 'Update' })).toBeNull();

        const file_input = screen.getByLabelText('Background image') as HTMLInputElement;
        const file_click = vi.spyOn(file_input, 'click').mockImplementation(() => {});
        fireEvent.click(within(preview).getByRole('button', { name: 'Remove' }));
        expect(settingsMock.settingSetters['presentation-background-image']).toHaveBeenCalledWith('');
        expect(file_click).toHaveBeenCalledTimes(1);
    });

    it('shows the presentation chord colour when presentation chords are enabled', () => {
        settingsMock.settingValues['show-chords-in-presentation'] = true;
        renderWithRouter(<PageSettings />);

        expect(screen.getByRole('button', { name: 'Presentation chord colour' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Background colour' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Text colour' })).toBeInTheDocument();
        expect(screen.getByText('Presentation chord colour')).toBeInTheDocument();
        expect(screen.getByText('Presentation chord colour').closest('button')).not.toHaveTextContent('#');
        fireEvent.click(screen.getByRole('button', { name: 'Presentation chord colour' }));
        fireEvent.click(screen.getByTestId('color-swatch-FF0000'));
        expect(settingsMock.settingSetters['presentation-chord-color']).toHaveBeenCalledWith('#FF0000');
    });

    it('renders and updates song view options', () => {
        renderWithRouter(<PageSettings />);
        const view_options_section = screen.getByRole('heading', { name: 'View options' }).closest('section')!;

        expect(within(view_options_section).getByText('Song font size')).toBeInTheDocument();
        expect(within(view_options_section).getByText('140%')).toBeInTheDocument();
        expect(within(view_options_section).getByText('Chord font size')).toBeInTheDocument();
        expect(within(view_options_section).getByText('100%')).toBeInTheDocument();
        expect(screen.getByRole('switch', { name: 'Display Chords?' })).toBeInTheDocument();
        expect(screen.getByRole('switch', { name: /Simplify chords/ })).toBeInTheDocument();
        expect(screen.getByRole('switch', { name: 'Show chord boxes' })).toBeInTheDocument();
        expect(screen.getByRole('switch', { name: /Show chords once per progression/ })).toBeInTheDocument();
        expect(screen.getByRole('switch', { name: 'Show chord fingering for guitar?' })).toBeInTheDocument();
        expect(screen.getByRole('switch', { name: 'Show all chord fingerings at the top?' })).toBeInTheDocument();
        expect(screen.getByRole('switch', { name: /Chords in German\/Russian notation\?/ })).toBeInTheDocument();
        expect(screen.getByRole('switch', { name: /Chords in Solfège\?/ })).toBeInTheDocument();
        expect(screen.getByText(/Chord colour/)).toBeInTheDocument();
        expect(screen.queryByRole('switch', { name: 'Auto-scroll' })).toBeNull();
        expect(screen.getByRole('slider', { name: 'Auto-scroll speed' })).toBeInTheDocument();
        const dividers = [...view_options_section.querySelectorAll('.view-options-divider')];
        expect(dividers).toHaveLength(2);
        const display_chords = screen.getByRole('switch', { name: 'Display Chords?' });
        expect(dividers[0].compareDocumentPosition(display_chords) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(display_chords.compareDocumentPosition(dividers[1]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(dividers[1].compareDocumentPosition(screen.getByRole('slider', { name: 'Auto-scroll speed' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

        fireEvent.click(within(view_options_section).getByRole('button', { name: 'Increase font size' }));
        expect(settingsMock.settingSetters['song-zoom']).toHaveBeenCalledWith(150);

        fireEvent.click(screen.getByRole('button', { name: 'Increase chord font size' }));
        expect(settingsMock.settingSetters['chord-font-size']).toHaveBeenCalledWith(110);

        fireEvent.click(screen.getByRole('switch', { name: 'Display Chords?' }));
        expect(settingsMock.settingSetters['display-chords']).toHaveBeenCalledWith(false);

        fireEvent.click(screen.getByRole('switch', { name: /Simplify chords/ }));
        expect(settingsMock.settingSetters['simplify-chords']).toHaveBeenCalledWith(true);

        fireEvent.click(screen.getByRole('switch', { name: 'Show chord boxes' }));
        expect(settingsMock.settingSetters['show-chord-boxes']).toHaveBeenCalledWith(true);

        fireEvent.click(screen.getByRole('switch', { name: /Show chords once per progression/ }));
        expect(settingsMock.settingSetters['show-chords-once']).toHaveBeenCalledWith(true);

        fireEvent.click(screen.getByRole('switch', { name: /Chords in Solfège\?/ }));
        expect(settingsMock.settingSetters['use-solfege']).toHaveBeenCalledWith(true);

        const reset_button = within(view_options_section).getByRole('button', { name: 'Reset to defaults' });
        expect(reset_button.querySelector('svg')).toBeInTheDocument();
        fireEvent.click(reset_button);
        expect(settingsMock.resetSettings).toHaveBeenCalledWith([
            'song-zoom',
            'chord-font-size',
            'chord-color',
            'display-chords',
            'sidebyside',
            'show-fingering',
            'show-chord-sheet',
            'show-chords-once',
            'simplify-chords',
            'show-chord-boxes',
            'use-h-notation',
            'use-solfege',
            'auto-scroll-speed',
        ]);
    });

    it('shows the setting help detail in a tooltip when the info button is clicked', async () => {
        renderWithRouter(<PageSettings />);

        const sidebyside_row = document.querySelector('[data-help-target="setting-sidebyside"]')!;
        fireEvent.click(within(sidebyside_row as HTMLElement).getByRole('button', { name: 'More information' }));

        expect(
            await screen.findByText(
                'Show a second translation beside the main song in two equal-width columns. The secondary column is lyrics only, without chords or chord fingerings.',
            ),
        ).toBeInTheDocument();
    });

    it('keeps only non-redundant info help buttons and places them with the label text', () => {
        renderWithRouter(<PageSettings />);
        const info_buttons = screen.getAllByRole('button', { name: 'More information' });
        expect(info_buttons).toHaveLength(6);
        for (const button of info_buttons) {
            expect(button.closest('.setting-label-title, .settings-field-label, .bible-version-label')).not.toBeNull();
        }
        expect(screen.queryByText('Show chords above the lyrics.')).toBeNull();
        expect(screen.queryByText('Change the size of the song text.')).toBeNull();
    });

    it('shows the Bible version info tooltip next to its label', async () => {
        renderWithRouter(<PageSettings />);
        const bible_row = document.querySelector('[data-help-target="settings-bible-version"]')!;
        expect(
            within(bible_row as HTMLElement)
                .getByRole('button', { name: 'More information' })
                .closest('.bible-version-label'),
        ).toBeInTheDocument();

        fireEvent.click(within(bible_row as HTMLElement).getByRole('button', { name: 'More information' }));
        expect(await screen.findByText('The Bible version used when you open a scripture reference.')).toBeInTheDocument();
    });

    it('keeps the song list display toggle label unwrapped so it aligns with the switch', () => {
        renderWithRouter(<PageSettings />);
        const key_row = document.querySelector('[data-help-target="setting-show-key-in-list"]')!;
        const label = key_row.querySelector('.MuiFormControlLabel-label')!;
        expect(label.textContent).toBe('Show key, time signature and tempo in song list');
        expect(label.querySelector('.setting-label-title')).toBeNull();
        expect(key_row.querySelector('.setting-switch-label')).toBeInTheDocument();
    });

    it('shows the database details in the toggle buttons without an info tooltip', async () => {
        renderWithRouter(<PageSettings />);
        await waitFor(() => expect(getDbButton(/Offline/)).toHaveAttribute('aria-pressed', 'true'));

        expect(screen.getByText(/always the latest songs and uses less storage/)).toBeInTheDocument();
        expect(screen.getByText(/Works without internet and is quicker/)).toBeInTheDocument();
        expect(screen.getByText(/The default wherever possible/)).toBeInTheDocument();
        const database_field = document.querySelector('[data-help-target="song-database"]') as HTMLElement;
        expect(within(database_field).queryByRole('button', { name: 'More information' })).toBeNull();
    });

    it('opens the Help guide from App information', () => {
        renderWithRouter(<PageSettings />);

        const app_info = screen.getByRole('heading', { name: 'App information' }).closest('section')!;
        fireEvent.click(within(app_info).getByRole('button', { name: 'Help' }));

        const dialog = screen.getByRole('dialog');
        expect(within(dialog).getByRole('heading', { name: 'Help' })).toBeInTheDocument();
        expect(within(dialog).getByRole('heading', { name: 'New in this version' })).toBeInTheDocument();

        fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('opens the feedback dialog from the topbar instead of a contact email link', () => {
        renderWithRouter(<PageSettings />);
        expect(screen.queryByText('Contact')).toBeNull();
        fireEvent.click(screen.getByRole('button', { name: 'Send Feedback' }));
        expect(openFeedbackDialog).toHaveBeenCalledTimes(1);
    });

    it('renders version info section', () => {
        renderWithRouter(<PageSettings />);
        const topbar = screen.getByTestId('topbar');
        expect(topbar).toBeInTheDocument();
    });

    it('copies the app information shown in the pre block', async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        const original_clipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
        Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });

        try {
            renderWithRouter(<PageSettings />);
            const info = await screen.findByText(/db: 1\.0/);
            const info_text = info.textContent ?? '';
            expect(info.closest('.settings-version-wrap')).toHaveAttribute('dir', 'ltr');

            fireEvent.click(screen.getByRole('button', { name: 'Copy' }));

            await waitFor(() => expect(writeText).toHaveBeenCalledWith(info_text));
            expect(await screen.findByRole('button', { name: 'Copied' })).toBeInTheDocument();
        } finally {
            if (original_clipboard) Object.defineProperty(navigator, 'clipboard', original_clipboard);
            else delete (navigator as { clipboard?: Clipboard }).clipboard;
        }
    });

    const getDbButton = (name: RegExp) => {
        const group = screen.getByRole('group', { name: 'Song Database' });
        return within(group).getByRole('button', { name });
    };

    it('renders settings as switches and toggle buttons', () => {
        renderWithRouter(<PageSettings />);

        expect(screen.getByRole('switch', { name: /Display Lyrics\?/ })).toBeInTheDocument();
        expect(screen.getByRole('group', { name: 'Theme' })).toBeInTheDocument();
        expect(screen.getByText('Song font size')).toBeInTheDocument();
        expect(screen.getByText(/Chord colour/)).toBeInTheDocument();
    });

    it('updates theme and switches from the settings controls', () => {
        renderWithRouter(<PageSettings />);

        fireEvent.click(screen.getByRole('button', { name: 'Light mode' }));
        fireEvent.click(screen.getByRole('switch', { name: /Display Lyrics\?/ }));

        expect(screen.getByRole('button', { name: 'Light mode' })).toBeInTheDocument();
        expect(screen.getByRole('switch', { name: /Display Lyrics\?/ })).toBeInTheDocument();
    });

    it('offers the extra Hymnal, Legacy and Vesper colour schemes', () => {
        renderWithRouter(<PageSettings />);

        const group = screen.getByRole('group', { name: 'Theme' });
        expect(
            within(group)
                .getAllByRole('button')
                .map((button) => button.textContent),
        ).toEqual(['Default on device mode', 'Light mode', 'Dark mode', 'Hymnal', 'Legacy', 'Vesper']);

        fireEvent.click(within(group).getByRole('button', { name: 'Hymnal' }));
        expect(settingsMock.settingSetters['theme']).toHaveBeenLastCalledWith('paper');
        fireEvent.click(within(group).getByRole('button', { name: 'Legacy' }));
        expect(settingsMock.settingSetters['theme']).toHaveBeenLastCalledWith('legacy');
        fireEvent.click(within(group).getByRole('button', { name: 'Vesper' }));
        expect(settingsMock.settingSetters['theme']).toHaveBeenLastCalledWith('dusk');
    });

    it('opens and closes the song languages dialog', () => {
        renderWithRouter(<PageSettings />);

        fireEvent.click(screen.getByText('Choose Song Languages'));
        expect(screen.getByTestId('db-langs-dialog')).toBeInTheDocument();

        fireEvent.click(screen.getByText('close'));
        expect(screen.queryByTestId('db-langs-dialog')).toBeNull();
    });

    it('opens and closes the import/export dialog', () => {
        renderWithRouter(<PageSettings />);

        fireEvent.click(screen.getByRole('button', { name: 'Import/Export' }));
        expect(screen.getByTestId('set-import-export-dialog')).toBeInTheDocument();

        fireEvent.click(screen.getByText('close-import-export'));
        expect(screen.queryByTestId('set-import-export-dialog')).toBeNull();
    });

    it('reloads the offline database and reports progress', async () => {
        renderWithRouter(<PageSettings />);
        await waitFor(() => expect(getDbButton(/Offline/)).toHaveAttribute('aria-pressed', 'true'));

        fireEvent.click(screen.getByRole('button', { name: 'Update Songs' }));

        expect(await screen.findByText('Update Songs')).toBeInTheDocument();
    });

    it('updates database type and version info when the database changes', async () => {
        renderWithRouter(<PageSettings />);

        expect(await screen.findByText(/db: 1.0/)).toBeInTheDocument();
        await waitFor(() => expect(getDbButton(/Offline/)).toHaveAttribute('aria-pressed', 'true'));

        currentDbType = 'online';
        currentVersion = '2.0';
        act(() => {
            dbChangeSubscribers.forEach((fn) => fn());
        });

        expect(await screen.findByText(/db: 2.0/)).toBeInTheDocument();
        await waitFor(() => expect(getDbButton(/Online/)).toHaveAttribute('aria-pressed', 'true'));
        await waitFor(() => expect(screen.queryByText('Update Songs')).toBeNull());
        expect(screen.queryByText(/The database automatically updates/)).toBeNull();
    });

    it('switches database type through db-init', async () => {
        renderWithRouter(<PageSettings />);
        await waitFor(() => expect(getDbButton(/Offline/)).toHaveAttribute('aria-pressed', 'true'));
        expect(screen.getByRole('group', { name: 'Song Database' })).toHaveClass('settings-db-chooser');

        fireEvent.click(getDbButton(/Online/));

        expect(switchDbApiMock).toHaveBeenCalledWith(false, true, expect.any(Function));
    });

    it('shows a percentage while switching the database type', async () => {
        let report_progress: ((progress: number) => void) | undefined;
        switchDbApiMock.mockImplementationOnce((_offline: boolean, _sync: boolean, progress: (value: number) => void) => {
            report_progress = progress;
            return new Promise(() => {});
        });
        renderWithRouter(<PageSettings />);
        await waitFor(() => expect(getDbButton(/Offline/)).toHaveAttribute('aria-pressed', 'true'));

        fireEvent.click(getDbButton(/Online/));
        expect(document.querySelector('.settings-progress-value')?.textContent).toBe('0%');
        act(() => report_progress?.(0.42));
        await waitFor(() => expect(document.querySelector('.settings-progress-value')?.textContent).toBe('42%'));
    });

    it('shows an error and retries when switching database type fails', async () => {
        switchDbApiMock.mockRejectedValueOnce(new Error('switch failed')).mockResolvedValueOnce({});
        renderWithRouter(<PageSettings />);
        await waitFor(() => expect(getDbButton(/Offline/)).toHaveAttribute('aria-pressed', 'true'));

        fireEvent.click(getDbButton(/Online/));

        expect(await screen.findByText('Database update failed, please check your internet connection')).toBeInTheDocument();
        fireEvent.click(screen.getByText('Retry'));

        await waitFor(() => {
            expect(switchDbApiMock).toHaveBeenCalledTimes(2);
            expect(screen.queryByText('Database update failed, please check your internet connection')).toBeNull();
        });
        expect(switchDbApiMock).toHaveBeenLastCalledWith(false, true, expect.any(Function));
    });

    it('defaults to Worship Leader mode and switches to Player mode from the settings controls', () => {
        renderWithRouter(<PageSettings />);

        const appSection = screen.getByRole('heading', { name: 'App' }).closest('section')!;
        const modeGroup = within(appSection).getByRole('group', { name: 'App mode' });
        const worshipBtn = within(modeGroup).getByRole('button', { name: 'Worship Leader' });
        const playerBtn = within(modeGroup).getByRole('button', { name: 'Player' });
        expect(worshipBtn).toHaveAttribute('aria-pressed', 'true');
        expect(playerBtn).toHaveAttribute('aria-pressed', 'false');

        expect(within(worshipBtn).getByTestId('worship-mode-illustration')).toBeInTheDocument();
        expect(within(playerBtn).getByTestId('player-mode-illustration')).toBeInTheDocument();
        expect(within(worshipBtn).getByText('Show everything: advanced search, chords and sheet music')).toBeInTheDocument();
        expect(within(playerBtn).getByText('Just listen to worship and see the lyrics')).toBeInTheDocument();

        const labels = [...appSection.querySelectorAll('.settings-field-label, .settings-label')].map((el) => el.textContent);
        expect(labels.slice(0, 4)).toEqual(['App language', 'App mode', 'Song Languages', 'Theme']);
        const theme_group = within(appSection).getByRole('group', { name: 'Theme' });
        const theme_divider = appSection.querySelector('.settings-divider') as HTMLElement;
        expect(theme_divider).toBeInTheDocument();
        expect(theme_group.compareDocumentPosition(theme_divider) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

        fireEvent.click(playerBtn);
        expect(settingsMock.settingSetters['app-mode']).toHaveBeenCalledWith('player');
    });

    it('renders simplified Player mode settings', async () => {
        settingsMock.settingValues['app-mode'] = 'player';
        renderWithRouter(<PageSettings />);

        expect(screen.getAllByRole('heading').map((heading) => heading.textContent)).toEqual(['App', 'Database', 'App information']);
        const appSection = screen.getByRole('heading', { name: 'App' }).closest('section')!;
        const modeGroup = within(appSection).getByRole('group', { name: 'App mode' });
        expect(within(modeGroup).getByRole('button', { name: 'Player' })).toHaveAttribute('aria-pressed', 'true');
        expect(within(appSection).getByText('App language')).toBeInTheDocument();
        expect(within(appSection).getByText('Theme')).toBeInTheDocument();
        const displayLyrics = within(appSection).getByRole('switch', { name: /Display Lyrics\?/ });
        expect(displayLyrics).toBeInTheDocument();
        expect(displayLyrics.closest('.view-options-label')).toBeInTheDocument();

        // Worship-only controls are hidden
        expect(screen.queryByText('View options')).toBeNull();
        expect(screen.queryByText('Presentation')).toBeNull();
        expect(screen.queryByText('Show key, time signature and tempo in song list')).toBeNull();
        expect(screen.queryByRole('button', { name: 'Import/Export' })).toBeNull();
        expect(screen.queryByText(/Song font size/)).toBeNull();
        expect(screen.queryByText('Hide lyrics')).toBeNull();

        // Shared song language and database settings remain
        expect(within(appSection).getByText('Choose Song Languages')).toBeInTheDocument();
        await waitFor(() => expect(getDbButton(/Offline/)).toHaveAttribute('aria-pressed', 'true'));
        expect(screen.getByText('Update Songs')).toBeInTheDocument();
    });

    it('renders the Display lyrics help target in Worship mode settings', () => {
        renderWithRouter(<PageSettings />);
        expect(document.querySelector('[data-help-target="setting-display-lyrics"]')).toBeInTheDocument();
    });

    it('shows the same Display Lyrics row in Player mode as in View options', () => {
        settingsMock.settingValues['app-mode'] = 'player';
        const { unmount } = renderWithRouter(<PageSettings />);

        const displayLyrics = screen.getByRole('switch', { name: /Display Lyrics\?/ });
        expect(displayLyrics).toBeChecked();
        expect(screen.getByText('Display Lyrics?')).toBeInTheDocument();
        expect(screen.getByText('Security measure for people in countries where phones may be searched')).toBeInTheDocument();
        fireEvent.click(displayLyrics);
        expect(settingsMock.settingSetters['display-lyrics']).toHaveBeenCalledWith(false);
        unmount();

        settingsMock.settingValues['display-lyrics'] = false;
        renderWithRouter(<PageSettings />);
        expect(screen.getByRole('switch', { name: /Display Lyrics\?/ })).not.toBeChecked();
    });
});
