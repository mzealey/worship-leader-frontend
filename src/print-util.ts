import { is_cordova } from './util';

/**
 * Shared print utility that works across both song and songbook printing.
 * Handles both standard window.print() and Cordova plugin-based printing.
 *
 * @param onAfterPrint Optional callback to execute after printing succeeds
 * @param prepareForPrint Optional function that returns true if layout changes were made (requiring setTimeout)
 * @param onPrintComplete Optional callback executed after printing completes (successfully or not)
 */
export function handlePrint(onAfterPrint?: () => void, prepareForPrint?: () => boolean, onPrintComplete?: (success: boolean) => void): void {
    const actualPrint = () => {
        if (is_cordova() && window.cordova?.plugins?.printer) {
            // Cordova webviews don't support printing natively so we need to use a plugin
            window.cordova.plugins.printer.print('', {}, (res: boolean) => {
                if (res && onAfterPrint) {
                    onAfterPrint();
                }
                onPrintComplete?.(!!res);
            });
        } else {
            // Desktop browsers, safari (mobile) all support the standard window.print
            try {
                window.print(); // note this is synchronous
                onAfterPrint?.();
                onPrintComplete?.(true);
            } catch (e) {
                // Rarely browsers (edge, perhaps IE with no printer drivers) do an err if print was cancelled
                onPrintComplete?.(false);
            }
        }
    };

    // If preparation was done and layout changes were made, delay print to allow reflow
    if (prepareForPrint && prepareForPrint()) {
        setTimeout(actualPrint, 0);
    } else {
        actualPrint();
    }
}
