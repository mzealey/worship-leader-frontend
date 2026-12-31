This is a React/Material UI project in modern TypeScript.

After you have made changes, run `yarn lint` to check for linting/typing errors, and `yarn test:coverage` to run the unit tests.

Most source code lives under src/. Files are named .tsx if they are to do with View, otherwise .ts if they are more
to do with Controllers or Models.

Unit tests live under spec/ and can be run with `yarn test:coverage`. When writing tests, try to use minimal mocking
(rather depend on the library code), although spying on functions to ensure they were called correctly is perfectly
fine. In particular don't mock persistentStorage but rather just run .clear() between tests. Don't test basic constants
or functionality but rather focus on running the code in a realistic way and especially checking edge cases. If you
find something that seems to be incorrect, note it as such but don't attempt to fix it. If tests you write fail, don't
just try removing them but think hard and to understand why they fail and try to fix them correctly.

Whenever you identify and fix a problem (a bug, crash, edge case, regression or any incorrect behaviour), you MUST add
an appropriate regression test for it. The test should reproduce the problem and fail before the fix, then pass with the
fix in place. Add it alongside the existing unit tests under spec/ (or the Playwright tests under tests/ for
browser-only behaviour such as workers) unless there is a clear reason it cannot be tested there, and keep the test
focused on the failure scenario. Do not consider a bug fixed until it has a regression test covering it.

Playwright browser tests live under tests/ and can be run with `yarn test:browser`. Don't tend to run Playwright tests -
unit tests are much better and quicker. Only run Playwright when you have changed something related to the SQLite
database or other browser-only functionality specifically covered by those tests.

Once you have completed any changes, run `yarn build:test:chrome` as well to try a full build which may catch
additional errors or issues.

You can test the app using the browse or playwright mcps if available - ask the user if not. Initially you will likely
need to set up the database by choosing a language and choosing some song languages to download - try English and
Turkish.

Add any significant functionality improvements etc at the top of the CHANGELOG file as part of your work

## New UI text and translations

Write all new user-facing strings in English first (`t\`...\``) and keep new strings untranslated while the feature is
being developed and reviewed. Do not fill in translations for new or changed strings until the user has reviewed the
English UI and explicitly confirmed that translations should be done. During that English-only phase, individual
checks such as `yarn lint:typescript`, `yarn lint:eslint:fix`, `yarn test:unit`, and `vite build` are fine, while
`yarn i18n:check`, `yarn lint`, and `yarn build:*` may fail because of the untranslated catalogs. Once the user
confirms the English wording, run `yarn i18n:extract` and translate every new or changed msgid into all registered
locales (see the i18n skill) before considering the feature complete.

## UX/CSS change checklist

Screen styling is only one part of this app. When changing UI, layout, themes or CSS, check the alternate modes and
layouts that share the same components, rather than only the page you started on:

- **App modes:** check both Worship Leader and Player modes (search/list, song page, sets/playlists, player bar and
  settings).
- **Song page modes:** check Lyrics and Chords, Sheet Music, side-by-side translations (both song columns should have
  equal width and the secondary song must not duplicate the main song's chords/fingering sheet), the mobile section
  scroller, and the View options drawer. The View options backdrop must not blur the song text it is previewing.
- **Presentation:** check the inline presentation preview in settings, single-screen presentation (`F11`), the
  standalone `presentor.html` display and dual-screen/cast mode (including the presenter controls). Verify black
  background with white lyrics, presentation chord colours/size, top/middle positioning, separate verse navigation and
  live updates while changing presentation options.
- **Print:** check both `@media print` on a song page and the songbook print page/iframe. App chrome must be hidden,
  text and chords must print black on white (regardless of the active theme), and screen-only card borders, shadows,
  rounded corners, padding and trailing UI must not leak into print. Check the print title, source note, capo/key info,
  notes/metadata, translations and RTL/vertical songs.
- **Themes:** check Daylight, Hymnal, Midnight and Vesper, plus system/device mode. Pay attention to contrast, borders,
  shadows, overlays and print rendering in each theme.
- **Responsive layouts:** check phone-width and wide desktop layouts, toolbar overflow/menu buttons, bottom navigation
  labels, sticky panels and scroll containers.
- **RTL and languages:** check an RTL UI language such as Arabic (`ar`/`ar-EN`) or Uyghur (`ug-CN`), plus RTL song
  content, vertical Mongolian (`mn-TR`), long labels and non-Latin scripts. Check mirrored borders, icons, arrows, spacing,
  text alignment, form controls, tabs, dialogs and menus.
- **Overlays and controls:** check dialogs, drawers and popovers, especially controls that preview live changes; prefer
  inline/collapsible controls where a popover would obscure or clip the content being edited. Check keyboard/focus
  states, disabled states and reduced-motion handling.
- **Song details/notes:** check the song info sidebar, translations, source/scripture/music/words notes, tags, albums
  and recordings on screen and in print.

Add style regression tests under `spec/` for CSS rules fixing these modes/bugs, and use the browser/print preview when
possible to verify them visually.

## RTL support for new features

Every new page, dialog, tab, card, control and feature must work in RTL as well as LTR. Do not hardcode `dir="ltr"` on a
dialog, page or shared component; derive direction from `locale_dir(appLang)` or let it inherit from the document, and
reserve `dir="ltr"` for inherently LTR content such as chord charts, ABC notation and code examples. Use logical CSS
properties (`margin-inline`, `padding-inline`, `inset-inline`), make arrows and directional icons mirror correctly for
RTL, and test new UI in both an LTR and an RTL UI locale before considering it complete.

## About page copy style

Keep the About Worship Leader guide short and practical: one or two sentences per feature saying what it does, then a brief "How to get there" path. Keep cards concise and avoid turning feature updates into long documentation. Amend existing cards for minor changes rather than adding new ones; only add a new "New in this version" card for a major feature, and make sure that feature is also documented in the sections below so the temporary new-feature card can be removed later. Put exact UI labels in double quotes (for example "This monitor") and reuse the app's existing translated labels where possible in access paths. Keep setting help text inline with each individual setting control rather than in a central map, and keep its wording in sync with the matching About card description.

## TypeScript Conversion Rules

### General Principles

- Do NOT use inline/dynamic imports like `import('...').Type` - always use proper imports at the top of the file. This
  may occasionally be required in the test suite but certainly not in the main code unless clearly documented.
- Do NOT use ugly workarounds like `{...{} as any}` or spreading empty objects with type assertions
- When refactoring files retain all existing comments unless they are no longer relevant to the new code
