import EN_LANGPACK from '../langpack/en.json';
import { DEFAULT_LOCALE } from './i18n/locales';

/**
 * Minimal language/tag dictionaries generated from the main repo `langpack/`
 * sources by `offline/util/build_langpack.pl`.
 *
 * They give the app language and tag names immediately (including offline)
 * while server metadata refreshes still provide newly added song languages
 * and tags at runtime.
 */
export interface BundledLangpack {
    language_names: Record<string, string>;
    tag_groups: Record<string, string>;
    tags: Record<string, string>;
}

const LOADERS = import.meta.glob(['../langpack/*.json', '!../langpack/en.json'], { import: 'default' }) as Record<string, () => Promise<BundledLangpack>>;

const cache = new Map<string, BundledLangpack>([['en', EN_LANGPACK as BundledLangpack]]);

export function bundled_langpack(locale?: string): BundledLangpack {
    return cache.get(locale ?? '') ?? cache.get(DEFAULT_LOCALE)!;
}

export async function load_bundled_langpack(locale: string): Promise<BundledLangpack> {
    const cached = cache.get(locale);
    if (cached) return cached;
    const loader = LOADERS[`../langpack/${locale}.json`];
    if (!loader) return bundled_langpack(DEFAULT_LOCALE);
    try {
        const data = await loader();
        cache.set(locale, data);
        return data;
    } catch {
        return bundled_langpack(DEFAULT_LOCALE);
    }
}
