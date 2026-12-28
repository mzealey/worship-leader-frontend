import { useEffect } from 'react';
import { useHelpFlashStore } from '../help-navigation';

const FLASH_CLASS = 'help-target-flash';
const RETRY_MS = 100;
const MAX_ATTEMPTS = 60;
const FLASH_MS = 1800;

// Highlights the control or section named by a clicked "How to get there"
// link, waiting briefly for lazy pages or song data to render.
export function HelpTargetHighlighter() {
    const target = useHelpFlashStore((state) => state.target);
    const token = useHelpFlashStore((state) => state.token);
    const clear = useHelpFlashStore((state) => state.clear);

    useEffect(() => {
        if (!target) return;
        let cancelled = false;
        let attempt = 0;
        let retry_timer: number | undefined;
        let remove_timer: number | undefined;
        let highlighted: Element | undefined;

        const find_and_flash = () => {
            if (cancelled) return;
            const scope = target.selector ? document.querySelector(target.selector) : document.body;
            if (!scope) {
                if (attempt++ < MAX_ATTEMPTS) retry_timer = window.setTimeout(find_and_flash, RETRY_MS);
                return;
            }
            highlighted = scope;
            scope.classList.add(FLASH_CLASS);
            scope.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
            remove_timer = window.setTimeout(() => {
                highlighted?.classList.remove(FLASH_CLASS);
                if (!cancelled) clear();
            }, FLASH_MS);
        };

        const frame = window.requestAnimationFrame(find_and_flash);
        return () => {
            cancelled = true;
            if (frame) window.cancelAnimationFrame(frame);
            if (retry_timer) window.clearTimeout(retry_timer);
            if (remove_timer) window.clearTimeout(remove_timer);
            highlighted?.classList.remove(FLASH_CLASS);
        };
    }, [target, token, clear]);

    return null;
}
