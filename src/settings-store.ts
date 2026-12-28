import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { BUILD_TYPE } from './globals';
import { persistentStorage } from './persistent-storage.es5';
import { is_bot } from './splash-util.es5';
import { set_wake_lock_always_on } from './wake-lock';

export type AppMode = 'worship' | 'player';

export function normalize_app_mode(value: unknown): AppMode {
    return value === 'player' ? 'player' : 'worship';
}

export const SONG_ZOOM_MIN = 60;
export const SONG_ZOOM_MAX = 400;
export const SONG_ZOOM_STEP = 10;
export const SONG_ZOOM_DEFAULT = 140;

export const CHORD_FONT_SIZE_MIN = 50;
export const CHORD_FONT_SIZE_MAX = 200;
export const CHORD_FONT_SIZE_STEP = 10;
export const CHORD_FONT_SIZE_DEFAULT = 100;

const LEGACY_SONG_ZOOM_LEVELS: Record<string, number> = {
    vsmall: 100,
    small: 120,
    medium: SONG_ZOOM_DEFAULT,
    large: 180,
    xlarge: 240,
    xxlarge: 300,
};

export function normalize_song_zoom(value: unknown): number {
    if (typeof value === 'number' && Number.isFinite(value)) {
        return Math.min(SONG_ZOOM_MAX, Math.max(SONG_ZOOM_MIN, Math.round(value)));
    }

    if (typeof value === 'string') {
        if (Object.prototype.hasOwnProperty.call(LEGACY_SONG_ZOOM_LEVELS, value)) return LEGACY_SONG_ZOOM_LEVELS[value];
        const parsed = Number(value);
        if (Number.isFinite(parsed)) return Math.min(SONG_ZOOM_MAX, Math.max(SONG_ZOOM_MIN, Math.round(parsed)));
    }

    return SONG_ZOOM_DEFAULT;
}

export function normalize_chord_font_size(value: unknown): number {
    if (typeof value === 'number' && Number.isFinite(value)) {
        return Math.min(CHORD_FONT_SIZE_MAX, Math.max(CHORD_FONT_SIZE_MIN, Math.round(value)));
    }

    if (typeof value === 'string') {
        const parsed = Number(value);
        if (Number.isFinite(parsed)) return Math.min(CHORD_FONT_SIZE_MAX, Math.max(CHORD_FONT_SIZE_MIN, Math.round(parsed)));
    }

    return CHORD_FONT_SIZE_DEFAULT;
}

export interface Settings {
    'app-mode': AppMode;
    'auto-scroll-speed': number;
    'bible-version': string;
    'player-shuffle': boolean;
    'chord-color': string;
    'chord-font-size': number;
    'display-chords': boolean;
    'display-lyrics': boolean;
    'observe-copyright': boolean;
    'show-chord-boxes': boolean;
    'show-chord-sheet': boolean;
    'show-chords-in-presentation': boolean;
    'show-fingering': boolean;
    'show-key-in-list'?: boolean;
    'show-verses-separately': boolean;
    'simplify-chords': boolean;
    'song-zoom': number;
    'use-h-notation'?: boolean;
    'use-solfege': boolean;
    lang?: string;
    poweron: boolean;
    'presentation-background-color': string;
    'presentation-background-image': string;
    'presentation-background-type': 'color' | 'image';
    'presentation-background-image-brightness': number;
    'presentation-background-image-blur': number;
    'presentation-chord-color': string;
    'presentation-max-lines': number;
    'presentation-position': 'top' | 'middle';
    'presentation-show-part-title': boolean;
    'presentation-text-color': string;
    'presentation-text-shadow': number;
    sidebyside: boolean;
    theme: 'light' | 'dark' | 'paper' | 'dusk' | 'legacy' | '';
}

const default_settings: Settings = {
    'app-mode': 'worship',
    'auto-scroll-speed': 10,
    'bible-version': 'ESV',
    'player-shuffle': false,
    'chord-color': '#000000',
    'chord-font-size': CHORD_FONT_SIZE_DEFAULT,
    'display-chords': !is_bot(), // Don't show chords by default if it is a bot
    'display-lyrics': true,
    'observe-copyright': BUILD_TYPE == 'www' ? false : true,
    'show-chord-boxes': false,
    'show-chord-sheet': false,
    'show-chords-in-presentation': false,
    'show-fingering': true,
    'show-verses-separately': false,
    'simplify-chords': false,
    'song-zoom': SONG_ZOOM_DEFAULT,
    'use-h-notation': undefined,
    'use-solfege': false,
    poweron: false,
    'presentation-background-color': '#000000',
    'presentation-background-image': '',
    'presentation-background-type': 'color',
    'presentation-background-image-brightness': 0,
    'presentation-background-image-blur': 0,
    'presentation-chord-color': '#C0C0C0',
    'presentation-max-lines': 0,
    'presentation-position': 'middle',
    'presentation-show-part-title': false,
    'presentation-text-color': '#FFFFFF',
    'presentation-text-shadow': 0,
    sidebyside: false,
    theme: '',
};

// Languages whose music notation traditionally uses H for B natural and B for B-flat.
const H_NOTATION_LANGUAGES = new Set(['az', 'bg', 'cs', 'de', 'hu', 'kk', 'ky', 'mn', 'ru', 'sk', 'uz']);

export function language_uses_h_notation(lang?: string): boolean {
    if (typeof lang !== 'string' || !lang) return false;
    return H_NOTATION_LANGUAGES.has(lang.toLowerCase().split(/[-_]/)[0]);
}

export function resolve_use_h_notation(value: boolean | undefined, lang?: string): boolean {
    return value !== undefined ? value : language_uses_h_notation(lang);
}

interface SettingsStore {
    settings: Settings;
    updateSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
    resetSettings: (keys: readonly (keyof Settings)[]) => void;
}

// Migration function to migrate from old persistentStorage to new Zustand store
function migrateFromPersistentStorage(): Settings {
    const migratedSettings: Settings = { ...default_settings };

    const coerceBoolean = (stored: string | undefined): boolean | undefined => {
        if (stored === 'true') return true;
        if (stored === 'false') return false;
        return undefined;
    };

    const setMigratedValue = <K extends keyof Settings>(key: K, value: Settings[K]) => {
        migratedSettings[key] = value;
    };

    // Migrate each setting from persistentStorage
    // Remove settings that are obsolete in the React app. Page transitions
    // were controlled by JQM and have no React equivalent; hide-toolbar-btn
    // was removed from the settings UI.
    if (typeof persistentStorage.remove === 'function') {
        persistentStorage.remove('setting-transitions');
        persistentStorage.remove('setting-hide-toolbar-btn');
    }

    for (const setting of Object.keys(default_settings) as Array<keyof Settings>) {
        const storageKey = setting === 'observe-copyright' ? setting : `setting-${setting}`;
        const storedValue = persistentStorage.get(storageKey);

        if (storedValue !== undefined) {
            const defaultValue = default_settings[setting];

            // Coerce based on the type of the default value
            if (setting === 'use-h-notation') {
                const coerced = coerceBoolean(storedValue);
                if (coerced !== undefined) setMigratedValue(setting, coerced);
            } else if (typeof defaultValue === 'boolean') {
                const coerced = coerceBoolean(storedValue);
                if (coerced !== undefined) setMigratedValue(setting, coerced as Settings[typeof setting]);
            } else if (setting === 'song-zoom') {
                setMigratedValue(setting, normalize_song_zoom(storedValue));
            } else if (setting === 'chord-font-size') {
                setMigratedValue(setting, normalize_chord_font_size(storedValue));
            } else {
                // For string types, trust the stored value (Zustand will validate on load)
                setMigratedValue(setting, storedValue as Settings[typeof setting]);
            }
        }
    }

    return normalize_zustand_settings(migratedSettings, SETTINGS_STORE_VERSION);
}

// Custom storage adapter to work with persistentStorage
const zustandStorage = {
    getItem: (name: string): string | null => {
        return persistentStorage.get(name) || null;
    },
    setItem: (name: string, value: string): void => {
        persistentStorage.set(name, value);
    },
    removeItem: (name: string): void => {
        persistentStorage.remove(name);
    },
};

const zustandKey = 'settings-storage';
export const SETTINGS_STORE_VERSION = 12;

export interface SettingsDump {
    state: {
        settings: Settings;
    };
    version: number;
}

function is_object(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const HEX_COLOR_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const THEMES = new Set<Settings['theme']>(['', 'light', 'dark', 'paper', 'dusk', 'legacy']);

function normalize_boolean(value: unknown, fallback: boolean): boolean {
    return typeof value === 'boolean' ? value : fallback;
}

function normalize_number(value: unknown, fallback: number, min: number, max: number, integer = false): number {
    let parsed: number;
    if (typeof value === 'number') parsed = value;
    else if (typeof value === 'string' && value.trim() !== '') parsed = Number(value);
    else return fallback;
    if (!Number.isFinite(parsed)) return fallback;
    const clamped = Math.min(max, Math.max(min, parsed));
    return integer ? Math.round(clamped) : clamped;
}

function normalize_color(value: unknown, fallback: string): string {
    return typeof value === 'string' && HEX_COLOR_RE.test(value.trim()) ? value.trim() : fallback;
}

function normalize_background_image(value: unknown): string {
    if (typeof value !== 'string') return '';
    const trimmed = value.trim();
    if (!trimmed) return '';
    if (/^data:image\/(?:png|jpe?g|webp|gif);base64,[a-z0-9+/]+={0,2}$/i.test(trimmed)) return trimmed;
    if (/^https?:\/\/[^\s"'<>\\]+$/i.test(trimmed)) return trimmed;
    return '';
}

function normalize_setting_value<K extends keyof Settings>(key: K, value: unknown): Settings[K] | undefined {
    const fallback = default_settings[key];
    switch (key) {
        case 'app-mode':
            return normalize_app_mode(value) as Settings[K];
        case 'auto-scroll-speed':
            return normalize_number(value, default_settings['auto-scroll-speed'], 2, 40) as Settings[K];
        case 'bible-version':
            return (typeof value === 'string' && value.trim() && value.trim().length <= 32 ? value.trim() : default_settings['bible-version']) as Settings[K];
        case 'player-shuffle':
        case 'display-chords':
        case 'display-lyrics':
        case 'observe-copyright':
        case 'show-chord-boxes':
        case 'show-chord-sheet':
        case 'show-chords-in-presentation':
        case 'show-fingering':
        case 'show-verses-separately':
        case 'simplify-chords':
        case 'use-solfege':
        case 'poweron':
        case 'presentation-show-part-title':
        case 'sidebyside':
            return normalize_boolean(value, fallback as boolean) as Settings[K];
        case 'show-key-in-list':
        case 'use-h-notation':
            return (typeof value === 'boolean' ? value : undefined) as Settings[K];
        case 'chord-color':
        case 'presentation-background-color':
        case 'presentation-chord-color':
        case 'presentation-text-color':
            return normalize_color(value, fallback as string) as Settings[K];
        case 'chord-font-size':
            return normalize_chord_font_size(value) as Settings[K];
        case 'song-zoom':
            return normalize_song_zoom(value) as Settings[K];
        case 'lang':
            return (typeof value === 'string' && /^[A-Za-z0-9_-]{1,20}$/.test(value) ? value : undefined) as Settings[K];
        case 'presentation-background-image':
            return normalize_background_image(value) as Settings[K];
        case 'presentation-background-type':
            return (value === 'image' ? 'image' : 'color') as Settings[K];
        case 'presentation-background-image-brightness':
            return normalize_number(value, default_settings['presentation-background-image-brightness'], -50, 50) as Settings[K];
        case 'presentation-background-image-blur':
            return normalize_number(value, default_settings['presentation-background-image-blur'], 0, 20) as Settings[K];
        case 'presentation-max-lines':
            return normalize_number(value, default_settings['presentation-max-lines'], 0, 100, true) as Settings[K];
        case 'presentation-position':
            return (value === 'top' ? 'top' : 'middle') as Settings[K];
        case 'presentation-text-shadow':
            return normalize_number(value, default_settings['presentation-text-shadow'], 0, 20) as Settings[K];
        case 'theme':
            return (typeof value === 'string' && THEMES.has(value as Settings['theme']) ? value : default_settings.theme) as Settings[K];
        default:
            return undefined;
    }
}

function normalize_zustand_settings(persistedSettings: Partial<Settings>, persistedVersion: number): Settings {
    const migratedSettings: Settings = { ...default_settings };
    const known_keys = new Set<keyof Settings>([...(Object.keys(default_settings) as Array<keyof Settings>), 'show-key-in-list', 'lang']);
    for (const key of known_keys) {
        if (!Object.prototype.hasOwnProperty.call(persistedSettings, key)) continue;
        const normalized = normalize_setting_value(key, (persistedSettings as Record<string, unknown>)[key]);
        if (normalized !== undefined) {
            (migratedSettings as unknown as Record<string, unknown>)[key] = normalized;
        }
    }

    // Version 4 briefly defaulted presentation chords to yellow
    // before the intended light grey default was chosen.
    if (persistedVersion <= 4 && persistedSettings['presentation-chord-color'] === '#FFFF00') {
        migratedSettings['presentation-chord-color'] = default_settings['presentation-chord-color'];
    }

    return migratedSettings;
}

let initialSettings = default_settings;
if (!persistentStorage.get(zustandKey)) initialSettings = migrateFromPersistentStorage();

// Create the Zustand store with persistence
export const useSettingsStore = create<SettingsStore>()(
    persist(
        (set) => {
            return {
                settings: initialSettings,
                updateSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => {
                    set((state) => {
                        const updated: Settings = { ...state.settings };
                        const normalized = normalize_setting_value(key, value);
                        if (normalized === undefined) delete updated[key];
                        else updated[key] = normalized;
                        return { settings: updated };
                    });

                    // Handle special case for poweron setting
                    if (key === 'poweron') update_poweron();
                },
                resetSettings: (keys) => {
                    set((state) => {
                        const updated: Settings = { ...state.settings };
                        const applyDefault = <K extends keyof Settings>(key: K) => {
                            updated[key] = default_settings[key];
                        };
                        for (const key of keys) applyDefault(key);
                        return { settings: updated };
                    });
                },
            };
        },
        {
            name: zustandKey,
            storage: createJSONStorage(() => zustandStorage),
            partialize: (state) => ({ settings: state.settings }),
            version: SETTINGS_STORE_VERSION,
            migrate: (persistedState: unknown, persistedVersion: number) => {
                const state = persistedState as { settings?: Partial<Settings> } | null | undefined;
                const persistedSettings = state?.settings;
                if (!persistedSettings) return { settings: default_settings };

                return { settings: normalize_zustand_settings(persistedSettings, persistedVersion) };
            },
        },
    ),
);

// Export a hook for individual settings
export function useSetting<K extends keyof Settings>(key: K): [Settings[K], (value: Settings[K]) => void] {
    const setting = useSettingsStore((state) => state.settings[key]);
    const lang = useSettingsStore((state) => state.settings.lang);
    const updateSetting = useSettingsStore((state) => state.updateSetting);

    const resolved = (key === 'use-h-notation' ? resolve_use_h_notation(setting as boolean | undefined, lang) : setting) as Settings[K];
    return [resolved, (value: Settings[K]) => updateSetting(key, value)];
}

// Non-hook function to get a setting value (for use outside React components)
export function getSetting<K extends keyof Settings>(key: K): Settings[K] {
    const settings = useSettingsStore.getState().settings;
    if (key === 'use-h-notation') {
        return resolve_use_h_notation(settings['use-h-notation'], settings.lang) as Settings[K];
    }
    return settings[key];
}

// Non-hook function to update a setting (for use outside React components)
export function updateSetting<K extends keyof Settings>(key: K, value: Settings[K]): void {
    useSettingsStore.getState().updateSetting(key, value);
}

// Reset settings to their defaults. For use-h-notation the default is unset,
// which means it follows the current UI language.
export function resetSettings(keys: readonly (keyof Settings)[]): void {
    useSettingsStore.getState().resetSettings(keys);
}

// TODO: Belongs in cordova-setup.ts but would cause a cyclic dependency
export function update_poweron() {
    set_wake_lock_always_on(getSetting('poweron'));
}

export function export_settings_dump(): SettingsDump {
    return {
        state: {
            settings: { ...useSettingsStore.getState().settings },
        },
        version: SETTINGS_STORE_VERSION,
    };
}

export function parse_settings_dump(raw: unknown): Settings {
    if (!is_object(raw)) throw new Error('Invalid settings in data file');

    let raw_settings: unknown = raw;
    let version = SETTINGS_STORE_VERSION;

    if ('state' in raw) {
        const state = raw.state;
        if (!is_object(state) || !is_object(state.settings)) throw new Error('Invalid settings in data file');
        raw_settings = state.settings;
        if (typeof raw.version === 'number' && Number.isFinite(raw.version)) version = raw.version;
    }

    if (!is_object(raw_settings)) throw new Error('Invalid settings in data file');
    return normalize_zustand_settings(raw_settings as Partial<Settings>, version);
}

export function apply_settings_dump(settings: Settings): void {
    useSettingsStore.setState({ settings });
    update_poweron();
}
