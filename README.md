This is the source code of the frontend app for [Worship Leader](https://worshipleaderapp.com).

It uses Typescript, modern React and Material UI.

From this code-base we produce builds supporting:
- Web (including very old web browsers)
- PWA
- Chrome extension
- Edge extension
- Phonegap supporting all current versions of iOS and Android
- A set of libraries for the editor frontend (legacy AngularJS project) to use

As many phones and browsers are old we want to target the broadest range of support possible.

# Features

- Offline-First Architecture: Features a robust, abstraction-based database layer (src/db.ts) that seamlessly switches
  between OnlineDB, OfflineWebSQLDB (Cordova), and OfflineWASMDB (Browser SQLite via WebAssembly), ensuring
  functionality without internet access.
- Dual-Screen Presentation API: Implements the W3C Presentation API (src/dual-present.ts) to "cast" lyrics and chords
  to a secondary screen (projector/TV) natively, with fallbacks for standard popup windows and a custom Cordova
  implementation.
- Real-Time Device Synchronization: Uses a custom EventSocket (src/event-socket.ts) with a WebSocket primary channel
  and HTTP polling fallback to synchronize state (scroll position, active song) between a leader's device and band
  members/projectors, including time-skew correction.
- Dynamic Sheet Music Rendering: Integrates abc2svg in a Web Worker (src/abc2svg.worker.ts) to compile ABC musical
  notation into SVG sheet music on-the-fly without blocking the main UI thread.
- Client-Side Transposition: Features a music-theory-aware transposition engine (src/transpose.ts) that correctly
  handles key changes, sharps/flats relative to the key (Circle of Fifths logic), and Capo calculations.
- Interactive Chord Diagrams: Dynamically renders guitar/ukulele chord charts onto HTML Canvas (src/chord.ts), enabling
  visual resizing and custom fingerings rather than using static images.
- Browser Audio Synthesis: Capable of playing back sheet music directly in the browser using SoundFonts
  (src/abc2svg.ts), allowing users to hear the melody or parts of a song.
- Polyglot Song Support: sophisticated localization (src/song-languages.ts) that manages song lyrics in multiple
  languages, handling user preferences for which language version to display or print. This includes correct rendering
  RTL and Vertical scripts.
- Regional Music Notation: The transposition logic (src/transpose.ts) specifically handles regional differences, such
  as the German/European usage of "H" instead of "B". Also includes solfege support (src/solfege-util.ts) to support
  Do-Re-Mi notation systems.
- Responsive "Print Mode": Includes logic (resize_for_print in src/render-songxml.ts) to dynamically re-render sheet
  music and lyrics optimized for A4 paper dimensions when printing is detected.

# Development

1. After checkout you need to set up the submodules:

    git submodule update --init

2. You then need to install the dependencies:

    yarn

The following basic commands are available (see package.json for more):

    yarn dev            # Start a development web server and tells you how to connect to it
    yarn lint           # Reformat and lint all code for errors
    yarn test:unit      # Run the unit tests
    yarn test:browser   # Run the browser tests in playwright
    yarn test:lighthouse # Build www and run the local Lighthouse performance gate
    yarn test           # Run all tests
    yarn test:unit:watch # Run the unit tests in watch mode
    yarn build:test     # Do a test build of everything into build/

## Lighthouse performance gate

`yarn test:lighthouse` builds the www bundle, serves it locally with gzip compression (matching production), runs Lighthouse 12.8.2 in mobile mode, writes the JSON report to `build/lighthouse-report.json`, and fails if the performance requirements are missed.

| Requirement | Local `yarn test:lighthouse` | CI (`--ci`) |
| --- | ---: | ---: |
| Performance score | >= 75 | >= 65 |
| First Contentful Paint | <= 3000 ms | <= 3500 ms |
| Largest Contentful Paint | <= 4500 ms | <= 5000 ms |
| Total Blocking Time | <= 500 ms | <= 800 ms |
| Cumulative Layout Shift | <= 0.1 | <= 0.1 |

CI uses the slightly more lenient profile because shared GitHub runners are slower and more variable. Set `LIGHTHOUSE_PROFILE=ci` to run the CI thresholds locally. Individual thresholds can be overridden with `LIGHTHOUSE_MIN_SCORE`, `LIGHTHOUSE_MAX_FCP`, `LIGHTHOUSE_MAX_LCP`, `LIGHTHOUSE_MAX_TBT`, and `LIGHTHOUSE_MAX_CLS`.

The CI workflow runs the same Lighthouse runner and updates a single comment on the open pull request with one row per commit, linked to each workflow run, so score changes can be tracked over time. On failure the JSON report is uploaded as a workflow artifact.

## Upgrading dependencies

    yarn upgrade-interactive --latest

# Versioning and releases

Versions come from git tags, not from files in the repository. Tag a release commit with a plain semantic
version (for example `11.0.2`) before building. Production builds report the tag as the app version, while
commits after a tag report `11.0.2-3-gabcdef0` (with `-dirty` for uncommitted changes). Chrome and Edge
extension manifests are given a numeric version at build time (`11.0.2` on the tag, or `11.0.2.3` for three
commits after it) because extension manifests only accept numeric versions.

# History

See https://worshipleaderapp.com/en/story-worship-leader for some details of the general project. The history of the
code in this frontend is that it was originally a single page JQuery Mobile app that grew to around 5k lines of JS
before I split it into a modern build system using webpack around 2016. In 2018/2019 I started migrating to
React/Material UI in a different branch but the project became stuck for a long time. I then updated to vite around
2023 and in 2025/2026 started using some LLM agents to convert to typescript and backport as many of the non-UI
improvements from the react branch to the main branch.

I'm not particularly proud of the state of the code at present but I've been quite time-limited to clean it up and
write tests and proper documentation.

# Other notes

- Static files can be placed in `public/all` for all builds, or `public/<build type>` directories to be copied over.
- The production `www` build generates `song_templ.j2`, a Jinja2 template used by the Python backend to
  server-render public song pages with lyrics, metadata and JSON-LD. Other build variants remain pure SPAs.
- You can change copyright restriction settings by typing nocopyright / forcecopyright in the search box

## Custom fonts

### misc-symbols (DejaVu Sans subset)

The `misc-symbols` font is a subset of DejaVu Sans used to render musical flat (♭, U+266D) and sharp
(♯, U+266F) symbols in chord names displayed inline with lyrics. It is declared in
`src/sass/app-fonts.scss` with `unicode-range: U+266D-266F` and applied to `.chord` elements so that
browsers only use it for these glyphs.

To rebuild (requires [fonttools](https://github.com/fonttools/fonttools) — `pip install fonttools`):

    pyftsubset /path/to/DejaVuSans.ttf --unicodes=266D,266F --output-file=misc-symbols.ttf
    pyftsubset /path/to/DejaVuSans.ttf --unicodes=266D,266F --output-file=misc-symbols.woff2 --flavor=woff2

The `fonts/rebuild.sh` script converts any `.ttf` files in the directory to `.woff` and `.woff2`.

### Language fonts

Additional fonts (`Almas`, `UKIJ Tuz`, `Mongolian White`) provide proper rendering for
Arabic-script and Mongolian-script song languages. These are declared in `src/sass/language-fonts.scss`
and applied via `[lang]` CSS selectors.
