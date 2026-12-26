// Keep CSS variables in sync with the visual viewport so fixed bottom sheets
// stay above the mobile virtual keyboard instead of being covered by it.
export function setup_visual_viewport_css(): () => void {
    if (typeof window === 'undefined' || !window.visualViewport) return () => {};

    const viewport = window.visualViewport;
    const root = document.documentElement;

    const update = () => {
        root.style.setProperty('--app-visual-viewport-height', `${Math.round(viewport.height)}px`);
        root.style.setProperty('--app-visual-viewport-top', `${Math.round(viewport.offsetTop)}px`);
    };

    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);

    return () => {
        viewport.removeEventListener('resize', update);
        viewport.removeEventListener('scroll', update);
        root.style.removeProperty('--app-visual-viewport-height');
        root.style.removeProperty('--app-visual-viewport-top');
    };
}
