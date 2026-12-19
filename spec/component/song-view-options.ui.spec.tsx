import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18nMock } from '../helpers/mocks/i18n';
import { renderWithProviders } from '../helpers/render';

let SongViewOptions: typeof import('../../src/component/song-view-options').SongViewOptions;
let settingValues: Record<string, unknown>;
let settingSetters: Record<string, ReturnType<typeof vi.fn>>;

describe('SongViewOptions', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        settingValues = {
            'song-zoom': 140,
            'chord-color': '#000000',
            'display-chords': true,
            'show-fingering': false,
            'use-solfege': false,
            sidebyside: false,
        };
        settingSetters = Object.fromEntries(Object.keys(settingValues).map((key) => [key, vi.fn()]));

        vi.doMock('../../src/i18n', createI18nMock);
        vi.doMock('../../src/page-padding', () => ({
            usePagePadding: vi.fn((selector: (state: { top: number; bottom: number }) => unknown) => selector({ top: 60, bottom: 0 })),
        }));
        vi.doMock('../../src/settings-store', () => ({
            useSetting: (key: string) => [settingValues[key], settingSetters[key]],
            normalize_song_zoom: (value: number) => Math.min(400, Math.max(60, Math.round(value))),
            SONG_ZOOM_MIN: 60,
            SONG_ZOOM_MAX: 400,
            SONG_ZOOM_STEP: 10,
        }));

        const mod = await import('../../src/component/song-view-options');
        SongViewOptions = mod.SongViewOptions;
    });

    it('does not render when closed', () => {
        renderWithProviders(<SongViewOptions open={false} onClose={vi.fn()} />);
        expect(screen.queryByRole('complementary', { name: 'View options' })).toBeNull();
    });

    it('renders zoom controls and display options when open', () => {
        renderWithProviders(<SongViewOptions open onClose={vi.fn()} />);

        expect(screen.getByRole('complementary', { name: 'View options' })).toBeInTheDocument();
        expect(screen.getByText('Song font size')).toBeInTheDocument();
        expect(screen.getByText('140%')).toBeInTheDocument();
        expect(screen.getByRole('switch', { name: 'Display Chords?' })).toBeInTheDocument();
        expect(screen.getByRole('switch', { name: 'Show chord fingering for guitar?' })).toBeInTheDocument();
        expect(screen.getByText(/Chord colour/)).toBeInTheDocument();
        expect(screen.getByRole('switch', { name: 'Do side-by-side display of translated songs' })).toBeInTheDocument();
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

        await user.click(screen.getByRole('switch', { name: 'Show chord fingering for guitar?' }));
        expect(settingSetters['show-fingering']).toHaveBeenCalledWith(true);

        await user.click(screen.getByRole('switch', { name: 'Chords in Solfège (do re mi)?' }));
        expect(settingSetters['use-solfege']).toHaveBeenCalledWith(true);

        await user.click(screen.getByRole('switch', { name: 'Do side-by-side display of translated songs' }));
        expect(settingSetters.sidebyside).toHaveBeenCalledWith(true);
    });

    it('hides chord-specific options when chords are not displayed', () => {
        settingValues['display-chords'] = false;
        renderWithProviders(<SongViewOptions open onClose={vi.fn()} />);

        expect(screen.queryByRole('switch', { name: 'Show chord fingering for guitar?' })).toBeNull();
        expect(screen.queryByRole('switch', { name: 'Chords in Solfège (do re mi)?' })).toBeNull();
        expect(screen.queryByText(/Chord colour/)).toBeNull();
    });

    it('opens the chord color picker and updates the color', async () => {
        const user = userEvent.setup();
        renderWithProviders(<SongViewOptions open onClose={vi.fn()} />);

        await user.click(screen.getByTestId('chord-color-circle'));
        expect(screen.getByTestId('color-swatch-FF0000')).toBeInTheDocument();

        await user.click(screen.getByTestId('color-swatch-FF0000'));
        expect(settingSetters['chord-color']).toHaveBeenCalledWith('#FF0000');
    });

    it('opens the chord color picker from the row keyboard action', () => {
        renderWithProviders(<SongViewOptions open onClose={vi.fn()} />);

        fireEvent.keyDown(screen.getByText(/Chord colour/), { key: 'Enter' });
        expect(screen.getByTestId('color-swatch-FF0000')).toBeInTheDocument();
    });
});
