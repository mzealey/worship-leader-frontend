import { create } from 'zustand';
import EN_TRANSLATIONS from '../langpack/en.json';
import { send_ui_notification } from './component/notify';
import { BUILD_TYPE, DEBUG } from './globals';
import type { DBLangCode } from './lang-types';
import { updateSetting } from './settings-store';
import { song_language_translations } from './song-languages';
import { LOCALE_SORT } from './sort-helpers';
import { fetch_json } from './util';

type TranslationPack = Record<string, unknown>;

const embedded_english = EN_TRANSLATIONS as TranslationPack;

// Currently active language translation pack and the English fallback.
let translations: TranslationPack = {};
let english_translations: TranslationPack = embedded_english;

function set_document_lang(lang: string) {
    const direction = get_translation('langpack_direction') || 'ltr';
    [document.documentElement, document.body].forEach((e) => {
        e.setAttribute('dir', direction);
        e.setAttribute('lang', lang);
    });
}

// Load a language pack
export async function lang_setup(lang = 'en') {
    const new_lang = lang || 'en';

    // If we are in a live build then see if we previously had the correct langpack injected
    let new_translation: TranslationPack | undefined;
    if (BUILD_TYPE == 'www') {
        const elem = document.getElementById(`json-langpack-${new_lang}`);
        if (elem) new_translation = JSON.parse(elem.innerHTML);
    }

    try {
        // force reload when www client to get latest data. Service worker should do this for us automatically anyway
        if (!new_translation)
            // TODO: force reload when www client to get latest data. Service worker should do this for us automatically anyway
            new_translation = await fetch_json<TranslationPack>(`langpack/${new_lang}.json`); //, has_service_worker || BUILD_TYPE != 'www' ? { cache: 'no-cache' } : {});

        if (!new_translation || typeof new_translation !== 'object') throw new Error('Invalid language pack');

        // Test mode override whene we don't have this set - in prod builds it should be set for all langpacks
        if (!('langpack_direction' in new_translation)) new_translation['langpack_direction'] = 'ltr';

        translations = new_translation;
        if (new_lang === 'en') english_translations = { ...embedded_english, ...new_translation };

        // Set document-level dir/lang attributes. These are outside React's DOM so
        // handled directly; also set in a useEffect in App.tsx for React synchronisation.
        set_document_lang(new_lang);
        return new_lang;
    } catch (_e) {
        // file not found. The only case when this could potentially happen is
        // if we are a webapp running offline and someone goes to an uncached
        // language. English will always be cached from the service-worker.
        //
        // But it appears that we are getting this in some spiders or the
        // occasional samsung browser where there is no error defined. I saw
        // this once on a device where I hit the stop button half way through
        // the loading process, which I guess can cancel xhr requests.
        /*
        send_error_report('langpack-no-load', undefined, {
            lang: _app_lang,
            http: { status: http_err.status, text: http_err.statusText },
            connection: navigator.onLine ? 'online' : 'offline',
            f: `langpack/${_app_lang}.json`,
        });
        */
        send_ui_notification({ message_code: 'langpack-not-loaded' });

        if (new_lang !== 'en') return await lang_setup('en');

        // Even the English pack failed to load. Use the embedded English pack so
        // the app still has usable labels, and report the loaded language clearly.
        translations = embedded_english;
        english_translations = embedded_english;
        set_document_lang('en');
        return 'en';
    }
}

export const _lang_setup = lang_setup;

interface AppLangState {
    appLang: string | undefined;
    setLanguage: (lang: string) => Promise<void>;
}

export const useAppLang = create<AppLangState>((set) => ({
    appLang: undefined,
    setLanguage: async (lang) => {
        const loaded_lang = await lang_setup(lang);
        set({ appLang: loaded_lang });
        updateSetting('lang', loaded_lang);
    },
}));

type TranslationContext = unknown;

function lookup_translation(pack: TranslationPack, name: string): string | undefined {
    const parts = name?.split('.');
    const value =
        parts?.length == 2
            ? (() => {
                  const parent = pack[parts[0]];
                  return parent && typeof parent === 'object' ? (parent as Record<string, unknown>)[parts[1]] : undefined;
              })()
            : parts
              ? pack[parts[0]]
              : undefined;

    return typeof value === 'string' ? value : undefined;
}

export function get_translation(name: string, e?: TranslationContext) {
    if (/^lang\./.test(name)) return lang_name(name.replace(/^lang\./, ''));
    const value = lookup_translation(translations, name) ?? lookup_translation(english_translations, name);

    if (DEBUG && value === undefined) {
        console.log('No translation found for ', name, e || 'no element passed');
        return `XXX NO TRANSLATION (${name}) XXX`; // debug only
    }

    return value ?? '';
}

// Return the localized name of a language code
function lang_name(lang_id: string) {
    // The data fetched from the server should always be up to date and more
    // correct than the language pack distributed with this app build.
    const langs = song_language_translations();
    const { appLang } = useAppLang.getState();

    if (appLang && langs?.[lang_id as DBLangCode]?.name?.[appLang]) return langs[lang_id as DBLangCode]!.name![appLang];

    // Fallback to our inbuilt translation or just the language id by itself
    const languageNames = translations['language_names'] as Record<string, string> | undefined;
    return languageNames?.[lang_id] ?? lang_id;
}

function sorted_language_codes(languages: string[]) {
    languages.sort((a, b) => LOCALE_SORT(lang_name(a), lang_name(b)));

    return languages;
}

export function useTranslation() {
    // This should trigger a re-render whenever the language changes
    useAppLang();

    return {
        t: get_translation,
        lang_name,
        sorted_language_codes,
    };
}
