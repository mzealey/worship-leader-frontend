import { describe, expect, it } from 'vitest';
import { create_app_theme } from '../src/themes';

describe('app themes', () => {
    it('creates the Legacy light scheme with the old jQuery Mobile palette', () => {
        const theme = create_app_theme();
        const legacy = theme.colorSchemes.legacy?.palette;

        expect(legacy?.mode).toBe('light');
        expect(legacy?.primary?.main).toBe('#3388CC');
        expect(legacy?.background?.default).toBe('#F9F9F9');
        expect(legacy?.background?.topbar).toBe('#1D1D1D');
        expect(legacy?.text?.primary).toBe('#333333');
        expect(legacy?.text?.link).toBe('#3388CC');
    });
});
