import { readFileSync } from 'node:fs';
import { compileString } from 'sass-embedded';
import { describe, expect, it } from 'vitest';

function compile_scss(path: string): string {
    const source = readFileSync(path, 'utf-8');
    return compileString(source, { loadPaths: ['src/sass'] }).css;
}

describe('Player song page styles', () => {
    const css = compile_scss('src/sass/pages/_player-songinfo.scss');

    it('keeps the top bar play button visible on narrow screens', () => {
        expect(css).toMatch(/\.player-songinfo-page > \.topbar \.app-topbar \.topbar-toolbar\s*\{[^}]*flex-wrap:\s*nowrap/);
        expect(css).toMatch(/\.player-songinfo-page > \.topbar \.app-topbar \.topbar-before\s*\{[^}]*min-width:\s*0/);
        expect(css).toMatch(/\.player-songinfo-page > \.topbar \.app-topbar \.topbar-before > :first-child\s*\{[^}]*flex-shrink:\s*0/);
        expect(css).toMatch(/\.player-songinfo-page > \.topbar \.app-topbar \.topbar-title\s*\{[^}]*min-width:\s*0/);
        expect(css).toMatch(/\.player-songinfo-page > \.topbar \.app-topbar \.topbar-actions\s*\{[^}]*flex:\s*0 0 auto/);
        expect(css).toMatch(/\.player-songinfo-page > \.topbar \.app-topbar \.player-songinfo-play\s*\{[^}]*flex:\s*0 0 auto/);
    });
});
