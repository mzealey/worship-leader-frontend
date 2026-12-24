import { readFileSync } from 'node:fs';
import { compileString } from 'sass-embedded';
import { describe, expect, it } from 'vitest';

function compile_scss(path: string): string {
    const source = readFileSync(path, 'utf-8');
    return compileString(source, { loadPaths: ['src/sass'] }).css;
}

describe('shared UI styles', () => {
    it('renders album artwork as a square', () => {
        const css = compile_scss('src/sass/components/_songinfo-sidebar.scss');
        const rule = css.match(/\.sidebar-top-image\s*\{[^}]*\}/)?.[0] ?? '';

        expect(rule).toMatch(/width:\s*100%/);
        expect(rule).toMatch(/aspect-ratio:\s*1\s*\/\s*1/);
        expect(rule).not.toMatch(/max-height/);
    });

    it('keeps the song readable and unblurred behind the View options drawer', () => {
        const css = compile_scss('src/sass/components/_song-view-options.scss');
        const rule = css.match(/\.MuiBackdrop-root\.song-view-options-backdrop\s*\{[^}]*\}/)?.[0] ?? '';

        expect(rule).toMatch(/backdrop-filter:\s*none/);
        expect(rule).toMatch(/-webkit-backdrop-filter:\s*none/);
        expect(rule).not.toMatch(/blur\(/);
    });

    it('keeps presentation lyrics white on the black presentation background', () => {
        const css = compile_scss('src/sass/index.scss');
        const presentation_rule = css.match(/\.presentation-area\s+\.songxml\.presentation\s*\{[^}]*\}/)?.[0] ?? '';

        expect(presentation_rule).toMatch(/color:\s*#fff/);
    });

    it('gives side-by-side song columns an equal flex basis', () => {
        const css = compile_scss('src/sass/index.scss');
        expect(css).toMatch(/\.song-display \.songs > \.flex > \*\s*\{[^}]*flex:\s*1 1 0/);
        expect(css).toMatch(/\.song-display \.songs > \.flex > \.sidebyside-panel\s*\{[^}]*padding:\s*14px 24px 30px/);
    });

    it('keeps printed songs free of screen card styling and black text', () => {
        const css = compile_scss('src/sass/index.scss');
        const print_section = css.slice(css.lastIndexOf('@media only print'));
        expect(print_section).toMatch(/\.song-display \.song-and-details\s*\{[^}]*display:\s*block/);
        expect(print_section).toMatch(/\.song-display \.songs\s*\{[^}]*border:\s*none/);
        expect(print_section).toMatch(/\.songxml,\s*\.presentation-area \.songxml,\s*\.songxml\.presentation\s*\{[^}]*color:\s*#000 !important/);
    });

    it('styles the inline chord color picker as a square grid', () => {
        const css = compile_scss('src/sass/components/_chord.scss');
        expect(css).toMatch(/\.chord-color-grid\s*\{[^}]*grid-template-columns:\s*repeat\(9, minmax\(0, 1fr\)\)/);
        expect(css).toMatch(/\.chord-color-grid \.chord-color-swatch\s*\{[^}]*border-radius:\s*0/);
    });
});
