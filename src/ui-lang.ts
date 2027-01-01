// Current UI language code, kept in a tiny standalone module so metadata
// loaders can check whether server-injected localized payloads match the
// active UI language without importing the full langpack module.
let current: string | undefined;

function server_lang_from_dom(): string {
    if (typeof document === 'undefined') return 'en';
    const script = document.querySelector('script[id^="json-langpack-"]');
    const id = script?.id;
    return id ? id.slice('json-langpack-'.length) : 'en';
}

export function get_ui_lang(): string {
    if (!current) current = server_lang_from_dom();
    return current;
}

export function set_ui_lang(lang: string): void {
    current = lang || 'en';
}
