import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { compileString } from 'sass-embedded';
import { describe, expect, it } from 'vitest';

function compile_scss(path: string): string {
    const source = readFileSync(path, 'utf-8');
    return compileString(source, { loadPaths: ['src/sass'], url: pathToFileURL(resolve(path)) }).css;
}

describe('shared UI styles', () => {
    it('left aligns the first-time welcome page with full-width controls', () => {
        const css = compile_scss('src/sass/pages/_startup.scss');
        const page = css.match(/\.firsttime-welcome-page\s*\{[^}]*\}/)?.[0] ?? '';

        expect(page).toMatch(/align-items:\s*stretch/);
        expect(page).toMatch(/text-align:\s*start/);
    });

    it('makes the song language chooser page wider', () => {
        const css = compile_scss('src/sass/pages/_startup.scss');
        const page = css.match(/\.db-langs-page \.thin-page\s*\{[^}]*\}/)?.[0] ?? '';

        expect(page).toMatch(/width:\s*100%/);
        expect(page).toMatch(/max-width:\s*800px/);
    });

    it('lays out the song database chooser horizontally like the app mode chooser', () => {
        const css = compile_scss('src/sass/pages/_settings.scss');
        expect(css).toMatch(/\.settings-db-chooser\.MuiToggleButtonGroup-root\s*\{[^}]*display:\s*grid/);
        expect(css).toMatch(/\.settings-db-chooser\.MuiToggleButtonGroup-root\s*\{[^}]*grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/);
    });

    it('makes the app mode buttons equal height with boxed illustrations', () => {
        const css = compile_scss('src/sass/components/_app-mode-chooser.scss');
        const button = css.match(/\.app-mode-chooser\.MuiToggleButtonGroup-root \.MuiToggleButton-root\s*\{[^}]*\}/)?.[0] ?? '';

        expect(css).toMatch(/\.app-mode-chooser\.MuiToggleButtonGroup-root\s*\{[^}]*align-items:\s*stretch/);
        expect(button).not.toMatch(/aspect-ratio/);
        expect(css).toMatch(/\.app-mode-chooser-example\s*\{[^}]*height:\s*108px/);
        expect(css).toMatch(/\.app-mode-chooser-example\s*\{[^}]*margin-top:\s*auto/);
        expect(css).toMatch(/\.app-mode-chooser-example\s*\{[^}]*border:\s*1px solid/);
        expect(css).toMatch(/\.app-mode-chooser-illustration\s*\{[^}]*height:\s*100%/);
    });

    it('centres the song language loading spinner', () => {
        const css = compile_scss('src/sass/pages/_startup.scss');
        const loading = css.match(/(?:^|\n)\.db-langs-loading\s*\{[^}]*\}/)?.[0] ?? '';

        expect(loading).toMatch(/display:\s*flex/);
        expect(loading).toMatch(/align-items:\s*center/);
        expect(loading).toMatch(/justify-content:\s*center/);
        expect(loading).toMatch(/width:\s*100%/);
    });

    it('renders album artwork as a square', () => {
        const css = compile_scss('src/sass/components/_songinfo-sidebar.scss');
        const rule = css.match(/\.sidebar-top-image\s*\{[^}]*\}/)?.[0] ?? '';

        expect(rule).toMatch(/width:\s*100%/);
        expect(rule).toMatch(/aspect-ratio:\s*1\s*\/\s*1/);
        expect(rule).not.toMatch(/max-height/);
    });

    it('resets the standalone presentation page margins and scales presentation text', () => {
        const presentation_css = compile_scss('src/sass/presentation.scss');
        expect(presentation_css).toMatch(/html\.presentation,\s*html\.presentation body\s*\{[^}]*margin:\s*0/);
        expect(presentation_css).toMatch(/html\.presentation,\s*html\.presentation body\s*\{[^}]*padding:\s*0/);
        expect(presentation_css).toMatch(
            /\.presentation\.presentation-position-middle #songinfo\s*\{[^}]*min-height:\s*var\(--presentation-viewport-height, 100vh\)/,
        );
        expect(presentation_css).toMatch(/\.presentation:not\(\.vertical\) #songinfo\s*\{[^}]*box-sizing:\s*content-box/);
        expect(presentation_css).toMatch(/\.presentation:not\(\.vertical\) #songinfo\s*\{[^}]*padding-bottom:\s*500px/);
        expect(presentation_css).toMatch(/\.presentation\.presentation-iframe \.presentation-background\s*\{[^}]*display:\s*none/);
        expect(presentation_css).toMatch(
            /\.presentation\.presentation-position-top #songinfo \.songxml,\s*\.presentation\.presentation-position-middle #songinfo \.songxml\s*\{[^}]*padding:\s*calc\(var\(--presentation-viewport-width, 100vw\) \* 0\.05\)/,
        );
        expect(presentation_css).toMatch(
            /\.presentation\.presentation-position-top #songinfo \.songxml,\s*\.presentation\.presentation-position-middle #songinfo \.songxml\s*\{[^}]*box-sizing:\s*border-box/,
        );
        expect(presentation_css).toMatch(/\.presentation-area\.presentation-screen\s*\{[^}]*margin:\s*0/);
        expect(presentation_css).toMatch(
            /\.presentation-area\.presentation-screen \.presentation-song-content\s*\{[^}]*padding:\s*calc\(var\(--presentation-viewport-width, 100vw\) \* 0\.05\)/,
        );
        expect(presentation_css).toMatch(
            /\.presentation-area\.presentation-screen\.presentation-position-top \.songxml,\s*\.presentation-area\.presentation-screen\.presentation-position-middle \.songxml\s*\{[^}]*padding-bottom:\s*0/,
        );
        expect(presentation_css).toMatch(
            /\.presentation-area\.presentation-screen:not\(\.presentation-vertical\) \.presentation-song-content::after\s*\{[^}]*height:\s*500px/,
        );
        expect(presentation_css).toMatch(
            /\.presentation-area\.presentation-screen:not\(\.presentation-vertical\) \.presentation-song-content::after\s*\{[^}]*position:\s*absolute/,
        );
        const dual_present_css = compile_scss('src/sass/dual-present.scss');
        expect(dual_present_css).toMatch(/\.presentation-preview-window > \.presentation-background\s*\{[^}]*position:\s*absolute/);
        expect(dual_present_css).toMatch(/\.presenter-view \.iframe-container\s*\{[^}]*background-color:\s*transparent/);
        expect(presentation_css).toMatch(/\.presentation\.vertical #songinfo\s*\{[^}]*height:\s*var\(--presentation-viewport-height, 100vh\)/);
        expect(presentation_css).toMatch(/\.presentation\.vertical #songinfo \.songxml\.vertical-lr\s*\{[^}]*height:\s*100%/);
        expect(presentation_css).toMatch(/\.presentation\.vertical #songinfo \.songxml\.vertical-lr\s*\{[^}]*overflow:\s*visible/);
        expect(presentation_css).toMatch(/\.presentation-area\.presentation-screen\.presentation-vertical \.presentation-song-content\s*\{[^}]*height:\s*100%/);
        expect(presentation_css).toMatch(
            /\.presentation-area\.presentation-screen\.presentation-vertical \.presentation-song-content \.songxml\.vertical-lr\s*\{[^}]*overflow:\s*visible/,
        );
        expect(presentation_css).toMatch(
            /\.presentation-area\.presentation-screen\.presentation-vertical \.presentation-song-content \.songxml\.vertical-lr::after\s*\{[^}]*width:\s*500px/,
        );
        expect(presentation_css).toMatch(/\.songxml\.vertical-lr:after\s*\{[^}]*width:\s*500px/);
        const print_css = compile_scss('src/sass/print.scss');
        expect(print_css).toMatch(/\.presenter-view,\s*\.presentation-mover-btn\s*\{[^}]*display:\s*none !important/);
        expect(print_css).toMatch(/\.songxml-wrapper\.vertical-lr-wrapper\s*\{[^}]*display:\s*flow-root/);
        expect(print_css).toMatch(/\.songxml\.vertical-lr\s*\{[^}]*overflow:\s*visible/);
        expect(print_css).toMatch(/\.songxml\.vertical-lr\s*\{[^}]*padding-bottom:\s*0/);
        const songbook_viewer_css = compile_scss('src/songbook-viewer.scss');
        expect(songbook_viewer_css).toMatch(/\.song\.vertical-song\s*\{[^}]*column-span:\s*all/);
        const score_css = compile_scss('src/sass/components/_score.scss');
        expect(score_css).toMatch(/font-size:\s*calc\(20pt \* var\(--presentation-font-scale, 1\)\)/);
        expect(score_css).toMatch(/font-size:\s*calc\(30pt \* var\(--presentation-font-scale, 1\)\)/);
        expect(score_css).toMatch(/font-size:\s*calc\(40pt \* var\(--presentation-font-scale, 1\)\)/);
    });

    it('keeps the song readable and unblurred behind the View options drawer', () => {
        const css = compile_scss('src/sass/components/_song-view-options.scss');
        const rule = css.match(/\.MuiBackdrop-root\.song-view-options-backdrop\s*\{[^}]*\}/)?.[0] ?? '';

        expect(rule).toMatch(/backdrop-filter:\s*none/);
        expect(rule).toMatch(/-webkit-backdrop-filter:\s*none/);
        expect(rule).not.toMatch(/blur\(/);
    });

    it('styles the settings section divider', () => {
        const css = compile_scss('src/sass/pages/_settings.scss');
        expect(css).toMatch(/\.settings-divider\s*\{[^}]*border-top:\s*1px solid/);
    });

    it('truncates song list titles in their own reading direction without changing list alignment', () => {
        const css = compile_scss('src/sass/components/_song-list.scss');
        expect(css).toMatch(/\.song-list-item \.MuiListItemText-primary\s*\{[^}]*display:\s*flex/);
        expect(css).toMatch(/\.song-list-item \.MuiListItemText-primary\s*\{[^}]*justify-content:\s*flex-start/);
        expect(css).toMatch(/\.song-list-item \.MuiListItemText-primary > span\[dir\]\s*\{[^}]*min-width:\s*0/);
        expect(css).toMatch(/\.song-list-item \.MuiListItemText-primary > span\[dir\]\s*\{[^}]*overflow:\s*hidden/);
        expect(css).toMatch(/\.song-list-item \.MuiListItemText-primary > span\[dir\]\s*\{[^}]*text-overflow:\s*ellipsis/);
        expect(css).toMatch(/\.song-list-item \.MuiListItemText-primary > span\[dir\]\s*\{[^}]*white-space:\s*nowrap/);
    });

    it('mirrors navigation arrows and the view options drawer in RTL', () => {
        const rtl_css = compile_scss('src/sass/rtl-ui.scss');
        expect(rtl_css).toMatch(/body\[dir=rtl\] \.icon-prev\s*\{[^}]*scaleX\(-1\)/);
        expect(rtl_css).toMatch(/body\[dir=rtl\] \.icon-next\s*\{[^}]*scaleX\(-1\)/);
        expect(rtl_css).toMatch(/body\[dir=rtl\] \.presentation-mover-btn\.pos-left\s*\{[^}]*right:\s*0/);
        const view_css = compile_scss('src/sass/components/_song-view-options.scss');
        expect(view_css).toMatch(/\.MuiDrawer-root\.MuiDrawer-anchorLeft \.MuiDrawer-paper\.song-view-options-drawer\s*\{[^}]*border-right:/);
    });

    it('styles the view options dividers', () => {
        const css = compile_scss('src/sass/components/_song-view-options.scss');
        expect(css).toMatch(/\.view-options-divider\s*\{[^}]*border-top:\s*1px solid/);
    });

    it('keeps presentation lyrics white on the black presentation background', () => {
        const css = compile_scss('src/sass/index.scss');
        const presentation_rule = css.match(/\.presentation-area\s+\.songxml\.presentation\s*\{[^}]*\}/)?.[0] ?? '';

        expect(presentation_rule).toMatch(/color:\s*#fff/);
    });

    it('gives side-by-side song columns an equal flex basis', () => {
        const css = compile_scss('src/sass/index.scss');
        expect(css).toMatch(/\.song-display \.songs > \.flex > \*\s*\{[^}]*flex:\s*1 1 0/);
        expect(css).toMatch(/\.song-display \.songs > \.flex > \.sidebyside-panel\s*\{[^}]*padding:\s*14px 24px 24px/);
    });

    it('avoids extra bottom padding that would make the song page scroll past the viewport', () => {
        const css = compile_scss('src/sass/index.scss');
        const details_rule = css.match(/\.song-display \.song-and-details\s*\{[^}]*\}/)?.[0] ?? '';
        const controls_rule = css.match(/\.song-display \.song-controls\s*\{[^}]*\}/)?.[0] ?? '';

        expect(details_rule).toMatch(/padding:\s*14px 20px 14px/);
        expect(controls_rule).toMatch(/padding:\s*14px 24px 24px/);
    });

    it('keeps favourite hearts red in every theme and state', () => {
        const css = compile_scss('src/sass/index.scss');
        expect(css).toMatch(
            /\.MuiSvgIcon-root\.favourite-heart,\s*\.song-flag\.song-flag-favourite\s*\{[^}]*color:\s*var\(--mui-palette-error-main\) !important/,
        );
        expect(css).toMatch(/\.image-button\.favourite-button \.icon\s*\{[^}]*color:\s*var\(--mui-palette-error-main\) !important/);
    });

    it('keeps the original flag icon the same colour as the other song flags', () => {
        const css = compile_scss('src/sass/index.scss');
        expect(css).not.toMatch(/\.song-flag-original\s*\{[^}]*primary-main/);
    });

    it('keeps mobile dialogs above the virtual keyboard and dialog content scrollable', () => {
        const css = compile_scss('src/sass/index.scss');
        expect(css).toMatch(/\.MuiDialogTitle-root\s*\{[^}]*flex-shrink:\s*0/);
        expect(css).toMatch(/\.MuiDialogContent-root\s*\{[^}]*padding:\s*20px 22px 16px/);
        expect(css).toMatch(/\.MuiDialogContent-root\s*\{[^}]*min-height:\s*0/);
        expect(css).toMatch(/\.MuiDialogContent-root\s*\{[^}]*overflow-y:\s*auto/);
        expect(css).toMatch(/\.MuiDialogContent-root\s*\{[^}]*scroll-padding-top:\s*24px/);
        expect(css).toMatch(/\.MuiDialogContent-root\.dialog-form-content\s*\{[^}]*overflow:\s*visible/);
        expect(css).toMatch(/\.MuiDialogContent-root\.dialog-input-content\s*\{[^}]*padding-top:\s*20px/);
        expect(css).toMatch(/\.MuiDialogContent-root\.dialog-input-content\s*\{[^}]*scroll-padding-top:\s*24px/);
        expect(css).toMatch(/\.MuiDialogActions-root\s*\{[^}]*flex-shrink:\s*0/);
        expect(css).toMatch(/\.MuiDialog-container\s*\{[^}]*top:\s*var\(--app-visual-viewport-top, 0px\) !important/);
        expect(css).toMatch(/\.MuiDialog-container\s*\{[^}]*height:\s*var\(--app-visual-viewport-height, 100dvh\) !important/);
        expect(css).toMatch(/\.MuiDialog-paper\s*\{[^}]*max-height:\s*min\(88dvh, var\(--app-visual-viewport-height, 100dvh\) - 12px\)/);
        expect(css).toMatch(/\.dialog-title\s*\{[^}]*flex-shrink:\s*0/);
        expect(css).toMatch(/\.dialog-title > span\s*\{[^}]*min-width:\s*0/);

        const add_css = compile_scss('src/sass/pages/_add-to-set.scss');
        expect(add_css).toMatch(/\.MuiDialogContent-root\.add-to-set-content\s*\{[^}]*display:\s*flex/);
        expect(add_css).toMatch(/\.MuiDialogContent-root\.add-to-set-content\s*\{[^}]*flex-direction:\s*column/);
        expect(add_css).toMatch(/\.MuiDialogContent-root\.add-to-set-content\s*\{[^}]*flex:\s*1 1 auto/);
        expect(add_css).toMatch(/\.MuiDialogContent-root\.add-to-set-content\s*\{[^}]*min-height:\s*0/);
        expect(add_css).toMatch(/\.MuiDialogContent-root\.add-to-set-content\s*\{[^}]*overflow:\s*visible/);
        expect(add_css).toMatch(/\.MuiDialogContent-root\.add-to-set-content\s*\{[^}]*padding-top:\s*18px/);
        expect(add_css).toMatch(/\.add-to-set-content \.add-to-set-input\s*\{[^}]*flex-shrink:\s*0/);
        expect(add_css).toMatch(/\.add-to-set-content \.add-to-set-list\s*\{[^}]*min-height:\s*0/);
        expect(add_css).toMatch(/\.add-to-set-content \.add-to-set-list\s*\{[^}]*overflow-y:\s*auto/);
    });

    it('keeps the lyrics and sheet music tabs compact with inline icons', () => {
        const css = compile_scss('src/sass/index.scss');
        expect(css).toMatch(/\.song-display \.song-tabs \.MuiTab-root\s*\{[^}]*flex-direction:\s*row/);
        expect(css).toMatch(/\.song-display \.song-tabs \.MuiTab-root\s*\{[^}]*padding:\s*6px 12px/);
        expect(css).toMatch(/\.song-display \.song-tab-label\s*\{[^}]*flex-grow:\s*0/);
    });

    it('makes dropdown menus and filter controls larger on mobile', () => {
        const css = compile_scss('src/sass/index.scss');
        expect(css).toMatch(/@media \(max-width: 599\.95px\)\s*\{[^@]*\.menu-popover-content\s*\{[^}]*min-width:\s*236px/);
        expect(css).toMatch(/@media \(max-width: 599\.95px\)\s*\{[^@]*\.menu-popover-content > \*\s*\{[^}]*min-height:\s*48px/);
        expect(css).toMatch(/\.menu-popover-content \.menu-popover-divider\s*\{[^}]*border-top:\s*1px solid var\(--mui-palette-divider\)/);
        expect(css).toMatch(/@media \(max-width: 599\.95px\)\s*\{[^@]*\.search-filters \.filter-select \.MuiInputBase-root\s*\{[^}]*height:\s*48px/);
        expect(css).toMatch(/@media \(max-width: 599\.95px\)\s*\{[^@]*\.search-filters \.tags-group \.MuiButton-root\s*\{[^}]*min-height:\s*48px/);
        expect(css).toMatch(/@media \(max-width: 599\.95px\)\s*\{[^@]*\.MuiMenuItem-root\s*\{[^}]*min-height:\s*48px/);
        expect(css).toMatch(
            /@media \(max-width: 599\.95px\)\s*\{[^@]*\.song-display \.song-controls-buttons \.MuiNativeSelect-root\s*\{[^}]*font-size:\s*0\.9375rem/,
        );
    });

    it('spans side-by-side chord controls and fingerings across both columns', () => {
        const css = compile_scss('src/sass/index.scss');
        expect(css).toMatch(/\.song-display \.sidebyside-top\s*\{[^}]*padding:\s*14px 24px 0/);
        expect(css).toMatch(
            /\.song-display \.sidebyside-top \.song-controls-buttons\s*\{[^}]*grid-template-columns:\s*repeat\(auto-fit, minmax\(180px, 1fr\)\)/,
        );
        expect(css).toMatch(/\.song-display \.sidebyside-top \.chord-sheet\s*\{[^}]*margin:\s*0/);
    });

    it('keeps printed songs free of screen card styling and black text', () => {
        const css = compile_scss('src/sass/index.scss');
        const print_section = css.slice(css.lastIndexOf('@media only print'));
        expect(print_section).toMatch(/\.song-display \.song-and-details\s*\{[^}]*display:\s*block/);
        expect(print_section).toMatch(/\.song-display \.songs\s*\{[^}]*border:\s*none/);
        expect(print_section).toMatch(/\.songxml,\s*\.presentation-area \.songxml,\s*\.songxml\.presentation\s*\{[^}]*color:\s*#000 !important/);
        expect(print_section).toMatch(/a,\s*\.MuiLink-root,\s*\.search-link\s*\{[^}]*text-decoration:\s*none !important/);
    });

    it('hides the duplicate song title in the sidebar when printing', () => {
        const sidebar_css = compile_scss('src/sass/components/_songinfo-sidebar.scss');
        const normal = sidebar_css.search(/\.songinfo-side-panel \.songinfo-side-title\s*\{[^}]*display:\s*flex/);
        const print = sidebar_css.search(/@media only print\s*\{\s*\.songinfo-side-panel \.songinfo-side-title\s*\{[^}]*display:\s*none/);
        expect(normal).toBeGreaterThanOrEqual(0);
        expect(print).toBeGreaterThan(normal);
    });

    it('styles the inline chord color picker as a rounded swatch table', () => {
        const css = compile_scss('src/sass/components/_chord.scss');
        expect(css).toMatch(/\.chord-color-grid\s*\{[^}]*grid-template-columns:\s*repeat\(12, minmax\(0, 1fr\)\)/);
        expect(css).toMatch(/\.chord-color-grid\s*\{[^}]*padding:\s*10px/);
        expect(css).toMatch(/\.chord-color-grid\s*\{[^}]*border-radius:\s*12px/);
        expect(css).toMatch(/\.chord-color-grid \.chord-color-swatch\s*\{[^}]*border-radius:\s*6px/);
        expect(css).toMatch(/\.chord-color-picker \.view-options-color-row\s*\{[^}]*background-color:\s*transparent/);
        expect(css).toMatch(/\.chord-color-picker \.view-options-color-row\s*\{[^}]*font-family:\s*var\(--app-font-display\)/);
        expect(css).toMatch(/\.chord-color-picker \.view-options-color-row\s*\{[^}]*font-size:\s*0\.875rem/);
        expect(css).toMatch(/\.chord-color-picker \.view-options-color-row\s*\{[^}]*font-weight:\s*520/);
        expect(css).toMatch(/\.chord-color-picker \.view-options-color-row\s*\{[^}]*padding-inline:\s*0 19px/);
        expect(css).toMatch(/\.chord-color-picker \.view-options-color-row\s*\{[^}]*text-align:\s*start/);
        expect(css).toMatch(/\.chord-color-circle\s*\{[^}]*width:\s*20px[^}]*height:\s*20px/);
        expect(css).toMatch(/\.view-options-content \.view-options-color-row\s*\{[^}]*font-size:\s*0\.9375rem[^}]*font-weight:\s*450/);
        expect(css).toMatch(/\.song-view-options-content \.chord-color-grid\s*\{[^}]*grid-template-columns:\s*repeat\(6, minmax\(0, 1fr\)\)/);
        expect(css).toMatch(/\.song-view-options-content \.chord-color-grid\s*\{[^}]*padding:\s*8px/);
    });

    it('styles presentation subsections, 16:9 background previews and consistent color picker rows', () => {
        const presentation_css = compile_scss('src/sass/components/_presentation-options.scss');
        expect(presentation_css).toMatch(/\.presentation-options-divider\s*\{[^}]*border-top:\s*1px solid/);
        expect(presentation_css).toMatch(/\.songxml\.presentation\s*\{[^}]*font-size:\s*calc\(16px \* var\(--presentation-font-scale, 1\)\)/);
        expect(presentation_css).not.toMatch(/\.presentation-options-subsection\s*\{[^}]*border:/);
        expect(presentation_css).toMatch(/\.presentation-background-image-preview\s*\{[^}]*aspect-ratio:\s*16\s*\/\s*9/);
        expect(presentation_css).toMatch(/\.presentation-inline-field\s*\{[^}]*display:\s*flex/);
        expect(presentation_css).toMatch(/\.presentation-inline-field\s*\{[^}]*justify-content:\s*space-between/);
        expect(presentation_css).toMatch(/\.settings-page \.presentation-preview\s*\{[^}]*position:\s*sticky/);
        expect(presentation_css).toMatch(/\.settings-page \.presentation-preview\s*\{[^}]*z-index:\s*2/);
        expect(presentation_css).toMatch(/\.settings-page \.presentation-preview\s*\{[^}]*margin-inline:\s*-20px/);
        expect(presentation_css).toMatch(/\.settings-page \.presentation-preview\s*\{[^}]*border-bottom:\s*1px solid/);
        expect(presentation_css).toMatch(/\.presentation-max-lines-select\s*\.MuiNativeSelect-select\s*\{[^}]*font-family:\s*var\(--app-font-display\)/);
        expect(presentation_css).toMatch(/\.presentation-preview \.presentation-preview-screen\s*\{[^}]*aspect-ratio:\s*16\s*\/\s*9[^}]*border-radius:\s*0/);
        expect(presentation_css).toMatch(/\.presentation-background-image-preview \.presentation-background-image-clear\s*\{[^}]*position:\s*absolute/);
        expect(presentation_css).toMatch(/\.presentation-background-image-preview\s*\{[^}]*border:\s*0/);
        expect(presentation_css).not.toMatch(/presentation-background-image-update/);

        const chord_css = compile_scss('src/sass/components/_chord.scss');
        expect(chord_css).toMatch(/\.chord-color-picker \.view-options-color-row\s*\{[^}]*background-color:\s*transparent/);
        expect(chord_css).toMatch(/\.chord-color-picker \.view-options-color-row\s*\{[^}]*border:\s*0/);
        expect(chord_css).toMatch(/\.chord-color-picker \.view-options-color-row\s*\{[^}]*font-family:\s*var\(--app-font-display\)/);
        expect(chord_css).toMatch(/\.chord-color-picker \.view-options-color-row\s*\{[^}]*font-size:\s*0\.875rem/);
        expect(chord_css).toMatch(/\.chord-color-picker \.view-options-color-row\s*\{[^}]*font-weight:\s*520/);
        expect(chord_css).toMatch(/\.chord-color-custom-swatch\s*\{[^}]*background-image:\s*conic-gradient/);
    });

    it('styles the Bible version setting row and picker dialog', () => {
        const scripture_css = compile_scss('src/sass/components/_scripture.scss');
        expect(scripture_css).toMatch(/\.bible-version-picker\s*\{[^}]*justify-content:\s*space-between/);
        expect(scripture_css).toMatch(/\.bible-version-picker \.bible-version-button\.MuiButton-root\.MuiButton-sizeSmall\s*\{[^}]*border-radius:\s*12px/);
        expect(scripture_css).toMatch(
            /\.bible-version-picker \.bible-version-button\.MuiButton-root\.MuiButton-sizeSmall\s*\{[^}]*background-color:\s*var\(--mui-palette-background-grey\)/,
        );
        expect(scripture_css).toMatch(/\.bible-version-language-count\s*\{[^}]*border-radius:\s*999px/);
        expect(scripture_css).toMatch(/\.bible-version-item\.Mui-selected[^{]*\{[^}]*background-color:\s*rgba/);
    });

    it('keeps the right song details panel inside the viewport', () => {
        const css = compile_scss('src/sass/index.scss');
        const rule = css.match(/\.song-display \.song-and-details > #song-right\s*\{[^}]*\}/)?.[0] ?? '';

        expect(rule).toMatch(/top:\s*136px/);
        expect(rule).toMatch(/max-height:\s*calc\(100vh - 152px\)/);
        expect(rule).toMatch(/max-height:\s*calc\(100dvh - 152px\)/);
        expect(rule).toMatch(/overflow-y:\s*auto/);
    });

    it('shortens the right song details panel below the set navigation bar', () => {
        const css = compile_scss('src/sass/index.scss');
        const rule = css.match(/\.songinfo-page\.with-set-nav \.song-display \.song-and-details > #song-right\s*\{[^}]*\}/)?.[0] ?? '';

        expect(rule).toMatch(/top:\s*194px/);
        expect(rule).toMatch(/max-height:\s*calc\(100vh - 210px\)/);
        expect(rule).toMatch(/max-height:\s*calc\(100dvh - 210px\)/);
    });

    it('styles sidebar media buttons and audio player spacing', () => {
        const sidebar_css = compile_scss('src/sass/components/_songinfo-sidebar.scss');
        expect(sidebar_css).toMatch(/\.sidebar-media-button\.MuiButton-root\s*\{[^}]*min-height:\s*32px/);
        expect(sidebar_css).toMatch(/\.sidebar-media-button\.MuiButton-root\s*\{[^}]*border-radius:\s*999px/);
        expect(sidebar_css).toMatch(/\.sidebar-media-button\.MuiButton-root\s*\{[^}]*margin-inline:\s*0 6px/);

        expect(sidebar_css).toMatch(/\.rating-inner\s*\{[^}]*justify-content:\s*space-between[^}]*width:\s*100%/);
        expect(sidebar_css).toMatch(/\.rating-inner\s*\{[^}]*padding:\s*8px 0/);
        expect(sidebar_css).not.toMatch(/\.rating-inner\s*\{[^}]*background-color:/);
        expect(sidebar_css).toMatch(/\.rating-inner\s*\{[^}]*flex-wrap:\s*wrap/);
        expect(sidebar_css).toMatch(/\.rating-stars-wrap\s*\{[^}]*display:\s*inline-flex/);
        const star_css = compile_scss('src/sass/components/_star-rating.scss');
        expect(star_css).toMatch(/\.rating-star\s*\{[^}]*width:\s*30px[^}]*height:\s*30px/);
        expect(star_css).toMatch(/\.rating-star\.filled\s*\{[^}]*color:\s*var\(--mui-palette-secondary-main\)/);
        expect(star_css).toMatch(/\.rating-stars\.rating-stars-large \.rating-star\s*\{[^}]*width:\s*42px[^}]*height:\s*42px/);
        const audio_css = compile_scss('src/sass/components/_audio-player.scss');
        expect(audio_css).toMatch(/\.audio-player\s*\{[^}]*padding:\s*6px 10px/);
        expect(audio_css).toMatch(/\.audio-player \+ \.audio-player\s*\{[^}]*margin-top:\s*6px/);
    });

    it('styles the about guide as a large scrollable dialog with readable feature cards', () => {
        const css = compile_scss('src/sass/index.scss');
        expect(css).toMatch(/\.about-dialog \.MuiDialog-paper\s*\{[^}]*width:\s*min\(920px, 100vw - 48px\)/);
        expect(css).toMatch(/\.about-dialog \.MuiDialog-paper\s*\{[^}]*height:\s*auto/);
        expect(css).toMatch(/\.about-dialog \.MuiDialogContent-root\s*\{[^}]*overflow-y:\s*auto/);
        expect(css).toMatch(/\.about-page \.about-feature-list\s*\{[^}]*grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/);
        expect(css).toMatch(/\.about-page \.about-feature-access\s*\{[^}]*overflow-wrap:\s*anywhere/);
    });

    it('moves the About trigger into the desktop header and keeps a mobile settings fallback', () => {
        const css = compile_scss('src/sass/index.scss');
        expect(css).toMatch(/@media \(min-width: 900px\)\s*\{\s*\.settings-page \.settings-about-button\s*\{[^}]*display:\s*none/);
    });

    it('styles the about guide help links, inline controls and format examples', () => {
        const css = compile_scss('src/sass/index.scss');
        expect(css).toMatch(/\.about-feature-access-wrap\s*\{[^}]*margin-top:\s*auto/);
        expect(css).toMatch(/\.about-feature-access-wrap \.about-feature-access\s*\{[^}]*cursor:\s*pointer/);
        expect(css).toMatch(/\.about-inline-link\s*\{[^}]*text-decoration:\s*underline/);
        expect(css).not.toMatch(/\.about-inline-setting\b/);
        expect(css).not.toMatch(/\.about-inline-slider\b/);
        expect(css).toMatch(/\.about-tabs\s*\{[^}]*position:\s*sticky/);
        expect(css).not.toMatch(/\.about-section-new\b/);
        expect(css).not.toMatch(/\.about-footer-note\b/);
        expect(css).toMatch(/\.about-format-example\s*\{[^}]*white-space:\s*pre/);
        expect(css).toMatch(/\.about-dialog\[dir=rtl\] \.about-feature-access-arrow\s*\{[^}]*scaleX\(-1\)/);
        expect(css).toMatch(/\.about-chord-sheet-example \.chord-sheet-diagram\s*\{[^}]*color:\s*var\(--mui-palette-text-secondary\)/);
        expect(css).toMatch(/\.about-feature-access-wrap \.about-feature-access\s*\{[^}]*text-align:\s*start/);
        expect(css).toMatch(/\.about-song-icons\s*\{[^}]*display:\s*flex/);
        expect(css).toMatch(/\.about-chord-box-example\s*\{[^}]*border:\s*1px solid/);
        expect(css).toMatch(/\.setting-switch-label\s*\{[^}]*justify-content:\s*space-between/);
    });

    it('styles the print songbook settings with the settings cards and controls', () => {
        const css = compile_scss('src/sass/index.scss');
        expect(css).toMatch(/\.print-songbook-page\s*\{[^}]*max-width:\s*100vw/);
        expect(css).toMatch(/\.print-songbook-stepper\s*\{[^}]*border-radius:\s*14px/);
        expect(css).toMatch(/\.print-songbook-stepper \.MuiIconButton-root\s*\{[^}]*background-color:\s*var\(--mui-palette-background-paper\)/);
        expect(css).toMatch(/\.score-play\s*\{[^}]*display:\s*flex/);
        expect(css).toMatch(/\.score-play\s*\{[^}]*gap:/);
        expect(css).not.toMatch(/\.score-play\s*\{[^}]*width:\s*100%/);
        expect(css).toMatch(/\.score-divider\s*\{[^}]*width:\s*1px/);
        expect(css).toMatch(/\.score-divider\s*\{[^}]*background-color:\s*var\(--mui-palette-text-secondary\)/);
        expect(css).toMatch(/\.score-tempo\s*\{[^}]*display:\s*inline-flex/);
    });

    it('styles info tip buttons, help target flashes and swipe-to-delete rows', () => {
        const css = compile_scss('src/sass/index.scss');
        expect(css).toMatch(/\.info-tip-button\.MuiIconButton-root\s*\{[^}]*width:\s*26px/);
        expect(css).toMatch(/\.help-target-flash\s*\{[^}]*animation:\s*help-target-flash/);
        expect(css).toMatch(/@keyframes help-target-flash\s*\{[^}]*outline:/);
        expect(css).toMatch(/\.set-list-item\s*\{[^}]*touch-action:\s*pan-y/);
        expect(css).toMatch(/\.sortable-set-list \.sortable-set-row-content\s*\{[^}]*touch-action:\s*pan-y/);
    });

    it('restricts the details panel and album art when lyrics are hidden', () => {
        const css = compile_scss('src/sass/index.scss');
        expect(css).toMatch(/\.songinfo-page > \.songinfo-side-panel\s*\{[^}]*max-width:\s*640px/);
        expect(css).toMatch(/\.songinfo-page > \.songinfo-side-panel \.sidebar-top-image\s*\{[^}]*width:\s*min\(100%, 320px\)/);
    });

    it('styles the tuner with the same cards and controls as the other pages', () => {
        const css = compile_scss('src/sass/index.scss');
        const card = css.match(/\.tuner-page \.tuner-card\s*\{[^}]*\}/)?.[0] ?? '';

        expect(card).toMatch(/border:\s*1px solid var\(--mui-palette-border-main\)/);
        expect(card).toMatch(/border-radius:\s*20px/);
        expect(card).toMatch(/background-color:\s*var\(--mui-palette-background-paper\)/);
        expect(card).not.toMatch(/radial-gradient|::before/);
        expect(css).toMatch(/\.tuner-page \.tuner-instruments \.MuiToggleButtonGroup-grouped\s*\{[^}]*border-radius:\s*12px/);
        expect(css).toMatch(/\.tuner-page \.tuner-toggle\s*\{[^}]*border-radius:\s*12px/);
        expect(css).toMatch(/\.tuner-page \.tuner-stage\s*\{[^}]*border:\s*1px solid var\(--mui-palette-divider\)/);
    });

    it('styles the song editor as a clear bordered input area', () => {
        const css = compile_scss('src/sass/index.scss');

        expect(css).toMatch(/\.edit-content\s*\{[^}]*border:\s*1px solid/);
        expect(css).toMatch(/\.edit-content:focus-within\s*\{[^}]*border-color:/);
        expect(css).toMatch(/\.edit-content \.content-editable\s*\{[^}]*min-height:/);
        expect(css).toMatch(/\.MuiDialogTitle-root \+ \.MuiDialogContent-root\.edit-dialog-content\s*\{[^}]*padding-top:\s*24px/);
        expect(css).toMatch(/\.MuiDialog-paper:has\(\.edit-dialog-content\)\s*\{[^}]*overflow:\s*hidden/);
    });

    it('highlights the return to old version link in the top right', () => {
        const css = compile_scss('src/sass/index.scss');
        expect(css).toMatch(/\.return-to-old-version-link\s*\{[^}]*background-color:\s*var\(--mui-palette-primary-main\)/);
        expect(css).toMatch(/\.return-to-old-version-link\s*\{[^}]*color:\s*var\(--mui-palette-primary-contrastText\)/);
        expect(css).toMatch(/\.pages-container \.desktop-header \.desktop-nav \.return-to-old-version-link\s*\{[^}]*margin-inline-start:\s*6px/);
        expect(css).toMatch(/\.list-page \.list-header-return\s*\{[^}]*justify-content:\s*flex-end/);
        expect(css).toMatch(/@media \(min-width:\s*900px\)[\s\S]*\.pages-container:not\(\.player-mode\) \.topbar \.return-to-old-version-link/);
    });

    it('keeps song title bar actions on the title row instead of wrapping below long titles', () => {
        const css = compile_scss('src/sass/components/_top-bar.scss');
        expect(css).toMatch(/\.topbar-toolbar\s*\{[^}]*flex-wrap:\s*nowrap/);
        expect(css).toMatch(/\.topbar-actions \.image-button\.icon-color-primary \.icon\s*\{[^}]*color:\s*var\(--mui-palette-primary-main\)/);
        expect(css).toMatch(/\.topbar-before\s*\{[^}]*min-width:\s*0[^}]*overflow:\s*hidden/);
        expect(css).toMatch(/\.topbar-title\s*\{[^}]*text-overflow:\s*ellipsis/);
        expect(css).toMatch(/\.topbar-action-item\.is-collapsed\s*\{[^}]*position:\s*absolute/);
        expect(css).toMatch(/\.topbar-action-item\s*\{[^}]*width:\s*max-content/);
    });

    it('keeps mobile dialogs clickable above the bottom navigation and enlarges bottom icons', () => {
        const css = compile_scss('src/sass/index.scss');
        const nav_rule = css.match(/\.pages-container \.mobile-bottom-nav\s*\{[^}]*\}/)?.[0] ?? css.match(/\.mobile-bottom-nav\s*\{[^}]*\}/)?.[0] ?? '';
        expect(nav_rule).toMatch(/z-index:\s*var\(--mui-zIndex-appBar\)/);
        expect(nav_rule).not.toMatch(/zIndex-modal/);
        expect(css).toMatch(/\.bottom-button \.bottom-icon\s*\{[^}]*font-size:\s*calc\(26px \* var\(--icon-scale, 1\)\)/);
    });

    it('disables browser overscroll and adds a mobile dialog safe area', () => {
        const css = compile_scss('src/sass/index.scss');
        expect(css).toMatch(/html,\s*body,\s*#app\s*\{[^}]*overscroll-behavior:\s*none/);
        expect(css).toMatch(/@media \(max-width: 599\.95px\)\s*\{[\s\S]*\.MuiDialogActions-root\s*\{[^}]*safe-area-inset-bottom/);
    });

    it('puts the set drag handle on the left without highlighting it', () => {
        const css = compile_scss('src/sass/index.scss');
        expect(css).toMatch(/\.sortable-set-list \.sortable-set-row\s*\{[^}]*display:\s*flex/);
        expect(css).toMatch(/\.sortable-set-list \.set-drag-handle\s*\{[^}]*background-color:\s*transparent !important/);
        expect(css).toMatch(/\.sortable-set-list \.set-drag-handle:hover[\s\S]*?background-color:\s*transparent !important/);
    });

    it('styles Player-only translations that are not available without link styling', () => {
        const css = compile_scss('src/sass/index.scss');
        expect(css).toMatch(
            /\.player-songinfo-translations \.player-translation-unavailable\s*\{[^}]*background-color:\s*var\(--mui-palette-background-default\)/,
        );
        expect(css).toMatch(
            /\.player-songinfo-translations \.player-translation-unavailable \.MuiListItemText-primary\s*\{[^}]*color:\s*var\(--mui-palette-text-secondary\)/,
        );
    });

    it('pads Player row play buttons away from the edge and highlights them with a circle', () => {
        const css = compile_scss('src/sass/index.scss');
        const actions = css.match(/\.song-list-item \.song-list-secondary\.player-song-actions\s*\{[^}]*\}/)?.[0] ?? '';
        const play = css.match(/\.song-list-item \.song-list-secondary\.player-song-actions \.player-play-btn\s*\{[^}]*\}/)?.[0] ?? '';

        expect(actions).toMatch(/padding-inline-end:\s*12px/);
        expect(play).toMatch(/width:\s*36px/);
        expect(play).toMatch(/height:\s*36px/);
        expect(play).toMatch(/border-radius:\s*50%/);
        expect(play).toMatch(/background-color:\s*var\(--mui-palette-primary-main\)/);
    });

    it('gives tag chips and theme options clearer vertical spacing', () => {
        const css = compile_scss('src/sass/index.scss');

        expect(css).toMatch(/\.songinfo-side-panel \.tags-section\s*\{[^}]*gap:\s*8px 6px/);
        expect(css).toMatch(/\.settings-page \.settings-control\.MuiToggleButtonGroup-root\s*\{[^}]*gap:\s*8px/);
        expect(css).toMatch(/\.settings-page \.settings-theme-group\s*\{[^}]*gap:\s*10px 8px/);
        expect(css).toMatch(/\.settings-page \.settings-theme-group \.MuiToggleButton-root\s*\{[^}]*min-height:\s*48px/);
    });

    it('keeps the set navigation bar floating below the song top bar', () => {
        const css = compile_scss('src/sass/index.scss');
        const rule = css.match(/\.songinfo-page > \.set-prev-next\s*\{[^}]*\}/)?.[0] ?? '';

        expect(rule).toMatch(/position:\s*sticky/);
        expect(rule).toMatch(/top:\s*68px/);
        expect(rule).toMatch(/z-index:\s*calc\(var\(--mui-zIndex-appBar\) - 1\)/);
        expect(css).toMatch(/@media \(max-width: 599\.95px\)\s*\{\s*\.songinfo-page > \.set-prev-next\s*\{[^}]*top:\s*64px/);
        expect(css).toMatch(
            /@media \(min-width: 900px\)\s*\{\s*\.songinfo-page > \.set-prev-next\s*\{[^}]*top:\s*calc\(var\(--app-header-height, 60px\) \+ 68px\)/,
        );
    });

    it('styles the Legacy theme like the old jQuery Mobile interface', () => {
        const css = compile_scss('src/sass/index.scss');
        expect(css).toMatch(/\[data-theme=legacy\]\s*\{[^}]*--app-font-display:\s*Arial/);
        expect(css).toMatch(/\[data-theme=legacy\]\s*\{[^}]*--app-radius-lg:\s*5px/);
        expect(css).toMatch(/\[data-theme=legacy\] \.desktop-header,\s*\[data-theme=legacy\] \.topbar \.app-topbar,[\s\S]*?background-color:\s*#1d1d1d/);
        expect(css).toMatch(/\[data-theme=legacy\] \.song-list-item \.MuiListItemButton-root\.Mui-selected[\s\S]*?background-color:\s*#3388cc !important/);
        expect(css).toMatch(/\[data-theme=legacy\] \.audio-player\s*\{[^}]*background-color:\s*#000/);
        expect(css).toMatch(/\[data-theme=legacy\] \.pages-container \.desktop-header \.desktop-logo[\s\S]*?color:\s*#fff/);
        expect(css).toMatch(/\[data-theme=legacy\] \.list-page \.list-main\s*\{[^}]*max-width:\s*none[^}]*padding:\s*0/);
        expect(css).toMatch(/\[data-theme=legacy\] \.list-page \.list-results > \.MuiList-root\s*\{[^}]*gap:\s*0/);
        expect(css).toMatch(/\[data-theme=legacy\] \.list-page \.list-results \.song-list-item,[\s\S]*?border-radius:\s*0/);
        expect(css).toMatch(/\[data-theme=legacy\] \.set-list-page,[\s\S]*?max-width:\s*none;[\s\S]*?padding:\s*0/);
        expect(css).toMatch(/\[data-theme=legacy\] \.set-list-page \.set-list-item\s*\{[^}]*margin-bottom:\s*0[^}]*border-radius:\s*0/);
        expect(css).toMatch(/\[data-theme=legacy\] \.songinfo-sidebar \.songinfo-sidebar-scroll\s*\{[^}]*padding:\s*0 0 18px/);
    });
});
