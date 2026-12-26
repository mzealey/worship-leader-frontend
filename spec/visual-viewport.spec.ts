import { afterEach, describe, expect, it, vi } from 'vitest';
import { setup_visual_viewport_css } from '../src/visual-viewport';

describe('visual viewport CSS variables', () => {
    const original = Object.getOwnPropertyDescriptor(window, 'visualViewport');

    afterEach(() => {
        if (original) Object.defineProperty(window, 'visualViewport', original);
        else delete (window as unknown as { visualViewport?: unknown }).visualViewport;
    });

    it('tracks the visual viewport size and offset and cleans up its listeners', () => {
        const listeners: Record<string, () => void> = {};
        const viewport = {
            height: 640,
            offsetTop: 24,
            addEventListener: vi.fn((event: string, cb: () => void) => {
                listeners[event] = cb;
            }),
            removeEventListener: vi.fn(),
        };
        Object.defineProperty(window, 'visualViewport', { configurable: true, value: viewport });

        const cleanup = setup_visual_viewport_css();
        expect(document.documentElement.style.getPropertyValue('--app-visual-viewport-height')).toBe('640px');
        expect(document.documentElement.style.getPropertyValue('--app-visual-viewport-top')).toBe('24px');

        viewport.height = 320;
        viewport.offsetTop = 80;
        listeners.resize();
        expect(document.documentElement.style.getPropertyValue('--app-visual-viewport-height')).toBe('320px');
        expect(document.documentElement.style.getPropertyValue('--app-visual-viewport-top')).toBe('80px');

        cleanup();
        expect(viewport.removeEventListener).toHaveBeenCalledWith('resize', expect.any(Function));
        expect(viewport.removeEventListener).toHaveBeenCalledWith('scroll', expect.any(Function));
        expect(document.documentElement.style.getPropertyValue('--app-visual-viewport-height')).toBe('');
        expect(document.documentElement.style.getPropertyValue('--app-visual-viewport-top')).toBe('');
    });
});
