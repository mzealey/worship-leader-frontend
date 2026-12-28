// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { persistentStorage } from '../src/persistent-storage.es5';

describe('settings-store', function () {
    let settingsStoreMod: typeof import('../src/settings-store');

    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();

        // Clear persistent storage to ensure clean state
        persistentStorage.clear();

        // Mock is_bot to return false
        vi.doMock('../src/splash-util.es5', () => ({
            is_bot: () => false,
        }));

        // Mock is_cordova to return false
        vi.doMock('../src/util', () => ({
            is_cordova: () => false,
        }));

        settingsStoreMod = await import('../src/settings-store');
    });

    afterEach(() => {
        persistentStorage.clear();
        vi.resetModules();
    });

    describe('useSettingsStore', function () {
        it('initializes with default settings', function () {
            const { settings } = settingsStoreMod.useSettingsStore.getState();

            expect(settings['chord-color']).toBe('#000000');
            expect(settings['chord-font-size']).toBe(100);
            expect(settings['display-chords']).toBe(true);
            expect(settings['display-lyrics']).toBe(true);
            expect(settings['observe-copyright']).toBe(false);
            expect(settings['show-fingering']).toBe(true);
            expect(settings['show-chord-boxes']).toBe(false);
            expect(settings['show-chord-sheet']).toBe(false);
            expect(settings['show-chords-in-presentation']).toBe(false);
            expect(settings['show-chords-once']).toBe(false);
            expect(settings['show-verses-separately']).toBe(false);
            expect(settings['simplify-chords']).toBe(false);
            expect(settings['presentation-background-color']).toBe('#000000');
            expect(settings['presentation-background-image']).toBe('');
            expect(settings['presentation-background-type']).toBe('color');
            expect(settings['presentation-background-image-brightness']).toBe(0);
            expect(settings['presentation-background-image-blur']).toBe(0);
            expect(settings['presentation-chord-color']).toBe('#C0C0C0');
            expect(settings['presentation-font-size']).toBe(100);
            expect(settings['presentation-max-lines']).toBe(0);
            expect(settings['presentation-show-part-title']).toBe(false);
            expect(settings['presentation-text-color']).toBe('#FFFFFF');
            expect(settings['presentation-text-shadow']).toBe(0);
            expect(settings['presentation-position']).toBe('middle');
            expect(settings['song-zoom']).toBe(140);
            expect(settings['use-h-notation']).toBeUndefined();
            expect(settings['use-solfege']).toBe(false);
            expect(settings.poweron).toBe(false);
            expect(settings.sidebyside).toBe(false);
            expect(settings.theme).toBe('');
            expect(settings['app-mode']).toBe('worship');
            expect(settings['auto-scroll-speed']).toBe(10);
            expect(settings['bible-version']).toBe('ESV');
            expect(settings['player-shuffle']).toBe(false);
        });

        it('updateSetting changes a setting value', function () {
            const store = settingsStoreMod.useSettingsStore;
            store.getState().updateSetting('chord-color', '#FF0000');

            expect(store.getState().settings['chord-color']).toBe('#FF0000');
        });

        it('updateSetting changes boolean settings', function () {
            const store = settingsStoreMod.useSettingsStore;
            store.getState().updateSetting('display-chords', false);

            expect(store.getState().settings['display-chords']).toBe(false);
        });

        it('updateSetting persists changes to storage', function () {
            const store = settingsStoreMod.useSettingsStore;
            store.getState().updateSetting('song-zoom', 200);

            const stored = persistentStorage.get('settings-storage');
            expect(stored).toBeTruthy();
            const parsed = JSON.parse(stored!);
            expect(parsed.state.settings['song-zoom']).toBe(200);
        });
    });

    describe('settings export/import', function () {
        it('exports the full zustand settings dump and imports it back', function () {
            const mod = settingsStoreMod;
            mod.updateSetting('theme', 'dark');
            mod.updateSetting('auto-scroll-speed', 20);
            mod.updateSetting('chord-color', '#123456');

            const dump = mod.export_settings_dump();
            expect(dump.version).toBe(mod.SETTINGS_STORE_VERSION);
            expect(dump.state.settings['theme']).toBe('dark');
            expect(dump.state.settings['auto-scroll-speed']).toBe(20);
            expect(dump.state.settings['chord-color']).toBe('#123456');

            mod.updateSetting('theme', '');
            mod.updateSetting('auto-scroll-speed', 10);
            mod.updateSetting('chord-color', '#000000');

            const parsed = mod.parse_settings_dump(dump);
            mod.apply_settings_dump(parsed);
            expect(mod.useSettingsStore.getState().settings['theme']).toBe('dark');
            expect(mod.useSettingsStore.getState().settings['auto-scroll-speed']).toBe(20);
            expect(mod.useSettingsStore.getState().settings['chord-color']).toBe('#123456');
        });

        it('accepts plain settings and fills defaults for newer versions', function () {
            const parsed = settingsStoreMod.parse_settings_dump({ theme: 'paper', 'auto-scroll-speed': 16 });
            expect(parsed.theme).toBe('paper');
            expect(parsed['auto-scroll-speed']).toBe(16);
            expect(parsed['chord-color']).toBe('#000000');
            expect(parsed['app-mode']).toBe('worship');
        });

        it('rejects invalid settings data', function () {
            expect(() => settingsStoreMod.parse_settings_dump(null)).toThrow('Invalid settings in data file');
            expect(() => settingsStoreMod.parse_settings_dump('bad')).toThrow('Invalid settings in data file');
            expect(() => settingsStoreMod.parse_settings_dump({ state: { settings: 'bad' } })).toThrow('Invalid settings in data file');
            expect(() => settingsStoreMod.parse_settings_dump({ state: 'bad' })).toThrow('Invalid settings in data file');
        });

        it('sanitises unsafe colours, background images and invalid setting types on import', function () {
            const parsed = settingsStoreMod.parse_settings_dump({
                'chord-color': 'red" onmouseover="alert(1)',
                'presentation-chord-color': 'url(javascript:alert(1))',
                'presentation-background-image': 'javascript:alert(1)',
                lang: 123,
                'song-zoom': 'constructor',
                'app-mode': 'bogus',
                theme: 'sepia',
                'display-chords': 'false',
                'auto-scroll-speed': 9999,
                'presentation-position': 'bottom',
                'presentation-background-type': 'video',
                'presentation-font-size': 'huge',
                'bible-version': 123,
                'show-key-in-list': 'yes',
            });

            expect(parsed['chord-color']).toBe('#000000');
            expect(parsed['presentation-chord-color']).toBe('#C0C0C0');
            expect(parsed['presentation-background-image']).toBe('');
            expect(parsed.lang).toBeUndefined();
            expect(parsed['song-zoom']).toBe(140);
            expect(parsed['app-mode']).toBe('worship');
            expect(parsed.theme).toBe('');
            expect(parsed['display-chords']).toBe(true);
            expect(parsed['auto-scroll-speed']).toBe(40);
            expect(parsed['presentation-position']).toBe('middle');
            expect(parsed['presentation-background-type']).toBe('color');
            expect(parsed['presentation-font-size']).toBe(100);
            expect(parsed['bible-version']).toBe('ESV');
            expect(parsed['show-key-in-list']).toBeUndefined();
        });

        it('keeps valid imported colours, images and optional settings', function () {
            const parsed = settingsStoreMod.parse_settings_dump({
                'chord-color': '#AbCdEf',
                'presentation-text-color': '#fff',
                'presentation-background-image': 'data:image/png;base64,abc123',
                lang: 'de',
                'show-key-in-list': true,
                'use-h-notation': false,
            });

            expect(parsed['chord-color']).toBe('#AbCdEf');
            expect(parsed['presentation-text-color']).toBe('#fff');
            expect(parsed['presentation-background-image']).toBe('data:image/png;base64,abc123');
            expect(parsed.lang).toBe('de');
            expect(parsed['show-key-in-list']).toBe(true);
            expect(parsed['use-h-notation']).toBe(false);
        });
    });

    describe('useSetting hook', function () {
        it('is exported as a function', function () {
            expect(typeof settingsStoreMod.useSetting).toBe('function');
        });
    });

    describe('getSetting', function () {
        it('returns current setting value', function () {
            expect(settingsStoreMod.getSetting('song-zoom')).toBe(140);
            expect(settingsStoreMod.getSetting('display-lyrics')).toBe(true);
            expect(settingsStoreMod.getSetting('theme')).toBe('');
        });

        it('defaults H notation from the UI language until explicitly set', function () {
            expect(settingsStoreMod.getSetting('use-h-notation')).toBe(false);

            settingsStoreMod.updateSetting('lang', 'de');
            expect(settingsStoreMod.getSetting('use-h-notation')).toBe(true);

            settingsStoreMod.updateSetting('lang', 'ru');
            expect(settingsStoreMod.getSetting('use-h-notation')).toBe(true);

            settingsStoreMod.updateSetting('lang', 'en');
            expect(settingsStoreMod.getSetting('use-h-notation')).toBe(false);

            settingsStoreMod.updateSetting('lang', 'az-RU');
            expect(settingsStoreMod.getSetting('use-h-notation')).toBe(true);

            settingsStoreMod.updateSetting('lang', 'tr-RU');
            expect(settingsStoreMod.getSetting('use-h-notation')).toBe(false);
        });

        it('uses an explicit H notation setting over the UI language default', function () {
            settingsStoreMod.updateSetting('lang', 'de');
            expect(settingsStoreMod.getSetting('use-h-notation')).toBe(true);

            settingsStoreMod.updateSetting('use-h-notation', false);
            expect(settingsStoreMod.getSetting('use-h-notation')).toBe(false);

            settingsStoreMod.updateSetting('lang', 'en');
            settingsStoreMod.updateSetting('use-h-notation', true);
            expect(settingsStoreMod.getSetting('use-h-notation')).toBe(true);
        });
    });

    describe('updateSetting', function () {
        it('updates a setting value', function () {
            settingsStoreMod.updateSetting('show-key-in-list', true);

            expect(settingsStoreMod.getSetting('show-key-in-list')).toBe(true);
        });
    });

    describe('resetSettings', function () {
        it('resets the given settings and unsets H notation', function () {
            settingsStoreMod.updateSetting('lang', 'de');
            settingsStoreMod.updateSetting('song-zoom', 200);
            settingsStoreMod.updateSetting('use-h-notation', false);

            settingsStoreMod.resetSettings(['song-zoom', 'use-h-notation']);

            expect(settingsStoreMod.getSetting('song-zoom')).toBe(140);
            expect(settingsStoreMod.useSettingsStore.getState().settings['use-h-notation']).toBeUndefined();
            expect(settingsStoreMod.getSetting('use-h-notation')).toBe(true);
        });
    });

    describe('resolve_use_h_notation', function () {
        it('defaults to H for H-using languages and Western otherwise', function () {
            expect(settingsStoreMod.resolve_use_h_notation(undefined, 'de')).toBe(true);
            expect(settingsStoreMod.resolve_use_h_notation(undefined, 'ru')).toBe(true);
            expect(settingsStoreMod.resolve_use_h_notation(undefined, 'cs')).toBe(true);
            expect(settingsStoreMod.resolve_use_h_notation(undefined, 'en')).toBe(false);
            expect(settingsStoreMod.resolve_use_h_notation(undefined, 'fr')).toBe(false);
            expect(settingsStoreMod.resolve_use_h_notation(undefined, undefined)).toBe(false);
            expect(settingsStoreMod.resolve_use_h_notation(false, 'de')).toBe(false);
            expect(settingsStoreMod.resolve_use_h_notation(true, 'en')).toBe(true);
        });
    });

    describe('migration from persistentStorage', function () {
        it('migrates legacy settings that were live before the React app', async function () {
            persistentStorage.set('setting-display-chords', 'false');
            persistentStorage.set('setting-display-lyrics', 'false');
            persistentStorage.set('setting-show-fingering', 'false');
            persistentStorage.set('setting-show-key-in-list', 'true');
            persistentStorage.set('setting-sidebyside', 'true');
            persistentStorage.set('setting-use-solfege', 'true');
            persistentStorage.set('setting-poweron', 'true');
            persistentStorage.set('observe-copyright', 'true');
            persistentStorage.set('setting-chord-color', '#112233');
            persistentStorage.set('setting-lang', 'de');
            persistentStorage.set('setting-song-zoom', 'large');
            // These settings were never live in the legacy app and must not be ported.
            persistentStorage.set('setting-chord-font-size', '150');
            persistentStorage.set('setting-auto-scroll-speed', '30');

            vi.resetModules();
            vi.doMock('../src/splash-util.es5', () => ({
                is_bot: () => false,
            }));
            vi.doMock('../src/util', () => ({
                is_cordova: () => false,
            }));

            const freshMod = await import('../src/settings-store');

            expect(freshMod.getSetting('display-chords')).toBe(false);
            expect(freshMod.getSetting('display-lyrics')).toBe(false);
            expect(freshMod.getSetting('show-fingering')).toBe(false);
            expect(freshMod.getSetting('show-key-in-list')).toBe(true);
            expect(freshMod.getSetting('sidebyside')).toBe(true);
            expect(freshMod.getSetting('use-solfege')).toBe(true);
            expect(freshMod.getSetting('poweron')).toBe(true);
            expect(freshMod.getSetting('observe-copyright')).toBe(true);
            expect(freshMod.getSetting('chord-color')).toBe('#112233');
            expect(freshMod.getSetting('lang')).toBe('de');
            expect(freshMod.getSetting('song-zoom')).toBe(180);
            expect(freshMod.getSetting('chord-font-size')).toBe(100);
            expect(freshMod.getSetting('auto-scroll-speed')).toBe(10);
        });

        it('drops obsolete legacy settings during migration', async function () {
            persistentStorage.set('setting-transitions', 'true');
            persistentStorage.set('setting-hide-toolbar-btn', 'true');
            persistentStorage.set('setting-show-help', 'true');
            persistentStorage.set('setting-show-help-changed', 'true');
            persistentStorage.set('setting-song-zoom', 'large');

            vi.resetModules();
            vi.doMock('../src/splash-util.es5', () => ({
                is_bot: () => false,
            }));
            vi.doMock('../src/util', () => ({
                is_cordova: () => false,
            }));

            const freshMod = await import('../src/settings-store');

            expect(freshMod.getSetting('song-zoom')).toBe(180);
            expect(persistentStorage.get('setting-transitions')).toBeUndefined();
            expect(persistentStorage.get('setting-hide-toolbar-btn')).toBeUndefined();
            expect(persistentStorage.get('setting-show-help')).toBeUndefined();
            expect(persistentStorage.get('setting-show-help-changed')).toBeUndefined();
        });

        it('normalizes persisted settings values', async function () {
            persistentStorage.set(
                'settings-storage',
                JSON.stringify({
                    state: { settings: { 'song-zoom': 'large', 'chord-font-size': '150', 'display-lyrics': false } },
                    version: 0,
                }),
            );

            vi.resetModules();
            vi.doMock('../src/splash-util.es5', () => ({
                is_bot: () => false,
            }));
            vi.doMock('../src/util', () => ({
                is_cordova: () => false,
            }));

            const freshMod = await import('../src/settings-store');

            expect(freshMod.getSetting('song-zoom')).toBe(180);
            expect(freshMod.getSetting('chord-font-size')).toBe(150);
            expect(freshMod.getSetting('display-lyrics')).toBe(false);
        });

        it('normalizes song-zoom values', function () {
            expect(settingsStoreMod.normalize_song_zoom('vsmall')).toBe(100);
            expect(settingsStoreMod.normalize_song_zoom('xxlarge')).toBe(300);
            expect(settingsStoreMod.normalize_song_zoom('200')).toBe(200);
            expect(settingsStoreMod.normalize_song_zoom(10)).toBe(60);
            expect(settingsStoreMod.normalize_song_zoom(1000)).toBe(400);
            expect(settingsStoreMod.normalize_song_zoom('invalid')).toBe(140);
            expect(settingsStoreMod.normalize_song_zoom('constructor')).toBe(140);
        });

        it('sanitises values passed directly to updateSetting and guards H notation', function () {
            settingsStoreMod.updateSetting('chord-color', 'red" onclick="alert(1)' as any);
            expect(settingsStoreMod.getSetting('chord-color')).toBe('#000000');

            settingsStoreMod.updateSetting('lang', 123 as any);
            expect(settingsStoreMod.getSetting('lang')).toBeUndefined();
            expect(settingsStoreMod.language_uses_h_notation(123 as any)).toBe(false);
        });

        it('normalizes invalid persisted settings and drops unknown keys', async function () {
            persistentStorage.set(
                'settings-storage',
                JSON.stringify({
                    state: { settings: { 'app-mode': 'invalid', 'player-shuffle': 'yes', theme: 'dark', 'hide-toolbar-btn': true } },
                    version: 0,
                }),
            );

            vi.resetModules();
            vi.doMock('../src/splash-util.es5', () => ({ is_bot: () => false }));
            vi.doMock('../src/util', () => ({ is_cordova: () => false }));

            const freshMod = await import('../src/settings-store');
            expect(freshMod.getSetting('app-mode')).toBe('worship');
            expect(freshMod.getSetting('player-shuffle')).toBe(false);
            expect(freshMod.getSetting('theme')).toBe('dark');
            expect(freshMod.useSettingsStore.getState().settings).not.toHaveProperty('hide-toolbar-btn');
        });

        it('keeps valid settings stored by the React app', async function () {
            persistentStorage.set(
                'settings-storage',
                JSON.stringify({
                    state: { settings: { 'app-mode': 'player', 'player-shuffle': true, lang: 'az-RU' } },
                    version: 0,
                }),
            );

            vi.resetModules();
            vi.doMock('../src/splash-util.es5', () => ({ is_bot: () => false }));
            vi.doMock('../src/util', () => ({ is_cordova: () => false }));

            const freshMod = await import('../src/settings-store');
            expect(freshMod.getSetting('app-mode')).toBe('player');
            expect(freshMod.getSetting('player-shuffle')).toBe(true);
            expect(freshMod.getSetting('lang')).toBe('az-RU');
        });

        it('normalizes chord font size values', function () {
            expect(settingsStoreMod.normalize_chord_font_size(100)).toBe(100);
            expect(settingsStoreMod.normalize_chord_font_size('150')).toBe(150);
            expect(settingsStoreMod.normalize_chord_font_size(10)).toBe(50);
            expect(settingsStoreMod.normalize_chord_font_size(1000)).toBe(200);
            expect(settingsStoreMod.normalize_chord_font_size('invalid')).toBe(100);
        });

        it('normalizes presentation font size values', function () {
            expect(settingsStoreMod.normalize_presentation_font_size(100)).toBe(100);
            expect(settingsStoreMod.normalize_presentation_font_size('150')).toBe(150);
            expect(settingsStoreMod.normalize_presentation_font_size(10)).toBe(60);
            expect(settingsStoreMod.normalize_presentation_font_size(1000)).toBe(400);
            expect(settingsStoreMod.normalize_presentation_font_size('invalid')).toBe(100);
        });

        it('persists and resets the presentation font size', function () {
            settingsStoreMod.updateSetting('presentation-font-size', 160);
            const parsed = JSON.parse(persistentStorage.get('settings-storage')!);
            expect(parsed.state.settings['presentation-font-size']).toBe(160);

            settingsStoreMod.resetSettings(['presentation-font-size']);
            expect(settingsStoreMod.getSetting('presentation-font-size')).toBe(100);
        });

        it('handles malformed boolean values', async function () {
            persistentStorage.set('setting-display-chords', 'invalid');

            vi.resetModules();
            vi.doMock('../src/splash-util.es5', () => ({
                is_bot: () => false,
            }));
            vi.doMock('../src/util', () => ({
                is_cordova: () => false,
            }));

            const freshMod = await import('../src/settings-store');

            // Should fall back to default (true) since 'invalid' is not 'true' or 'false'
            expect(freshMod.getSetting('display-chords')).toBe(true);
        });
    });

    describe('is_bot integration', function () {
        it('sets display-chords to false when is_bot returns true', async function () {
            persistentStorage.clear();
            vi.resetModules();

            vi.doMock('../src/splash-util.es5', () => ({
                is_bot: () => true,
            }));
            vi.doMock('../src/util', () => ({
                is_cordova: () => false,
            }));

            const freshMod = await import('../src/settings-store');

            expect(freshMod.getSetting('display-chords')).toBe(false);
        });
    });

    describe('update_poweron', function () {
        it('is exported as a function', function () {
            expect(typeof settingsStoreMod.update_poweron).toBe('function');
        });

        it('does nothing when not in cordova', function () {
            expect(() => settingsStoreMod.update_poweron()).not.toThrow();
        });
    });
});
