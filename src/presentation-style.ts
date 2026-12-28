// Helpers for presentation styling options shared by React components and
// the standalone presentor window.

export const PRESENTATION_FONT_SIZE_MIN = 60;
export const PRESENTATION_FONT_SIZE_MAX = 400;
export const PRESENTATION_FONT_SIZE_STEP = 10;
export const PRESENTATION_FONT_SIZE_DEFAULT = 100;

export interface PresentationStyleInput {
    background_color?: unknown;
    text_color?: unknown;
    background_image?: unknown;
    background_image_brightness?: unknown;
    background_image_blur?: unknown;
    text_shadow?: unknown;
    font_size?: unknown;
}

function clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
}

function finite_number(value: unknown, fallback = 0): number {
    return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export function normalize_presentation_font_size(value: unknown): number {
    if (typeof value === 'number' && Number.isFinite(value)) {
        return Math.round(clamp(value, PRESENTATION_FONT_SIZE_MIN, PRESENTATION_FONT_SIZE_MAX));
    }
    if (typeof value === 'string' && value.trim() !== '') {
        const parsed = Number(value);
        if (Number.isFinite(parsed)) return Math.round(clamp(parsed, PRESENTATION_FONT_SIZE_MIN, PRESENTATION_FONT_SIZE_MAX));
    }
    return PRESENTATION_FONT_SIZE_DEFAULT;
}

export function presentation_font_scale(value: unknown): string {
    return String(normalize_presentation_font_size(value) / 100);
}

export function presentation_background_image_css(value: unknown): string {
    if (typeof value !== 'string' || !value.trim()) return 'none';
    const escaped = value.trim().replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    return `url("${escaped}")`;
}

export function presentation_background_brightness_factor(value: unknown): string {
    const brightness = clamp(finite_number(value, 0), -50, 50);
    return String(1 + brightness / 100);
}

export function presentation_background_blur_css(value: unknown): string {
    const blur = clamp(finite_number(value, 0), 0, 20);
    return `${blur}px`;
}

export function presentation_text_shadow_css(value: unknown): string {
    const shadow = clamp(finite_number(value, 0), 0, 20);
    if (shadow <= 0) return 'none';
    return `0 2px ${shadow}px rgba(0, 0, 0, 0.75)`;
}

export function presentation_css_vars(input: PresentationStyleInput): Record<string, string> {
    return {
        '--presentation-background-color': typeof input.background_color === 'string' && input.background_color ? input.background_color : '#000000',
        '--presentation-text-color': typeof input.text_color === 'string' && input.text_color ? input.text_color : '#FFFFFF',
        '--presentation-background-image': presentation_background_image_css(input.background_image),
        '--presentation-background-image-brightness': presentation_background_brightness_factor(input.background_image_brightness),
        '--presentation-background-image-blur': presentation_background_blur_css(input.background_image_blur),
        '--presentation-text-shadow': presentation_text_shadow_css(input.text_shadow),
        '--presentation-font-scale': presentation_font_scale(input.font_size),
    };
}
