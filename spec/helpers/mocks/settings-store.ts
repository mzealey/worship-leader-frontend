import { vi } from 'vitest';

export function createSettingsStoreMock(overrides: Record<string, unknown> = {}) {
    const defaults: Record<string, unknown> = {
        'app-mode': 'worship',
        'auto-scroll-speed': 10,
        'bible-version': 'ESV',
        'player-shuffle': false,
        'chord-color': '#000000',
        'chord-font-size': 100,
        'display-chords': true,
        'display-lyrics': true,
        'observe-copyright': true,
        'presentation-background-color': '#000000',
        'presentation-background-image': '',
        'presentation-background-type': 'color',
        'presentation-background-image-brightness': 0,
        'presentation-background-image-blur': 0,
        'presentation-chord-color': '#C0C0C0',
        'presentation-font-size': 100,
        'presentation-max-lines': 0,
        'presentation-position': 'middle',
        'presentation-show-part-title': false,
        'presentation-text-color': '#FFFFFF',
        'presentation-text-shadow': 0,
        'show-chord-boxes': false,
        'show-chord-sheet': false,
        'show-chords-in-presentation': false,
        'show-chords-once': false,
        'show-fingering': true,
        'show-verses-separately': false,
        'simplify-chords': false,
        'song-zoom': 140,
        'use-h-notation': false,
        'use-solfege': false,
        sidebyside: false,
        theme: '',
    };
    const settingValues: Record<string, unknown> = { ...defaults, ...overrides };
    const settingSetters: Record<string, ReturnType<typeof vi.fn>> = {};

    const getSetter = (setting: string) => {
        settingSetters[setting] ??= vi.fn();
        return settingSetters[setting];
    };

    return {
        useSetting: (setting: string) => [settingValues[setting], getSetter(setting)],
        settingValues,
        updateSetting: vi.fn(),
        resetSettings: vi.fn(),
        normalize_song_zoom: (value: number) => Math.min(400, Math.max(60, Math.round(value))),
        normalize_chord_font_size: (value: number) => Math.min(200, Math.max(50, Math.round(value))),
        normalize_presentation_font_size: (value: number) => Math.min(400, Math.max(60, Math.round(value))),
        SONG_ZOOM_MIN: 60,
        SONG_ZOOM_MAX: 400,
        SONG_ZOOM_STEP: 10,
        CHORD_FONT_SIZE_MIN: 50,
        CHORD_FONT_SIZE_MAX: 200,
        CHORD_FONT_SIZE_STEP: 10,
        PRESENTATION_FONT_SIZE_MIN: 60,
        PRESENTATION_FONT_SIZE_MAX: 400,
        PRESENTATION_FONT_SIZE_STEP: 10,
        settingSetters,
    };
}
