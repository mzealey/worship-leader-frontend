---
name: i18n-audit
description: >
  Run the full translation audit for the Worship Leader React app: verify every
  registered locale has a complete, valid Lingui catalog with no legacy
  langpack APIs, review existing translations for quality/correctness, fill
  gaps and prove the build is fully translated. Triggers: "audit
  translations", "all translations", "check translations", "fully translated
  build", "i18n audit", "translation quality".
---

# Full translation audit

Use this when you need to guarantee that **every build is fully translated**
and that existing translations are sensible, not just present.

## 0. Prerequisites

Use Node 26 (`export PATH=/home/mark/.nvm/versions/node/v26.13.1/bin:$PATH`)
and keep heavy commands on 6 cores (`taskset -c 0-5`). Read
`.opencode/skills/i18n/SKILL.md` for conventions and trust the repo files over
memory.

## 1. Refresh and inspect

```bash
yarn i18n:extract
node tools/i18n/check-i18n.mjs
```

- `check-i18n.mjs` must not report missing files, untranslated messages,
  placeholder mismatches, or any legacy `t('key')`, `get_translation()` or
  `useTranslation()` usage in `src`.
- It checks every locale in `src/i18n/locales.ts` against the English source
  catalog. Any failure blocks the audit.
- If extraction creates new empty entries, that is the first translation task.

## 2. Audit each locale

For every locale listed by `src/i18n/locales.ts` (except `en`):

1. Run the heuristic checker:
   ```bash
   node tools/i18n/i18n-audit.mjs <locale> --limit 100
   ```
   Look for identical-to-English entries, leftover English words, mixed
   scripts, wrong direction/script variants (e.g. `ar-EN` must be Arabic in
   Latin script; `kk-CN` Arabic script; `kk` Cyrillic; `tr-RU` Cyrillic), and
   broken meanings.
2. Compare suspicious entries against the English source and the locale's
   surrounding translations (`src/locales/<locale>/messages.po`). Keep an
   accurate terminology per language (e.g. “song”, “set”, “chords”, “sheet
   music”, “share”, “settings”).
3. Check placeholders and HTML:
   - `{count}`, `{first}`, `{last}`, `{total}` must stay exact.
   - `edit_welcome_text` must preserve the
     `<a href='mailto:contact@worshipleaderapp.com'>contact@worshipleaderapp.com</a>`
     anchor exactly while translating the sentence.
4. Fix issues using one translator agent per locale (never two agents on the
   same PO file). Give each agent only one locale and either its PO file or a
   batch JSON from `i18n-batch.mjs`. Prefer returning JSON translations and
   applying with `i18n-apply.mjs` so placeholder checks stay automatic:
   ```bash
   node tools/i18n/i18n-batch.mjs <locale> --all > /tmp/opencode/i18n/in/<locale>.json
   # agent writes /tmp/opencode/i18n/out/<locale>.json as [{index, translation}, ...]
   node tools/i18n/i18n-apply.mjs <locale> /tmp/opencode/i18n/out/<locale>.json
   ```
   For a review pass, ask an agent to report `msgid` / current / suggested
   translations for real errors only; apply only clear fixes.
5. Re-run `i18n-audit` and `check-i18n` for the locale.

## 3. Final gate and verification

Run all of these; all must pass before reporting success:

```bash
yarn i18n:check
yarn lint
taskset -c 0-5 yarn test:unit
taskset -c 0-5 yarn test:coverage
taskset -c 0-5 yarn build
```

Also confirm:

- `src/langpack.ts` / legacy runtime are not imported by app code (only
  `langpack/worship-leader.json` for the pre-React splash and
  `langpack/index.json` for server-generated UI language endonyms are allowed).
- No song/database language names are stored or translated in Lingui catalogs;
  they come from the server-loaded song language index.
- Every locale in `LOCALES` has a catalog and zero empty translations.
- The build includes catalogs offline: switching language in the UI changes
  UI text without a network fetch; `songbook-viewer.html` uses the catalog for
  the chosen songbook language.
- CI gate: `lint` runs `yarn i18n:create`, every `build:*` runs
  `yarn i18n:check` first. Do not weaken these checks.

Summarize per-locale message count, fixes made, and any remaining language
quality concerns (do not hide unresolved issues).
