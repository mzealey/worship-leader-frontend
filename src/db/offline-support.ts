import { get_client_type } from '../globals';

export let supports_browser_sqlite: boolean =
    !!(get_client_type() == 'www' || get_client_type() == 'chr') &&
    /* iOS 14 doesn't have this key capability for sqlite wasm */
    !!window.BigInt64Array &&
    /* Some androids dont seem to have this required for the OPFSCoopSyncVFS worker */
    !!window.FinalizationRegistry;

export function disable_browser_sqlite() {
    supports_browser_sqlite = false;
}
