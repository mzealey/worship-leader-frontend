// Track the currently active UI language for modules which need to load
// per-locale metadata without depending on the full langpack module.
let current_ui_lang = 'en';

export function set_ui_lang(lang?: string) {
    current_ui_lang = lang || 'en';
}

export function get_ui_lang() {
    return current_ui_lang || 'en';
}
