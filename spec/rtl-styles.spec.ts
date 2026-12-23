import { readFileSync } from 'node:fs';
import { compileString } from 'sass-embedded';
import { describe, expect, it } from 'vitest';

function compile_scss(path: string): string {
    const source = readFileSync(path, 'utf-8');
    return compileString(source, { loadPaths: ['src/sass'] }).css;
}

describe('rtl styles', () => {
    const rtlCss = compile_scss('src/sass/rtl-ui.scss');

    it('mirrors ToggleButtonGroup borders and radii', () => {
        expect(rtlCss).toContain('.MuiToggleButtonGroup-root.MuiToggleButtonGroup-horizontal .MuiToggleButtonGroup-lastButton');
        expect(rtlCss).toMatch(/MuiToggleButtonGroup-lastButton[^{]*\{[^}]*border-left:\s*1px solid var\(--mui-palette-divider\)/);
        expect(rtlCss).toMatch(/MuiToggleButtonGroup-lastButton[^{]*\{[^}]*margin-right:\s*-1px/);
    });

    it('mirrors MUI button icon margins', () => {
        expect(rtlCss).toMatch(/\.MuiButton-startIcon\s*\{[^}]*margin-left:\s*8px;\s*margin-right:\s*-4px/);
    });

    it('mirrors the desktop header layout', () => {
        const css = compile_scss('src/sass/components/_container.scss');
        expect(css).toContain('.desktop-logo svg');
        expect(css).toMatch(/\.desktop-logo svg\s*\{[^}]*margin-inline-start:\s*30px/);
        expect(css).toMatch(/\.desktop-nav\s*\{[^}]*margin-inline-start:\s*auto/);
    });
});
