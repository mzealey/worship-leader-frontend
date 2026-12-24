/** Copy text to the clipboard, with a fallback for older browsers/WebViews. */
export async function copy_to_clipboard(text: string): Promise<boolean> {
    try {
        if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
            return true;
        }
    } catch {
        // Fall through to the legacy clipboard path.
    }

    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    try {
        return typeof document.execCommand === 'function' ? document.execCommand('copy') : false;
    } catch {
        return false;
    } finally {
        textarea.remove();
    }
}
