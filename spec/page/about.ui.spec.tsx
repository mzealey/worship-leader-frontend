import { fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useHelpFlashStore } from '../../src/help-navigation';
import { set_navigator } from '../../src/navigation';
import { AboutDialog } from '../../src/page/about';
import { createI18nMockForLang } from '../helpers/mocks/i18n';
import { renderWithProviders } from '../helpers/render';

vi.mock('../../src/page/db-langs', () => ({
    DialogDbLangs: ({ onClose }: { onClose?: () => void }) => (
        <div data-testid="db-langs-dialog">
            <button onClick={onClose}>close-db-langs</button>
        </div>
    ),
}));

const open_tab = (dialog: HTMLElement, name: string) => {
    fireEvent.click(within(dialog).getByRole('tab', { name }));
};

const open_section = async (name: string) => {
    const dialog = screen.getByRole('dialog');
    open_tab(dialog, name);
    return dialog;
};

describe('AboutDialog', () => {
    beforeEach(() => {
        set_navigator(undefined);
        useHelpFlashStore.getState().clear();
    });

    it('shows one section at a time with tabs for every guide section', async () => {
        renderWithProviders(<AboutDialog onClose={vi.fn()} />);

        const dialog = screen.getByRole('dialog');
        expect(dialog).toBeInTheDocument();
        expect(within(dialog).getByRole('heading', { name: 'Help' })).toBeInTheDocument();
        expect(within(dialog).queryByText('App guide')).toBeNull();
        expect(within(dialog).queryByText(/English only/)).toBeNull();
        expect(within(dialog).queryByText(/Made for worship teams/)).toBeNull();
        expect(within(dialog).queryByText(/additions/)).toBeNull();

        const tabs = within(dialog)
            .getAllByRole('tab')
            .map((tab) => tab.textContent);
        expect(tabs).toEqual([
            'New in this version',
            'Searching',
            'Song list',
            'Song page',
            'Song editing',
            'Sets and playlists',
            'Presenting',
            'Player mode',
            'Tuner',
            'Printing',
            'Settings and data',
        ]);
        expect(
            within(dialog)
                .getAllByRole('heading', { level: 2 })
                .map((heading) => heading.textContent),
        ).toEqual(['Help', 'New in this version']);

        const new_section = within(dialog).getByRole('heading', { name: 'New in this version' }).closest('section')!;
        expect(within(new_section).getByText('Tuner app')).toBeInTheDocument();
        expect(within(new_section).getByText('Player mode and playlists')).toBeInTheDocument();
        expect(within(new_section).getByText('Presentation options and set presenting')).toBeInTheDocument();
        expect(within(new_section).getByText('Song View Options drawer')).toBeInTheDocument();
        expect(within(new_section).getByText('Chord diagrams and the all-chord sheet')).toBeInTheDocument();
        expect(within(new_section).getByText('In-app YouTube mini player')).toBeInTheDocument();
        expect(within(new_section).getByText('Auto-scroll and screen wake lock')).toBeInTheDocument();
        expect(within(new_section).getByText('Scripture links and Bible versions')).toBeInTheDocument();
        expect(within(new_section).queryByText('Search by key and album')).toBeNull();
        expect(within(new_section).queryByText('New look, themes and navigation')).toBeNull();
        expect(within(new_section).queryByText('Korean interface language and RTL fixes')).toBeNull();
        expect(within(new_section).queryByText(/High level features/)).toBeNull();
        expect(within(new_section).getAllByText('How to get there:').length).toBeGreaterThan(0);

        const searching = await open_section('Searching');
        expect(within(searching).getByRole('heading', { name: 'Searching' })).toBeInTheDocument();
        expect(within(searching).getByText(/Two wildcards work in the search text/)).toBeInTheDocument();
        expect(within(searching).getByText(/'sil\*nt' or 'silen\.'/)).toBeInTheDocument();
        expect(within(searching).queryByText(/There is no '\?' wildcard/)).toBeNull();
        expect(within(searching).getByText(/Song numbers and ids/)).toBeInTheDocument();
        expect(within(searching).getByText(/'i1471' opens that song directly/)).toBeInTheDocument();
        expect(within(searching).queryByText(/i1471, i1472/)).toBeNull();
        expect(within(searching).queryByText(/album_id=7/)).toBeNull();
        expect(within(searching).queryByText(/ty512/)).toBeNull();
        expect(within(searching).queryByText(/nocopyright/)).toBeNull();
        expect(within(searching).queryByText(/Paste a song URL/)).toBeNull();
        expect(within(searching).queryByText(/Inline filter fields/)).toBeNull();
        expect(within(searching).queryByText(/Search commands/)).toBeNull();
        expect(within(searching).getByText(/arrow button beside the search box turns coloured/)).toBeInTheDocument();

        const song_list = await open_section('Song list');
        expect(within(song_list).getByText(/Long-press a song/)).toBeInTheDocument();
        expect(within(song_list).getAllByText(/Favourites Only/).length).toBeGreaterThan(0);
        const icon_legend = song_list.querySelector('.about-song-icons') as HTMLElement;
        expect(within(icon_legend).getAllByRole('listitem')).toHaveLength(5);
        for (const label of ['Favourites Only', 'Not a translation', 'Chords', 'Song Recordings', 'Sheet Music']) {
            expect(within(icon_legend).getByText(label)).toBeInTheDocument();
        }
        expect(icon_legend.querySelectorAll('.song-flag')).toHaveLength(5);

        const song_page = await open_section('Song page');
        expect(within(song_page).queryByText(/ABC/)).toBeNull();
        expect(within(song_page).queryByText(/copyright restricted/)).toBeNull();
        expect(within(song_page).getByText(/a download button/)).toBeInTheDocument();
        expect(within(song_page).getByRole('heading', { name: 'Sheet music' })).toBeInTheDocument();
        expect(within(song_page).getByText(/Tap the sheet music to play or pause/)).toBeInTheDocument();
        expect(within(song_page).getByText(/Long-press the sheet music.*double-tap it, to start again from the beginning/)).toBeInTheDocument();
        const chord_sheet_card = within(song_page).getByRole('heading', { name: 'Chord diagrams and chord sheet' }).closest('li')!;
        const chord_sheet_example = chord_sheet_card.querySelector('.about-chord-sheet-example') as HTMLElement;
        expect(chord_sheet_example.querySelectorAll('.chord-sheet-item')).toHaveLength(3);
        expect([...chord_sheet_example.querySelectorAll('.chord-sheet-name')].map((el) => el.textContent)).toEqual(['G', 'C', 'D']);
        expect(chord_sheet_example.querySelectorAll('svg')).toHaveLength(3);
        const chord_boxes_card = within(song_page).getByRole('heading', { name: 'Chord boxes' }).closest('li')!;
        const chord_boxes_example = chord_boxes_card.querySelector('.about-chord-box-example .chord-boxes') as HTMLElement;
        expect(chord_boxes_example).toBeInTheDocument();
        expect([...chord_boxes_example.querySelectorAll('.chord-inner')].map((el) => el.textContent)).toEqual(['G', 'C', 'D']);

        const sets = await open_section('Sets and playlists');
        expect(within(sets).getByText(/as a Worship Leader data file/)).toBeInTheDocument();
        expect(within(sets).queryByText(/as a JSON file/)).toBeNull();

        const presenting = await open_section('Presenting');
        expect(within(presenting).getByText(/Choose "This monitor"/)).toBeInTheDocument();

        const printing = await open_section('Printing');
        expect(within(printing).getAllByText(/Songbook creator/).length).toBeGreaterThan(0);

        const editing = await open_section('Song editing');
        expect(within(editing).getAllByText(/Opensong/i).length).toBeGreaterThan(0);
        expect(editing.textContent).not.toContain('mobile bottom bar');
        expect(editing.textContent).toContain('Desktop header');

        const settings = await open_section('Settings and data');
        expect(within(settings).queryByText('App language, mode and theme')).toBeNull();
        expect(within(settings).queryByText(/App information and this guide/)).toBeNull();
        expect(within(settings).getByText(/Offline works without any internet connection and is quicker/)).toBeInTheDocument();
        expect(within(settings).getByText(/defaults to offline wherever possible/)).toBeInTheDocument();

        for (const tab of within(dialog).getAllByRole('tab')) {
            fireEvent.click(tab);
            expect(document.querySelector('.about-tab-panel')?.textContent).not.toContain('How to get there:How to get there:');
            expect(within(dialog).getAllByRole('heading', { level: 2 })).toHaveLength(2);
        }
    });

    it('updates the OpenSong and Elvanto format notes without obsolete markup instructions', async () => {
        renderWithProviders(<AboutDialog onClose={vi.fn()} />);
        await open_section('Song editing');
        const format_guide = document.querySelector('.about-format-guide') as HTMLElement;

        fireEvent.click(within(format_guide).getByRole('button', { name: 'Opensong' }));
        const opensong_note = format_guide.querySelector('.about-feature-description')!.textContent ?? '';
        expect(opensong_note).not.toContain('|');
        expect(opensong_note).not.toContain('Start a comment with ;');
        expect(opensong_note).toContain('// to repeat');
        expect(opensong_note).toContain('/// repeats it three times');
        expect(opensong_note).toContain('more slashes repeat more');

        fireEvent.click(within(format_guide).getByRole('button', { name: 'Elvanto' }));
        const elvanto_note = format_guide.querySelector('.about-feature-description')!.textContent ?? '';
        expect(elvanto_note).toContain('// to repeat');
        expect(elvanto_note).toContain('/// repeats it three times');
        expect(elvanto_note).toContain('more slashes repeat more');
    });

    it('links inline between cards and switches to the target tab', async () => {
        const scroll_into_view = vi.fn();
        Element.prototype.scrollIntoView = scroll_into_view;
        renderWithProviders(<AboutDialog onClose={vi.fn()} />);
        const dialog = await open_section('Searching');

        const player_search = within(dialog).getByRole('heading', { name: 'Player search' }).closest('li')!;
        fireEvent.click(within(player_search).getByRole('button', { name: 'Player mode' }));
        expect(within(dialog).getByRole('heading', { name: 'Player mode' })).toBeInTheDocument();
        expect(scroll_into_view).toHaveBeenCalled();

        await open_section('Song page');
        const copy_card = within(dialog).getByRole('heading', { name: 'Copy, print and share' }).closest('li')!;
        expect(within(copy_card).getByRole('button', { name: 'Songbook creator' })).toBeInTheDocument();
        fireEvent.click(within(copy_card).getByRole('button', { name: 'Songbook creator' }));
        expect(within(dialog).getByRole('heading', { name: 'Printing' })).toBeInTheDocument();
    });

    it('includes inline non-toggle setting controls in About cards', async () => {
        renderWithProviders(<AboutDialog onClose={vi.fn()} />);
        const dialog = await open_section('Song page');

        const auto_scroll_card = within(dialog).getByRole('heading', { name: 'Auto-scroll' }).closest('li')!;
        expect(within(auto_scroll_card).getByRole('slider', { name: 'Auto-scroll speed' })).toBeInTheDocument();
        expect(within(auto_scroll_card).getByText('10 px/s')).toBeInTheDocument();

        const settings = await open_section('Settings and data');
        const bible_card = within(settings).getByRole('heading', { name: 'Bible version' }).closest('li')!;
        expect(within(bible_card).getByRole('button', { name: 'Bible version' })).toHaveTextContent('ESV');
    });

    it('scrolls to and switches to the section for new feature cards', () => {
        const scroll_into_view = vi.fn();
        Element.prototype.scrollIntoView = scroll_into_view;

        renderWithProviders(<AboutDialog onClose={vi.fn()} />);
        const dialog = screen.getByRole('dialog');
        const new_section = within(dialog).getByRole('heading', { name: 'New in this version' }).closest('section')!;
        fireEvent.click(within(new_section).getByRole('button', { name: /Player mode and playlists/ }));

        expect(scroll_into_view).toHaveBeenCalled();
        expect(within(dialog).getByRole('heading', { name: 'Player mode' })).toBeInTheDocument();
        expect(document.getElementById('about-section-player-mode')).toBeInTheDocument();
    });

    it('closes and navigates when a how-to-get-there box is clicked', async () => {
        const onClose = vi.fn();
        const navigate = vi.fn();
        set_navigator(navigate);
        renderWithProviders(<AboutDialog onClose={onClose} />);
        const dialog = await open_section('Settings and data');

        const settings_card = within(dialog).getByText('Offline and online databases').closest('li')!;
        fireEvent.click(settings_card.querySelector('.about-feature-access')!);

        expect(onClose).toHaveBeenCalled();
        expect(navigate).toHaveBeenCalledWith('/settings');
        expect(useHelpFlashStore.getState().target).toMatchObject({ selector: '[data-help-target="settings-database"]' });
    });

    it('opens the submit dialog for the submit-new-song help target', async () => {
        const onClose = vi.fn();
        const navigate = vi.fn();
        set_navigator(navigate);
        renderWithProviders(<AboutDialog onClose={onClose} />);
        const dialog = await open_section('Song editing');

        const card = within(dialog).getByText('Submit or correct a song').closest('li')!;
        fireEvent.click(card.querySelector('.about-feature-access')!);

        expect(onClose).toHaveBeenCalled();
        expect(navigate).toHaveBeenCalledWith('/');
        expect(useHelpFlashStore.getState().target).toMatchObject({ action: 'new-song' });
    });

    it('opens song languages directly from the About guide', async () => {
        renderWithProviders(<AboutDialog onClose={vi.fn()} />);
        const dialog = await open_section('Settings and data');
        const card = within(dialog).getByRole('heading', { name: 'Song languages' }).closest('li')!;

        fireEvent.click(within(card).getByRole('button', { name: 'Choose Song Languages' }));
        expect(screen.getByTestId('db-langs-dialog')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'close-db-langs' }));
        expect(screen.queryByTestId('db-langs-dialog')).toBeNull();
    });

    it('opens the feedback dialog from the Settings title bar help card', async () => {
        const navigate = vi.fn();
        set_navigator(navigate);
        renderWithProviders(<AboutDialog onClose={vi.fn()} />);
        const dialog = await open_section('Settings and data');
        const card = within(dialog).getByRole('heading', { name: 'Send Feedback' }).closest('li')!;
        expect(within(card).getByText(/Use Send Feedback in the Settings title bar to rate the app/)).toBeInTheDocument();

        fireEvent.click(card.querySelector('.about-feature-access')!);
        expect(navigate).toHaveBeenCalledWith('/settings');
        expect(useHelpFlashStore.getState().target).toMatchObject({ selector: '[data-help-target="settings-feedback"]' });
    });

    it('includes inline switches for single settings using the shared setting toggle component', async () => {
        renderWithProviders(<AboutDialog onClose={vi.fn()} />);
        const dialog = await open_section('Song page');

        const card = within(dialog).getByRole('heading', { name: 'Side-by-side translations' }).closest('li')!;
        const toggle = within(card).getByRole('switch', { name: 'Side-by-side translations' });
        expect(toggle).not.toBeChecked();
        expect(toggle.closest('.setting-switch-label')).toBeInTheDocument();
        fireEvent.click(toggle);
        expect(toggle).toBeChecked();
        fireEvent.click(toggle);
        expect(toggle).not.toBeChecked();
    });

    it('shows a dynamic song format example in the interface language', async () => {
        renderWithProviders(<AboutDialog onClose={vi.fn()} />);
        const dialog = await open_section('Song editing');
        const format_guide = dialog.querySelector('.about-format-guide') as HTMLElement;
        expect(format_guide.querySelector('pre')?.textContent).toContain('O come all ye faithful');
        expect(within(format_guide).getByRole('button', { name: 'Opensong' })).toBeInTheDocument();
        fireEvent.click(within(format_guide).getByRole('button', { name: 'Opensong' }));
        expect(format_guide.querySelector('pre')?.textContent).toContain('[V1]');
        expect(format_guide.querySelector('pre')?.textContent).not.toContain('<chord>');
        fireEvent.click(within(format_guide).getByRole('button', { name: 'Elvanto' }));
        expect(format_guide.querySelector('pre')?.textContent).toContain('[verse 1]');
        expect(format_guide.querySelector('pre')?.textContent).toContain('[G]');
    });

    it('uses RTL direction for right-to-left languages', async () => {
        vi.resetModules();
        vi.doMock('../../src/i18n', () => createI18nMockForLang('ar'));
        const { AboutDialog: RtlAboutDialog } = await import('../../src/page/about');
        renderWithProviders(<RtlAboutDialog onClose={vi.fn()} />);

        const dialog = screen.getByRole('dialog');
        expect(dialog.closest('.about-dialog')).toHaveAttribute('dir', 'rtl');
        expect(within(dialog).getByRole('tab', { name: 'New in this version' })).toBeInTheDocument();
        vi.doUnmock('../../src/i18n');
    });

    it('shows no Close action button and closes from the x in the title', () => {
        const onClose = vi.fn();
        renderWithProviders(<AboutDialog onClose={onClose} />);

        const buttons = screen.getAllByRole('button', { name: 'Close' });
        expect(buttons).toHaveLength(1);
        fireEvent.click(buttons[0]);

        expect(onClose).toHaveBeenCalledTimes(1);
    });
});
