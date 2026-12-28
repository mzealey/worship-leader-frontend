import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18nMock, createI18nMockForLang } from '../helpers/mocks/i18n';
import { renderWithProviders } from '../helpers/render';

let SongViewOptions: typeof import('../../src/component/song-view-options').SongViewOptions;
let settingValues: Record<string, unknown>;
let settingSetters: Record<string, ReturnType<typeof vi.fn>>;
let resetSettingsMock: ReturnType<typeof vi.fn>;

describe('SongViewOptions', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        settingValues = {
            'song-zoom': 140,
            'chord-font-size': 100,
            'chord-color': '#000000',
            'display-chords': true,
            'display-lyrics': true,
            'show-fingering': false,
            'show-chord-sheet': false,
            'simplify-chords': false,
            'show-chord-boxes': false,
            'show-chords-once': false,
            'use-h-notation': false,
            'use-solfege': false,
            'auto-scroll-speed': 10,
            sidebyside: false,
        };
        settingSetters = Object.fromEntries(Object.keys(settingValues).map((key) => [key, vi.fn()]));
        resetSettingsMock = vi.fn();

        vi.doMock('../../src/i18n', createI18nMock);
        vi.doMock('../../src/page-padding', () => ({
            usePagePadding: vi.fn((selector: (state: { top: number; bottom: number }) => unknown) => selector({ top: 60, bottom: 0 })),
        }));
        vi.doMock('../../src/settings-store', () => ({
            useSetting: (key: string) => [settingValues[key], settingSetters[key]],
            resetSettings: resetSettingsMock,
            normalize_song_zoom: (value: number) => Math.min(400, Math.max(60, Math.round(value))),
            normalize_chord_font_size: (value: number) => Math.min(200, Math.max(50, Math.round(value))),
            SONG_ZOOM_MIN: 60,
            SONG_ZOOM_MAX: 400,
            SONG_ZOOM_STEP: 10,
            CHORD_FONT_SIZE_MIN: 50,
            CHORD_FONT_SIZE_MAX: 200,
            CHORD_FONT_SIZE_STEP: 10,
        }));

        const mod = await import('../../src/component/song-view-options');
        SongViewOptions = mod.SongViewOptions;
    });

    it('opens the drawer from the left in RTL UI mode', async () => {
        vi.resetModules();
        vi.doMock('../../src/i18n', () => createI18nMockForLang('ar'));
        const mod = await import('../../src/component/song-view-options');
        renderWithProviders(<mod.SongViewOptions open onClose={vi.fn()} />);
        expect(document.querySelector('.MuiDrawer-root')).toHaveClass('MuiDrawer-anchorLeft');
    });

    it('does not render when closed', () => {
        renderWithProviders(<SongViewOptions open={false} onClose={vi.fn()} />);
        expect(screen.queryByRole('complementary', { name: 'View options' })).toBeNull();
    });

    it('renders zoom controls and display options when open', () => {
        renderWithProviders(<SongViewOptions open onClose={vi.fn()} />);

        expect(screen.getByRole('complementary', { name: 'View options' })).toBeInTheDocument();
        const displayLyrics = screen.getByRole('switch', { name: /Display Lyrics\?/ });
        const songFontSize = screen.getByText('Song font size');
        expect(displayLyrics).toBeInTheDocument();
        expect(screen.getByText('Security measure for people in countries where phones may be searched')).toBeInTheDocument();
        expect(displayLyrics.compareDocumentPosition(songFontSize) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(songFontSize).toBeInTheDocument();
        expect(screen.getByText('140%')).toBeInTheDocument();
        expect(screen.getByRole('switch', { name: 'Side-by-side translations' })).toBeInTheDocument();
        expect(screen.getByText('Chord font size')).toBeInTheDocument();
        expect(screen.getByText('100%')).toBeInTheDocument();
        expect(screen.getByRole('switch', { name: 'Display Chords?' })).toBeInTheDocument();
        expect(screen.getByRole('switch', { name: /Simplify chords/ })).toBeInTheDocument();
        expect(screen.getByRole('switch', { name: 'Show chord boxes' })).toBeInTheDocument();
        expect(screen.getByRole('switch', { name: /Show chords once per progression/ })).toBeInTheDocument();
        expect(screen.getByText('Hide repeated chord labels')).toBeInTheDocument();
        expect(screen.getByRole('switch', { name: 'Show chord fingering for guitar?' })).toBeInTheDocument();
        expect(screen.getByRole('switch', { name: 'Show all chord fingerings at the top?' })).toBeInTheDocument();
        expect(screen.getByRole('switch', { name: /Chords in German\/Russian notation\?/ })).toBeInTheDocument();
        expect(screen.getByText('H instead of B')).toBeInTheDocument();
        expect(screen.getByRole('switch', { name: /Chords in Solfège\?/ })).toBeInTheDocument();
        expect(screen.getByText('Do re mi')).toBeInTheDocument();
        expect(screen.getByText(/Chord colour/)).toBeInTheDocument();
    });

    it('places simplify chords after solfege with an example as subtext', () => {
        renderWithProviders(<SongViewOptions open onClose={vi.fn()} />);

        const solfege = screen.getByRole('switch', { name: /Chords in Solfège/ });
        const simplify = screen.getByRole('switch', { name: /Simplify chords/ });
        expect(solfege.compareDocumentPosition(simplify) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(screen.getByText('E7/G -> E')).toBeInTheDocument();
    });

    it('always shows the auto-scroll speed chooser without a toggle', () => {
        renderWithProviders(<SongViewOptions open onClose={vi.fn()} />);

        expect(screen.queryByRole('switch', { name: 'Auto-scroll' })).toBeNull();
        expect(screen.getByText('Auto-scroll speed')).toBeInTheDocument();
        expect(screen.getByText('10 px/s')).toBeInTheDocument();
        const speed = screen.getByRole('slider', { name: 'Auto-scroll speed' });
        fireEvent.keyDown(speed, { key: 'ArrowRight' });
        expect(settingSetters['auto-scroll-speed']).toHaveBeenCalledWith(12);
    });

    it('splits the view options with dividers around chords and the auto-scroll speed chooser', () => {
        renderWithProviders(<SongViewOptions open onClose={vi.fn()} />);

        const content = document.querySelector('.view-options-content') as HTMLElement;
        const dividers = [...content.querySelectorAll('.view-options-divider')];
        expect(dividers).toHaveLength(2);
        expect(screen.queryByRole('switch', { name: 'Auto-scroll' })).toBeNull();
        const display_chords = screen.getByRole('switch', { name: 'Display Chords?' });
        const chord_colour = screen.getByRole('button', { name: 'Chord colour' });
        const auto_scroll = screen.getByRole('slider', { name: 'Auto-scroll speed' });
        expect(dividers[0].compareDocumentPosition(display_chords) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(display_chords.compareDocumentPosition(chord_colour) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(chord_colour.compareDocumentPosition(dividers[1]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(dividers[1].compareDocumentPosition(auto_scroll) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('hides all other view options when display lyrics is disabled', () => {
        settingValues['display-lyrics'] = false;
        renderWithProviders(<SongViewOptions open onClose={vi.fn()} />);

        expect(screen.getByRole('switch', { name: /Display Lyrics\?/ })).toBeInTheDocument();
        expect(screen.getByText('Security measure for people in countries where phones may be searched')).toBeInTheDocument();
        expect(screen.queryByRole('switch', { name: 'Side-by-side translations' })).toBeNull();
        expect(screen.queryByText('Song font size')).toBeNull();
        expect(screen.queryByRole('switch', { name: 'Display Chords?' })).toBeNull();
        expect(screen.queryByText(/Chord colour/)).toBeNull();
        expect(screen.getByRole('button', { name: 'Reset to defaults' })).toBeInTheDocument();
    });

    it('updates the display lyrics and side-by-side switches', async () => {
        const user = userEvent.setup();
        renderWithProviders(<SongViewOptions open onClose={vi.fn()} />);

        await user.click(screen.getByRole('switch', { name: /Display Lyrics\?/ }));
        expect(settingSetters['display-lyrics']).toHaveBeenCalledWith(false);

        await user.click(screen.getByRole('switch', { name: 'Side-by-side translations' }));
        expect(settingSetters['sidebyside']).toHaveBeenCalledWith(true);
    });

    it('calls onClose from the close button', async () => {
        const user = userEvent.setup();
        const onClose = vi.fn();
        renderWithProviders(<SongViewOptions open onClose={onClose} />);

        await user.click(screen.getByRole('button', { name: 'Close view options' }));
        expect(onClose).toHaveBeenCalled();
    });

    it('increases and decreases the song zoom setting', async () => {
        const user = userEvent.setup();
        renderWithProviders(<SongViewOptions open onClose={vi.fn()} />);

        await user.click(screen.getByRole('button', { name: 'Increase font size' }));
        expect(settingSetters['song-zoom']).toHaveBeenCalledWith(150);

        await user.click(screen.getByRole('button', { name: 'Decrease font size' }));
        expect(settingSetters['song-zoom']).toHaveBeenCalledWith(130);
    });

    it('increases and decreases the chord font size setting', async () => {
        const user = userEvent.setup();
        renderWithProviders(<SongViewOptions open onClose={vi.fn()} />);

        await user.click(screen.getByRole('button', { name: 'Increase chord font size' }));
        expect(settingSetters['chord-font-size']).toHaveBeenCalledWith(110);

        await user.click(screen.getByRole('button', { name: 'Decrease chord font size' }));
        expect(settingSetters['chord-font-size']).toHaveBeenCalledWith(90);
    });

    it('disables chord font size buttons at the limits', () => {
        settingValues['chord-font-size'] = 50;
        const { unmount } = renderWithProviders(<SongViewOptions open onClose={vi.fn()} />);
        expect(screen.getByRole('button', { name: 'Decrease chord font size' })).toBeDisabled();
        unmount();

        settingValues['chord-font-size'] = 200;
        renderWithProviders(<SongViewOptions open onClose={vi.fn()} />);
        expect(screen.getByRole('button', { name: 'Increase chord font size' })).toBeDisabled();
    });

    it('disables zoom buttons at the limits', () => {
        settingValues['song-zoom'] = 60;
        const { unmount } = renderWithProviders(<SongViewOptions open onClose={vi.fn()} />);
        expect(screen.getByRole('button', { name: 'Decrease font size' })).toBeDisabled();
        unmount();

        settingValues['song-zoom'] = 400;
        renderWithProviders(<SongViewOptions open onClose={vi.fn()} />);
        expect(screen.getByRole('button', { name: 'Increase font size' })).toBeDisabled();
    });

    it('updates display switches', async () => {
        const user = userEvent.setup();
        renderWithProviders(<SongViewOptions open onClose={vi.fn()} />);

        await user.click(screen.getByRole('switch', { name: 'Display Chords?' }));
        expect(settingSetters['display-chords']).toHaveBeenCalledWith(false);

        await user.click(screen.getByRole('switch', { name: /Simplify chords/ }));
        expect(settingSetters['simplify-chords']).toHaveBeenCalledWith(true);

        await user.click(screen.getByRole('switch', { name: 'Show chord boxes' }));
        expect(settingSetters['show-chord-boxes']).toHaveBeenCalledWith(true);

        await user.click(screen.getByRole('switch', { name: /Show chords once per progression/ }));
        expect(settingSetters['show-chords-once']).toHaveBeenCalledWith(true);

        await user.click(screen.getByRole('switch', { name: 'Show chord fingering for guitar?' }));
        expect(settingSetters['show-fingering']).toHaveBeenCalledWith(true);

        await user.click(screen.getByRole('switch', { name: 'Show all chord fingerings at the top?' }));
        expect(settingSetters['show-chord-sheet']).toHaveBeenCalledWith(true);

        await user.click(screen.getByRole('switch', { name: /Chords in German\/Russian notation\?/ }));
        expect(settingSetters['use-h-notation']).toHaveBeenCalledWith(true);

        await user.click(screen.getByRole('switch', { name: /Chords in Solfège\?/ }));
        expect(settingSetters['use-solfege']).toHaveBeenCalledWith(true);
    });

    it('hides chord-specific options when chords are not displayed', () => {
        settingValues['display-chords'] = false;
        renderWithProviders(<SongViewOptions open onClose={vi.fn()} />);

        expect(screen.queryByRole('switch', { name: 'Show chord fingering for guitar?' })).toBeNull();
        expect(screen.queryByRole('switch', { name: 'Show all chord fingerings at the top?' })).toBeNull();
        expect(screen.queryByRole('switch', { name: /Show chords once per progression/ })).toBeNull();
        expect(screen.queryByRole('switch', { name: /Chords in German\/Russian notation\?/ })).toBeNull();
        expect(screen.queryByRole('switch', { name: /Chords in Solfège\?/ })).toBeNull();
        expect(screen.queryByText(/Chord colour/)).toBeNull();
        expect(screen.queryByText('Chord font size')).toBeNull();
    });

    it('opens the inline chord color picker and updates the color', async () => {
        const user = userEvent.setup();
        renderWithProviders(<SongViewOptions open onClose={vi.fn()} />);

        await user.click(screen.getByRole('button', { name: 'Chord colour' }));
        expect(screen.getByTestId('color-swatch-FF0000')).toBeInTheDocument();

        await user.click(screen.getByTestId('color-swatch-FF0000'));
        expect(settingSetters['chord-color']).toHaveBeenCalledWith('#FF0000');
    });

    it('resets view options to defaults', async () => {
        const user = userEvent.setup();
        renderWithProviders(<SongViewOptions open onClose={vi.fn()} />);

        await user.click(screen.getByRole('button', { name: 'Reset to defaults' }));
        expect(resetSettingsMock).toHaveBeenCalledWith([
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
});
