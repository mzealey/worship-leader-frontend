---
name: i18n
description: >
  Add, update or translate UI strings and app languages in the Worship Leader
  React app using Lingui 6. Use when writing a new user-facing string, adding a
  translation/locale, fixing a missing translation, updating dynamic strings
  such as settings/notifications/language names, or running the translation
  workflow. Triggers: "translate", "translation", "i18n", "locale", "add
  language", "new language", "untranslated", "langpack".
---

# Internationalisation (Lingui 6)

The app uses Lingui 6 with the `t` macro from `@lingui/core/macro`. Catalogs
live in `src/locales/<locale>/messages.po` and are committed. There is no
runtime langpack fetch anymore: all registered locale catalogs are bundled so
offline builds, phonegap and `songbook-viewer.html` work without a network.

Key files:

- `src/i18n/locales.ts` — `LOCALES` registry, endonyms (`LOCALE_NAMES`), RTL list.
- `src/i18n/runtime.ts` — shared Lingui instance and `activate_locale`.
- `src/i18n/index.ts` — `useAppLang`, `lang_setup`, `lang_name`, sorting helpers, and helper re-exports.
- `src/i18n/messages.ts` — runtime-selected messages (language names, settings, notifications, sidebar titles, solfege, song info labels). Add new dynamic cases here with inline `t` macros.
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
- For dynamic values use a switch/helper in `src/i18n/messages.ts` with inline
  `t` macros per case (e.g. `notification_message`, `setting_label`,
  `song_info_label`, `section_title`, `button_title`, `chord_selector_title`,
  `solfege_label`, and the generated `language_name` switch).
- Preserve ICU placeholders (`{count}`, `{first}`, ...) and rich HTML exactly.
  Use named variables in template literals instead of positional `{0}`.
- Do not translate brand names, URLs, email addresses, IDs or language codes
  unless the existing catalog consistently does so.

## Workflow for changing/new English text

1. Write the string inline with the `t` macro (or add a dynamic case in
   `src/i18n/messages.ts`).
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

1. Add the locale code to `LOCALES`, its endonym to `LOCALE_NAMES`, and add it
   to `RTL_LOCALES` if right-to-left in `src/i18n/locales.ts`.
2. If the language should be selected from browser settings without a code map
   override, check `src/langdetect.es5.ts`.
3. Add the localized app name to `langpack/worship-leader.json` for the splash
   screen if available (splash runs before React and is not Lingui-translated).
4. Create the catalog:
   ```bash
   yarn i18n:extract
   ```
   This creates `src/locales/<code>/messages.po` with every source msgid empty.
5. Translate the entire catalog (subagent or batch/apply). Do not use legacy
   `langpack/<code>.json` at runtime; it may only be used as reference or
   copied once during migration.
6. Run `yarn i18n:check`, `yarn lint`, tests and a build.

## Dynamic message conventions

- `language_name(code)` must cover every code in the old language-name map.
  Language names are runtime-selected so they are explicit `t` template cases
  in `src/i18n/messages.ts`.
- Sidebar titles (`section_title`), settings (`setting_label`), notifications
  (`notification_message`), spinners (`spinner_message`), song info
  (`song_info_label`), buttons (`button_title`) and chord labels
  (`chord_selector_title`) all live in `src/i18n/messages.ts`.
- Keep tags/tag groups/descriptions coming from `metaDb` data-driven; do not
  reintroduce the old langpack dictionary.

## Build gate

`yarn lint` runs `yarn i18n:create` (extract + check) before the other lint
tasks. Every `build:*` script also runs `yarn i18n:check` first. A build fails
if any registered locale is missing a translation or has a broken placeholder.
