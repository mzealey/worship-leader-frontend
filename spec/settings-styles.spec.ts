import { readFileSync } from 'node:fs';
import { compileString } from 'sass-embedded';
import { describe, expect, it } from 'vitest';

function compile_scss(path: string): string {
    const source = readFileSync(path, 'utf-8');
    return compileString(source, { loadPaths: ['src/sass'] }).css;
}

describe('settings styles', () => {
    const css = compile_scss('src/sass/pages/_settings.scss');

    it('gives selected toggle buttons a clear primary fill and contrast text', () => {
        expect(css).toMatch(
            /\.settings-field \.MuiToggleButton-root\.Mui-selected[^{]*\{[^}]*background-color:\s*var\(--mui-palette-primary-main\)[^}]*color:\s*var\(--mui-palette-primary-contrastText\)[^}]*border-color:\s*var\(--mui-palette-primary-main\)/,
        );
        expect(css).toMatch(/\.settings-field \.MuiToggleButton-root\.Mui-selected \.settings-db-option-detail\s*\{[^}]*color:\s*inherit/);
    });

    it('shows icons alongside settings section headings', () => {
        expect(css).toMatch(/\.settings-section-heading\s*\{[^}]*display:\s*flex/);
        expect(css).toMatch(/\.settings-section-heading\s*\{[^}]*align-items:\s*center/);
        expect(css).toMatch(/\.settings-section-icon\s*\{[^}]*font-size:\s*18px/);
    });
});
