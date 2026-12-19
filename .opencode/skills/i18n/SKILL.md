---
name: i18n
description: >
  Add, update or translate UI strings and app languages in the Worship Leader
  React app using Lingui 6. Use when writing a new user-facing string, adding a
  translation/locale, fixing a missing translation, updating dynamic strings
  such as settings/notifications, or running the translation workflow.
  Triggers: "translate", "translation", "i18n", "locale", "add language",
  "new language", "untranslated", "langpack".
---

# Internationalisation (Lingui 6)

The app uses Lingui 6 with the `t` macro from `@lingui/core/macro`. Catalogs
live in `src/locales/<locale>/messages.po` and are committed. There is no
runtime langpack fetch anymore: all registered locale catalogs are bundled so
offline builds, phonegap and `songbook-viewer.html` work without a network.

Key files:

- `src/i18n/locales.ts` — source of truth for supported UI locales. Each entry has its own non-translated endonym for the language dropdown and its text direction.
- `src/i18n/runtime.ts` — shared Lingui instance and `activate_locale`.
- `src/i18n/index.ts` — `useAppLang`, `lang_setup`, `lang_name`, sorting helpers, and helper re-exports.
- `src/i18n/messages.ts` — only `song_info_label` and `solfege_label`, which map values from song data. Other runtime-selected text lives beside its owning component (settings, notifications, spinner, sidebar/scroll titles). Do not add language names here.
- `src/i18n/catalogs.ts` — eager `import.meta.glob('../locales/*/messages.po', { eager: true, import: 'messages' })`.
- `lingui.config.ts` — catalog paths, `@lingui/format-po` formatter, macro runtime module.
- `tools/i18n/` — `check-i18n.mjs` (gate), `i18n-batch.mjs`, `i18n-apply.mjs`, `i18n-audit.mjs`.

## Writing strings

- Import `t` from `@lingui/core/macro` and write English inline:
  `t\`Settings\``, `t\`Hello ${name}\``.
- Never call `t('key')`, never use `useTranslation()`, never use
  `get_translation()`. The gate rejects these and they are not extractable.
- Never call `t` at module scope (it freezes the locale). Call it inside a
  component render or function.
- Do not use `<Trans>` JSX macros; use the tag macro everywhere.
- For data-driven values, use a small local helper or inline conditional with
  `t` macros at the owning component (e.g. `song_info_label`, `solfege_label`).
  Do not add generic key-to-English dictionaries.
- Language names are not translated in Lingui catalogs. Song/database language
  names come from the server-loaded `${DB_PATH}.index.json` via
  `song_language_translations()`. UI language endonyms are declared locally in
  `src/i18n/locales.ts`.
- Preserve ICU placeholders (`{count}`, `{first}`, ...) and rich HTML exactly.
  Use named variables in template literals instead of positional `{0}`.
- Do not translate brand names, URLs, email addresses, IDs or language codes
  in UI catalogs.

## Workflow for changing/new English text

1. Write the string inline with the `t` macro (or add a local helper next to
   the component that owns it). Do not add language names to Lingui catalogs.
2. Extract catalogs (never run this while another process/agent is editing a
   catalog):
   ```bash
   export PATH=/home/mark/.nvm/versions/node/v26.13.1/bin:$PATH
   yarn i18n:extract
   ```
   `lingui extract --clean` creates new msgids and preserves existing ones.
3. Translate every new/changed msgid in every registered locale. Never give two
   agents the same PO file. Use the batch/apply tools:
   ```bash
   node tools/i18n/i18n-batch.mjs <locale> > /tmp/opencode/i18n/in/<locale>.json
   # translate JSON to [{"index": N, "translation": "..."}]
   node tools/i18n/i18n-apply.mjs <locale> /tmp/opencode/i18n/out/<locale>.json
   ```
   `i18n-apply` rejects missing/renamed placeholders and writes nothing if any
   entry is invalid. For many locales spawn one low-cost subagent per locale
   with a single input/output JSON file; include the language, script and rules
   from this document in the prompt.
4. Verify the gate:
   ```bash
   yarn i18n:check       # fails on any untranslated message, placeholder mismatch or legacy API
   yarn lint
   taskset -c 0-5 yarn test:unit
   taskset -c 0-5 yarn build
   ```

## Adding a language

1. Add an entry to `UI_LOCALES` in `src/i18n/locales.ts` with the locale code,
   its own non-translated endonym for the dropdown, and `ltr`/`rtl` direction.
2. Create `src/locales/<code>/messages.po` (with a minimal PO header if needed).
3. If the language should be selected from browser settings without a code map
   override, check `src/langdetect.es5.ts`.
4. Add the localized app name to `langpack/worship-leader.json` for the splash
   screen if available (splash runs before React and is not Lingui-translated).
5. Extract the catalog:
   ```bash
   yarn i18n:extract
   ```
   This fills `src/locales/<code>/messages.po` with every source msgid.
6. Translate the entire catalog (subagent or batch/apply). Do not use legacy
   `langpack/<code>.json` at runtime.
7. Run `yarn i18n:check`, `yarn lint`, tests and a build.

## Dynamic message conventions

- Language names are never stored in Lingui catalogs or `messages.ts`. Database
  language names come from the server-loaded `song_language_translations()`;
  UI language endonyms are declared locally in `src/i18n/locales.ts`.
- `src/i18n/messages.ts` keeps only `song_info_label` and `solfege_label`.
  Settings labels and notifications are translated inline at their callsites;
  spinner and sidebar/scroll titles are translated beside their owning
  components.
- Keep tags/tag groups/descriptions coming from `metaDb` data-driven; do not
  reintroduce the old langpack dictionary.

## Build gate

`yarn lint` runs `yarn i18n:create` (extract + check) before the other lint
tasks. Every `build:*` script also runs `yarn i18n:check` first. A build fails
if any declared locale is missing a translation, has a broken placeholder, or
has a catalog that is not declared in `src/i18n/locales.ts`.
