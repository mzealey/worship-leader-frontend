// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { DBLangCode } from '../src/lang-types';
import { updateSetting } from '../src/settings-store';

vi.mock('../src/song-languages', () => ({
    song_language_translations: vi.fn(),
}));

vi.mock('../src/settings-store', () => ({
    updateSetting: vi.fn(),
}));

vi.mock('../src/component/notification', () => ({
    send_ui_notification: vi.fn(),
}));

describe('langpack', () => {
    let langpackMod: typeof import('../src/langpack');
    let songLanguagesMod: typeof import('../src/song-languages');
    let fetchMock: ReturnType<typeof vi.fn>;

    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();

        fetchMock = vi.fn();
        vi.stubGlobal('fetch', fetchMock);

        document.body.innerHTML = '';

        songLanguagesMod = await import('../src/song-languages');
        langpackMod = await import('../src/langpack');
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    describe('setLanguage', () => {
        it('fetches language pack and sets app language', async () => {
            const mockLangPack = {
                langpack_direction: 'ltr',
                welcome: 'Welcome',
                language_names: { en: 'English' },
            };
            fetchMock.mockResolvedValue({
                json: () => Promise.resolve(mockLangPack),
                ok: true,
            });

            await langpackMod.useAppLang.getState().setLanguage('en');

            expect(fetchMock).toHaveBeenCalledWith('langpack/en.json', expect.anything());
            expect(langpackMod.useAppLang.getState().appLang).toBe('en');

            expect(document.documentElement.getAttribute('dir')).toBe('ltr');
            expect(document.documentElement.getAttribute('lang')).toBe('en');
        });

        it('loads from injected script tag if available', async () => {
            const mockLangPack = { welcome: 'Injected Welcome', langpack_direction: 'ltr' };
            const script = document.createElement('script');
            script.id = 'json-langpack-fr';
            script.type = 'application/json';
            script.innerHTML = JSON.stringify(mockLangPack);
            document.body.appendChild(script);

            await langpackMod.useAppLang.getState().setLanguage('fr');

            expect(fetchMock).not.toHaveBeenCalled();
            expect(langpackMod.get_translation('welcome')).toBe('Injected Welcome');
        });

        it('fallbacks to en if fetch fails', async () => {
            // First call fails
            fetchMock.mockResolvedValueOnce({
                ok: false,
                status: 404,
                statusText: 'Not Found',
            });

            // Second call succeeds
            fetchMock.mockResolvedValueOnce({
                json: () => Promise.resolve({ langpack_direction: 'ltr', ok: 'ok' }),
                ok: true,
            });

            await langpackMod.useAppLang.getState().setLanguage('es');

            expect(langpackMod.useAppLang.getState().appLang).toBe('en');
            expect(fetchMock).toHaveBeenCalledTimes(2);
            expect(fetchMock).toHaveBeenNthCalledWith(1, 'langpack/es.json', expect.anything());
            expect(fetchMock).toHaveBeenNthCalledWith(2, 'langpack/en.json', expect.anything());
            expect(updateSetting).toHaveBeenCalledWith('lang', 'en');
            expect(updateSetting).not.toHaveBeenCalledWith('lang', 'es');
        });

        it('uses the embedded English fallback if English itself fails to load', async () => {
            fetchMock.mockResolvedValue({
                ok: false,
                status: 404,
                statusText: 'Not Found',
            });

            await langpackMod.useAppLang.getState().setLanguage('en');

            expect(langpackMod.useAppLang.getState().appLang).toBe('en');
            expect(langpackMod.get_translation('back')).toBe('Back');
            expect(document.documentElement.getAttribute('lang')).toBe('en');
            expect(updateSetting).toHaveBeenCalledWith('lang', 'en');
        });

        it('persists the requested language when it loads successfully', async () => {
            fetchMock.mockResolvedValue({
                json: () => Promise.resolve({ langpack_direction: 'ltr', welcome: 'Bienvenue' }),
                ok: true,
            });

            await langpackMod.useAppLang.getState().setLanguage('fr');

            expect(langpackMod.useAppLang.getState().appLang).toBe('fr');
            expect(updateSetting).toHaveBeenCalledWith('lang', 'fr');
        });
    });

    describe('get_translation', () => {
        it('returns translation if exists', async () => {
            fetchMock.mockResolvedValue({
                json: () => Promise.resolve({ welcome: 'Welcome', langpack_direction: 'ltr' }),
                ok: true,
            });
            await langpackMod.useAppLang.getState().setLanguage('en');

            expect(langpackMod.get_translation('welcome')).toBe('Welcome');
        });

        it('returns empty string if not found', () => {
            expect(langpackMod.get_translation('non_existent')).toBe('XXX NO TRANSLATION (non_existent) XXX');
        });

        it('falls back to English for keys missing from a non-English pack', async () => {
            fetchMock
                .mockResolvedValueOnce({
                    json: () => Promise.resolve({ langpack_direction: 'ltr', back: 'Retour' }),
                    ok: true,
                })
                .mockResolvedValueOnce({
                    json: () => Promise.resolve({ langpack_direction: 'ltr' }),
                    ok: true,
                });

            await langpackMod.useAppLang.getState().setLanguage('fr');
            expect(langpackMod.get_translation('back')).toBe('Retour');
            expect(langpackMod.get_translation('clear_text')).toBe('Clear text');

            await langpackMod.useAppLang.getState().setLanguage('de');
            expect(langpackMod.get_translation('back')).toBe('Back');
        });

        it('handles dotted key lookup', async () => {
            const mockLangPack = {
                langpack_direction: 'ltr',
                section: { key: 'nested value' },
            };
            fetchMock.mockResolvedValue({
                json: () => Promise.resolve(mockLangPack),
                ok: true,
            });
            await langpackMod.useAppLang.getState().setLanguage('en');

            expect(langpackMod.get_translation('section.key')).toBe('nested value');
        });

        it('returns debug string for dotted key where parent is not an object', async () => {
            const mockLangPack = {
                langpack_direction: 'ltr',
                section: 'not an object',
            };
            fetchMock.mockResolvedValue({
                json: () => Promise.resolve(mockLangPack),
                ok: true,
            });
            await langpackMod.useAppLang.getState().setLanguage('en');

            expect(langpackMod.get_translation('section.key')).toContain('NO TRANSLATION');
        });

        it('returns empty string for dotted key where parent does not exist', async () => {
            const mockLangPack = {
                langpack_direction: 'ltr',
            };
            fetchMock.mockResolvedValue({
                json: () => Promise.resolve(mockLangPack),
                ok: true,
            });
            await langpackMod.useAppLang.getState().setLanguage('en');

            expect(langpackMod.get_translation('missing.key')).toBe('XXX NO TRANSLATION (missing.key) XXX');
        });

        it('handles lang. prefix by calling lang_name', async () => {
            vi.mocked(songLanguagesMod.song_language_translations).mockReturnValue({
                fr: { name: { en: 'French' }, count: 1 },
            } as Record<DBLangCode, { name: Record<string, string>; count: number }>);

            fetchMock.mockResolvedValue({
                json: () => Promise.resolve({ langpack_direction: 'ltr' }),
                ok: true,
            });
            await langpackMod.useAppLang.getState().setLanguage('en');

            expect(langpackMod.get_translation('lang.fr')).toBe('French');
        });

        it('handles lang. prefix falling back to language_names in translation', async () => {
            vi.mocked(songLanguagesMod.song_language_translations).mockReturnValue({} as Record<DBLangCode, { name: Record<string, string>; count: number }>);

            const mockLangPack = {
                langpack_direction: 'ltr',
                language_names: { es: 'Spanish' },
            };
            fetchMock.mockResolvedValue({
                json: () => Promise.resolve(mockLangPack),
                ok: true,
            });
            await langpackMod.useAppLang.getState().setLanguage('en');

            expect(langpackMod.get_translation('lang.es')).toBe('Spanish');
        });

        it('handles lang. prefix falling back to lang_id when no translation found', async () => {
            vi.mocked(songLanguagesMod.song_language_translations).mockReturnValue({} as Record<DBLangCode, { name: Record<string, string>; count: number }>);

            fetchMock.mockResolvedValue({
                json: () => Promise.resolve({ langpack_direction: 'ltr' }),
                ok: true,
            });
            await langpackMod.useAppLang.getState().setLanguage('en');

            expect(langpackMod.get_translation('lang.zz')).toBe('zz');
        });
    });

    describe('useTranslation', () => {
        it('exports useTranslation as a function', () => {
            expect(typeof langpackMod.useTranslation).toBe('function');
        });
    });
});
