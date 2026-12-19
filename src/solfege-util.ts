import { solfege_label } from './i18n/messages';
import { getSetting } from './settings-store';

export function maybe_convert_solfege(val: string): string {
    if (!getSetting('use-solfege')) return val;

    return val.replace(/\b[A-GH]/g, (match) => {
        // Russian
        if (match == 'H') match = 'B';

        return solfege_label(match) || match;
    });
}
