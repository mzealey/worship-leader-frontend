import { t } from '@lingui/core/macro';
import { Tab, Tabs, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { createContext, Fragment, useContext, useEffect, useState, type ReactNode } from 'react';
import { AppDialog } from '../component/app-dialog';
import * as Icon from '../component/icons';
import { presentation_preview_song } from '../component/presentation-preview-songs';
import { BibleVersionPicker } from '../component/scripture-references';
import { AutoScrollSpeedControl, SettingSwitch } from '../component/setting-controls';
import { SongLanguagesControl } from '../component/song-languages-control';
import { navigate_to_help_target, type HelpTarget } from '../help-navigation';
import { locale_dir, useAppLang } from '../i18n';
import { convert_to_elvanto, convert_to_pre } from '../songxml-util';

interface AboutFeature {
    title: string;
    description: ReactNode;
    example?: ReactNode;
    access: string;
    target: HelpTarget;
    sectionId?: string;
    id?: string;
    control?: ReactNode;
}

interface AboutSection {
    id: string;
    title: string;
    intro?: string;
    features: AboutFeature[];
    extra?: ReactNode;
}

const path = (...steps: string[]) => steps.join(' > ');

function join_inline_link(message: string, element: ReactNode): ReactNode {
    const parts = message.split('{link}');
    if (parts.length === 1) return message;
    return (
        <>
            {parts.map((part, index) => (
                <Fragment key={index}>
                    {index > 0 ? element : null}
                    {part}
                </Fragment>
            ))}
        </>
    );
}

type FormatKey = 'chords' | 'opensong' | 'elvanto';

const AboutScrollContext = createContext<(id: string) => void>(() => {});

function AboutLink({ target, children }: { target: string; children: ReactNode }) {
    const scroll_to = useContext(AboutScrollContext);
    return (
        <button type="button" className="about-inline-link" onClick={() => scroll_to(target)}>
            {children}
        </button>
    );
}

function SongListIconLegend() {
    const items = [
        { label: t`Favourites Only`, icon: <Icon.SymbolFavourite className="song-flag song-flag-favourite" /> },
        { label: t`Not a translation`, icon: <Icon.SymbolOriginal className="song-flag song-flag-original" /> },
        { label: t`Chords`, icon: <Icon.SymbolHasChord className="song-flag song-flag-chord" /> },
        { label: t`Song Recordings`, icon: <Icon.SymbolHasMP3 className="song-flag song-flag-mp3" /> },
        { label: t`Sheet Music`, icon: <Icon.SymbolHasSheet className="song-flag song-flag-sheet" /> },
    ];

    return (
        <ul className="about-song-icons">
            {items.map(({ label, icon }) => (
                <li key={label}>
                    {icon}
                    <span>{label}</span>
                </li>
            ))}
        </ul>
    );
}

function ChordBoxExample() {
    return (
        <div className="about-chord-box-example">
            <div className="songxml showchords chord-boxes">
                <div className="verse has-chords">
                    <span className="word-with-chord">
                        <span className="chord" style={{ color: 'var(--mui-palette-primary-main)' }}>
                            <span className="chord-inner">G</span>
                        </span>
                        Amazing
                    </span>{' '}
                    <span className="word-with-chord">
                        <span className="chord" style={{ color: 'var(--mui-palette-primary-main)' }}>
                            <span className="chord-inner">C</span>
                        </span>
                        grace
                    </span>{' '}
                    <span className="word-with-chord">
                        <span className="chord" style={{ color: 'var(--mui-palette-primary-main)' }}>
                            <span className="chord-inner">D</span>
                        </span>
                        how sweet
                    </span>{' '}
                    the sound
                </div>
            </div>
        </div>
    );
}

type ChordExampleFret = number | 'x';

function HelpChordDiagram({ name, frets }: { name: string; frets: ChordExampleFret[] }) {
    const width = 68;
    const height = 82;
    const left = 9;
    const right = 59;
    const top = 10;
    const bottom = 70;
    const string_gap = (right - left) / (frets.length - 1);
    const fret_gap = (bottom - top) / 5;

    return (
        <div className="chord-sheet-item">
            <span className="chord-sheet-name" style={{ color: 'var(--mui-palette-primary-main)' }}>
                {name}
            </span>
            <div className="chord-sheet-diagram" role="img" aria-label={name}>
                <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                    {Array.from({ length: 6 }, (_, index) => (
                        <line key={`f${index}`} x1={left} y1={top + index * fret_gap} x2={right} y2={top + index * fret_gap} />
                    ))}
                    {frets.map((_, index) => (
                        <line key={`s${index}`} x1={left + index * string_gap} y1={top} x2={left + index * string_gap} y2={bottom} />
                    ))}
                    {frets.map((fret, index) => {
                        const x = left + index * string_gap;
                        if (fret === 'x') {
                            return <path key={`m${index}`} d={`M${x - 3} 4 l6 6 m0 -6 l-6 6`} strokeLinecap="round" />;
                        }
                        if (fret === 0) return <circle key={`o${index}`} cx={x} cy={4.5} r={2.4} />;
                        return <circle key={`p${index}`} cx={x} cy={top + (fret - 0.5) * fret_gap} r={3.2} fill="currentColor" stroke="none" />;
                    })}
                </svg>
            </div>
        </div>
    );
}

function ChordSheetExample() {
    return (
        <div className="chord-sheet about-chord-sheet-example">
            <HelpChordDiagram name="G" frets={[3, 2, 0, 0, 0, 3]} />
            <HelpChordDiagram name="C" frets={['x', 3, 2, 0, 1, 0]} />
            <HelpChordDiagram name="D" frets={['x', 'x', 0, 2, 3, 2]} />
        </div>
    );
}

function SongFormatGuide({ songxml }: { songxml: string }) {
    const [format, set_format] = useState<FormatKey>('chords');
    const example = format === 'elvanto' ? convert_to_elvanto(songxml) : convert_to_pre(songxml, format === 'opensong');
    const format_notes = {
        chords: {
            title: t`Chords (tab)`,
            text: t`Put chords on the line above the lyrics, spaced over the word where they change. Blank lines separate sections; indent a block by two spaces to make it a chorus. Dashes (-) and underscores (_) fill space for alignment and are ignored. Wrap a line in // to repeat it twice; /// repeats it three times, and more slashes repeat more.`,
        },
        opensong: {
            title: t`OpenSong`,
            text: t`Start sections with [V1] for verse, [C1] for chorus, [B1] for bridge and [P1] for pre-chorus. Put chords on a line starting with . above the lyric line, which starts with a space. Underscores (_) and extra spaces are ignored. Wrap a line in // to repeat it twice; /// repeats it three times, and more slashes repeat more.`,
        },
        elvanto: {
            title: t`Elvanto`,
            text: t`Start sections with [Verse 1], [Chorus], [Bridge] or [Prechorus]; other headings are treated as verses. Chords go inline in square brackets just before the syllable, e.g. [G]Amazing grace. Underscores (_) and extra spaces are ignored. Wrap a line in // to repeat it twice; /// repeats it three times, and more slashes repeat more.`,
        },
    };
    const note = format_notes[format];

    return (
        <div className="about-format-guide">
            <div className="about-format-guide-header">
                <Typography component="h3" variant="subtitle2" className="about-feature-title">
                    {note.title}
                </Typography>
                <ToggleButtonGroup
                    exclusive
                    size="small"
                    value={format}
                    onChange={(_e, value: FormatKey | null) => {
                        if (value) set_format(value);
                    }}
                    aria-label={t`Song input format`}
                    className="about-format-tabs"
                >
                    <ToggleButton value="chords">{t`Chords`}</ToggleButton>
                    <ToggleButton value="opensong">{t`Opensong`}</ToggleButton>
                    <ToggleButton value="elvanto">{t`Elvanto`}</ToggleButton>
                </ToggleButtonGroup>
            </div>
            <Typography component="p" variant="body2" className="about-feature-description">
                {note.text}
            </Typography>
            <pre className="about-format-example" dir="ltr">
                {example}
            </pre>
        </div>
    );
}

function get_about_content(appLang: string | undefined) {
    const preview = presentation_preview_song(appLang);
    const link = '{link}';
    const key_label = t`Key`;
    const capo_label = t`Capo`;
    const and_label = t`and`;
    const song_page = (selector = '.songinfo-page'): HelpTarget => ({ to: `/song/${preview.id}`, selector });
    const settings = (selector = '[data-help-target="settings-app"]'): HelpTarget => ({ to: '/settings', selector });
    const search: HelpTarget = { to: '/', selector: '[data-help-target="search-area"]' };
    const search_options: HelpTarget = { to: '/', selector: '[data-help-target="search-options"]' };
    const set_list: HelpTarget = { to: '/set-list', selector: '[data-help-target="set-list"]' };
    const tuner: HelpTarget = { to: '/tuner', selector: '[data-help-target="tuner"]' };

    const new_features: AboutFeature[] = [
        {
            title: t`Tuner app`,
            description: t`Listens to the microphone and shows the note, cents and a moving tuning gauge. Pick chromatic, guitar, bass, ukulele or violin, adjust the A4 reference pitch, and pause the microphone whenever you want.`,
            access: `${path(t`Desktop header`, t`Tuner`)} ${t`or`} ${path(t`Mobile bottom bar`, t`Tuner`)}`,
            target: tuner,
            sectionId: 'tuner',
        },
        {
            title: t`Player mode and playlists`,
            description: t`A second app mode for playing songs rather than leading with chords. It only lists songs with good or professional quality MP3 recordings, adds a persistent player bar with queue, shuffle, seeking and buffering, and lets you mark a favourite recording for each song.`,
            access: path(t`Settings`, t`App`, t`App mode`, t`Player`),
            target: settings('[data-help-target="settings-app-mode"]'),
            sectionId: 'player-mode',
        },
        {
            title: t`Presentation options and set presenting`,
            description: t`Choose whether presentation shows chords, set presentation text and chord colours, add a background image with brightness and blur, text shadow, top or middle text, separate section slides with headings and max lines per slide, and preview changes live. A set page can start the whole set as a presentation, or open an external presenter window with synchronised scrolling.`,
            access: `${path(t`Song page`, '...', t`Presentation Options`)} ${t`or`} ${path(t`Settings`, t`Presentation`)}`,
            target: settings('[data-help-target="settings-presentation"]'),
            sectionId: 'presenting',
        },
        {
            title: t`Song View Options drawer`,
            description: t`A side drawer on the song page with a live preview behind it and no blur. Adjust song and chord font sizes, chord colour, simplify chords, chord boxes, side-by-side translations, chord fingerings, the all-chord sheet, H notation, solfège and auto-scroll speed, or reset everything to defaults.`,
            access: path(t`Song page`, t`View Options`),
            target: song_page('[data-help-target="song-view-options"]'),
            sectionId: 'song-page',
        },
        {
            title: t`Chord diagrams and the all-chord sheet`,
            description: t`Chord fingerings open beside the chord in the lyrics with alternate fingerings and audio playback. You can also show every chord fingering at the top of the song; in side-by-side mode that sheet and the chord controls span both columns.`,
            example: <ChordSheetExample />,
            access: `${t`View options`} > ${t`Show chord fingering for guitar?`} ${t`and`} ${t`Show all chord fingerings at the top?`}`,
            target: song_page('[data-help-target="song-view-options"]'),
            sectionId: 'song-page',
        },
        {
            title: t`In-app YouTube mini player`,
            description: t`Videos open in a floating mini player inside the app instead of sending you out to YouTube. It follows the active theme, pauses the audio player and keeps the original YouTube link one tap away.`,
            access: path(t`Song page`, t`sidebar`, t`Videos`, t`Youtube`),
            target: song_page('[data-help-target="song-recordings"]'),
            sectionId: 'song-page',
        },
        {
            title: t`Auto-scroll and screen wake lock`,
            description: t`Auto-scroll runs the song down the screen at a speed you choose and stops if you scroll yourself. On supported devices the screen also stays awake while a song is open.`,
            access: `${path(t`Song page`, t`Auto-scroll`)}; ${t`speed in`} ${path(t`View Options`, t`Auto-scroll speed`)}`,
            target: song_page('[data-help-target="song-auto-scroll"]'),
            sectionId: 'song-page',
        },
        {
            title: t`Scripture links and Bible versions`,
            description: t`Scripture references in song details open in your chosen Bible version. Pick and remember the version under Settings, with versions grouped by language.`,
            access: path(t`Settings`, t`App`, t`Bible version`),
            target: settings('[data-help-target="settings-bible-version"]'),
            sectionId: 'song-page',
        },
    ];

    const sections: AboutSection[] = [
        {
            id: 'searching',
            title: t`Searching`,
            intro: t`Searching starts with the search box. Type plain text, wildcards, a song number or an exact song id.`,
            features: [
                {
                    title: t`Search as you type`,
                    description: t`Type part of a title, a lyric phrase, an author or other song metadata. Matching ignores case, accents and punctuation, and a space keeps words together as a phrase; eg 'hes' finds "He's" and 'amazing grace' finds the phrase. Without a language filter it searches every loaded song language.`,
                    access: path(t`Song list`, t`search box`),
                    target: search,
                },
                {
                    title: t`Wildcards`,
                    description: t`Two wildcards work in the search text. '*' stands for any run of characters, including none, and '.' stands for exactly one character. Try 'sil*nt' or 'silen.' to find Silent Night. Most punctuation is ignored while '*' and '.' are kept as wildcards.`,
                    access: path(t`Song list`, t`search box`),
                    target: search,
                },
                {
                    title: t`Song numbers and ids`,
                    description: t`A plain number searches the song number in any songbook, eg '123'. An id such as 'i1471' opens that song directly. Ordering by Song Number groups numbered songs by songbook.`,
                    access: path(t`Song list`, t`search box`),
                    target: search,
                },
                {
                    title: t`Songbook and album matches`,
                    description: t`Text that matches a songbook name or album title also shows matching songbooks and albums above the songs. Click a songbook to filter to it or an album to show its songs.`,
                    access: path(t`Song list`, t`search box`),
                    target: search,
                },
                {
                    title: t`Search filters`,
                    description: t`Sort by popularity, title, rating, date added, date updated, song number or year. Narrow by language, tags, songbooks, key, recordings, chords, sheet music, originals or offline favourites; Player mode adds album. Tag checkboxes are tri-state: tick to include, cross to exclude, blank for either, with song counts shown. Language and tag pickers are searchable. The arrow button beside the search box turns coloured when any advanced filter is selected.`,
                    access: path(t`Song list`, t`Show more search options`),
                    target: search_options,
                },
                {
                    title: t`Player search`,
                    description: join_inline_link(
                        t`In ${link} the search box only filters by language, tags and album. Only songs with good or professional quality MP3 recordings are listed, and tag counts count those songs only. Language and tag pickers are searchable.`,
                        <AboutLink target="about-section-player-mode">{t`Player mode`}</AboutLink>,
                    ),
                    access: path(t`Player`, t`Search`, t`Show more search options`),
                    target: search_options,
                },
            ],
        },
        {
            id: 'song-list',
            title: t`Song list`,
            features: [
                {
                    title: t`Song rows`,
                    description: t`Open a song from any row, favourite it, add it to a set or playlist, or share it. Long-press a song (or right-click) to add it straight to a set. In Player mode each row also has a play button. The symbols at the end of a row show "Favourites Only", "Not a translation", "Chords", "Song Recordings" and "Sheet Music".`,
                    example: <SongListIconLegend />,
                    access: path(t`Song list`, t`any song row`),
                    target: search,
                },
            ],
        },
        {
            id: 'song-page',
            title: t`Song page`,
            features: [
                {
                    title: t`Lyrics, chords and sheet music`,
                    description: join_inline_link(
                        t`Switch between lyrics and chords and the ${link} when a song has a score. The key and capo controls update both views live, the screen stays awake while a song is open, and the capo setting can be saved with the song in a set.`,
                        <AboutLink target="about-feature-sheet-music">{t`sheet music`}</AboutLink>,
                    ),
                    access: t`Song page tabs and the ${key_label} ${and_label} ${capo_label} controls`,
                    target: song_page('.song-display'),
                },
                {
                    title: t`Sheet music`,
                    id: 'sheet-music',
                    description: t`Tap the sheet music to play or pause. Use the controls above it to go back to the beginning, jump to the start of the previous bar, or play and pause. Long-press the sheet music (or right-click it), or double-tap it, to start again from the beginning.`,
                    access: path(t`Song page`, t`Sheet Music`),
                    target: song_page('.sheet-music'),
                },
                {
                    title: t`Swipe between songs`,
                    description: t`Swipe left or right on a song page on a phone to move to the next or previous song in the search results or set. Vertical swipes still scroll the page.`,
                    access: path(t`Song page`, t`swipe left or right`),
                    target: song_page('.songinfo-page'),
                },
                {
                    title: t`Display lyrics`,
                    description: t`Hide lyrics behind a security screen for places where phones may be checked.`,
                    access: path(t`Song page`, t`View Options`, t`Display Lyrics?`),
                    target: settings('[data-help-target="setting-display-lyrics"]'),
                    control: <SettingSwitch setting="display-lyrics" label={t`Display Lyrics?`} />,
                },
                {
                    title: t`Auto-scroll`,
                    id: 'auto-scroll',
                    description: t`Runs the song down the screen at a speed you choose and stops when you scroll yourself. Start or stop it with the "Auto-scroll" button beside the key and capo controls.`,
                    access: `${path(t`Song page`, t`Auto-scroll`)} > ${path(t`View Options`, t`Auto-scroll speed`)}`,
                    target: song_page('[data-help-target="song-auto-scroll"]'),
                    control: <AutoScrollSpeedControl target="about-auto-scroll-speed" />,
                },
                {
                    title: t`Side-by-side translations`,
                    description: t`Show a second translation beside the main song in two equal-width columns. The secondary column is lyrics only, without chords or chord fingerings. Pick another translation from the dropdown or switch songs.`,
                    access: path(t`Song page`, t`View Options`, t`Side-by-side translations`),
                    target: settings('[data-help-target="setting-sidebyside"]'),
                    control: <SettingSwitch setting="sidebyside" label={t`Side-by-side translations`} />,
                },
                {
                    title: t`Chord diagrams and chord sheet`,
                    description: t`Hover or tap a chord in the lyrics to show its guitar diagram, cycle through alternative fingerings and play the chord. Show all chord fingerings at the top of the song from View Options; diagrams with multiple fingerings cycle when tapped.`,
                    example: <ChordSheetExample />,
                    access: `${path(t`Song page`, t`View Options`)} > ${t`Show chord fingering for guitar?`} ${t`and`} ${t`Show all chord fingerings at the top?`}`,
                    target: settings('[data-help-target="setting-show-fingering"]'),
                },
                {
                    title: t`Simplify chords`,
                    description: t`Reduce chords to their basic shape, e.g. E7/G becomes E.`,
                    access: path(t`Song page`, t`View Options`, t`Simplify chords`),
                    target: settings('[data-help-target="setting-simplify-chords"]'),
                    control: <SettingSwitch setting="simplify-chords" label={t`Simplify chords`} />,
                },
                {
                    title: t`Chord boxes`,
                    description: t`Draw a box around each chord.`,
                    example: <ChordBoxExample />,
                    access: path(t`Song page`, t`View Options`, t`Show chord boxes`),
                    target: settings('[data-help-target="setting-show-chord-boxes"]'),
                    control: <SettingSwitch setting="show-chord-boxes" label={t`Show chord boxes`} />,
                },
                {
                    title: t`Chord names`,
                    description: t`Use H instead of B for German and Russian chord notation, or use do re mi chord names instead of letters.`,
                    access: `${path(t`Song page`, t`View Options`)} > ${t`Chords in German/Russian notation (H instead of B)?`} ${t`or`} ${t`Chords in Solfège (do re mi)?`}`,
                    target: settings('[data-help-target="setting-use-h-notation"]'),
                    control: (
                        <>
                            <SettingSwitch setting="use-h-notation" label={t`H notation`} />
                            <SettingSwitch setting="use-solfege" label={t`Solfège`} />
                        </>
                    ),
                },
                {
                    title: t`View options`,
                    description: t`Open the View Options drawer over the song to change lyric visibility, side-by-side mode, song and chord font sizes, chords on/off, chord colour, simplify chords, chord boxes, guitar fingerings, chord sheet, H notation, solfège and auto-scroll speed. Changes preview immediately with no blur behind the drawer, and Reset to defaults restores them.`,
                    access: `${path(t`Song page`, t`title bar`, t`View Options`)}; ${t`defaults in`} ${path(t`Settings`, t`View options`)}`,
                    target: song_page('[data-help-target="song-view-options"]'),
                },
                {
                    title: t`Song details, translations and scripture`,
                    description: join_inline_link(
                        t`The right panel shows title, alternative titles, original and related translations, source songbook and number, authors, music and scripture notes, year, language, tags, albums, ratings and recordings. Scripture references open in the ${link}; tapping a source, author, tag or album filters the search list.`,
                        <AboutLink target="about-feature-bible-version">{t`chosen Bible version`}</AboutLink>,
                    ),
                    access: `${t`Song page right-hand details panel`}; ${t`Bible version`} ${t`in`} ${path(t`Settings`, t`App`)}`,
                    target: song_page('[data-help-target="song-details"]'),
                },
                {
                    title: t`Recordings and videos`,
                    description: t`Play MP3 and instrumental recordings, open videos in the mini player, and download sheet music PDFs. Each audio player has play/pause, a seek bar and times. At the end it has a share button and, when the recording is available to download, a download button (or a link button to the download page); songs without downloads hide them.`,
                    access: `${path(t`Song page`, t`sidebar`)} > ${t`Song Recordings`}, ${t`Instrumental Recordings`}, ${t`Videos`} ${t`and`} ${t`Sheet Music`}`,
                    target: song_page('[data-help-target="song-recordings"]'),
                },
                {
                    title: t`Favourites and ratings`,
                    description: t`Mark a song as a favourite and give it 1 to 5 stars. Favourites can be filtered in the offline database, and Player mode also lets you favourite a specific recording.`,
                    access: `${path(t`Song page`, t`title bar`, t`My Favourite`)}; ${t`search filters`} > ${t`Favourites Only`}`,
                    target: song_page('[data-help-target="song-favourite"]'),
                },
                {
                    title: t`Copy, print and share`,
                    description: join_inline_link(
                        t`Copy the song as "Chords" or "Opensong" with its "Copy" button, print a clean black-on-white song without the app chrome, or share a link by WhatsApp, email, Facebook, VK, SMS, copy link or the device share sheet. To print a whole set of songs, see ${link}.`,
                        <AboutLink target="about-feature-songbook-creator">{t`Songbook creator`}</AboutLink>,
                    ),
                    access: `${path(t`Song page`, t`title bar`, t`Share`)}; ... > ${t`Print`} ${t`or`} ${t`Copy Song`}`,
                    target: song_page('[data-help-target="song-share"]'),
                },
                {
                    title: t`Present from a song`,
                    description: join_inline_link(
                        t`Start a single-screen presentation or send lyrics to a second monitor or wireless screen. F11 toggles presentation, Esc exits, the arrow keys move through verses or set songs, and presenter controls stay on this device when casting. See ${link} for options.`,
                        <AboutLink target="about-section-presenting">{t`Presenting`}</AboutLink>,
                    ),
                    access: `${path(t`Song page`, t`Present`)}, ${t`or`} F11; ${t`Presentation Options`} ${t`under the ... menu`}`,
                    target: song_page('[data-help-target="song-present"]'),
                },
            ],
        },
        {
            id: 'song-editing',
            title: t`Song editing`,
            features: [
                {
                    title: t`Submit or correct a song`,
                    description: t`Submit New Song opens a short form over the page you are on, so you do not lose your search or place in a set. Enter your email, titles, language (or a new language), lyrics and chords, attributions and optional MP3 recordings. Correct Song opens the same form for an existing song. Both accept "Chords", "Opensong" and "Elvanto" formats, with examples in the form and Help. Only upload MP3s you created or have permission to share.`,
                    access: `${path(t`Desktop header`, t`Submit New Song`)}; ${t`or`} ${path(t`song page`, '...', t`Submit New Song`)} ${t`or`} ${t`Correct Song`}`,
                    target: { to: '/', action: 'new-song', selector: '.edit-content' },
                },
                {
                    title: t`Song input formats`,
                    description: t`The example below shows the first sections of a song in your interface language for each input format.`,
                    access: `${t`Submit New Song`} ${t`or`} ${t`Correct Song`} > ${t`format buttons`}`,
                    target: { to: '/', action: 'new-song', selector: '.edit-type-chooser' },
                },
            ],
            extra: <SongFormatGuide songxml={preview.songxml} />,
        },
        {
            id: 'sets',
            title: t`Sets and playlists`,
            features: [
                {
                    title: t`Add songs to sets or playlists`,
                    description: t`Add the current song to an existing set or playlist, or type a new name to create one at the same time. The same song cannot be added twice to the same set.`,
                    access: `${path(t`Song page`, t`Add to Set`)} (${t`or`} ${t`Add to playlist`} ${t`in Player mode`})`,
                    target: song_page('[data-help-target="song-add-to-set"]'),
                },
                {
                    title: t`Manage sets and playlists`,
                    description: t`Open a set to see its songs and total, drag rows to reorder them, and swipe left on a set or set song to delete it. Rename or delete a set from the list, and in Player mode play or shuffle the whole playlist.`,
                    access: `${path(t`Desktop header`, t`Set List`)} ${t`or`} ${path(t`Mobile bottom bar`, t`Set List`)} (${t`Playlists`} ${t`in Player mode`})`,
                    target: set_list,
                },
                {
                    title: t`Share sets and playlists`,
                    description: t`Share a live set that updates for everyone when you change it, or share a copy that stays fixed. Player playlists share as copies. Sharing uses the same share sheet as songs.`,
                    access: `${t`Set or playlist row`} > ${t`Share`}, ${t`or`} ${t`open the set`} > ${t`Share`}`,
                    target: { to: '/set-list', selector: '[data-help-target="set-list"]' },
                },
                {
                    title: t`Export and import`,
                    description: t`Export all sets or playlists, favourites and settings as a Worship Leader data file, then import or drag and drop the file on another device. Existing items are kept and matching sets are updated when the imported copy is newer.`,
                    access: `${t`Set List`} / ${t`Playlists`} > ${t`Import/Export`}, ${t`or`} ${path(t`Settings`, t`App`, t`Import/Export`)}`,
                    target: settings('[data-help-target="settings-import-export"]'),
                },
            ],
        },
        {
            id: 'presenting',
            title: t`Presenting`,
            features: [
                {
                    title: t`Presentation options`,
                    description: t`Choose whether presentation shows chords, set text and chord colours, add a background image with brightness and blur, text shadow, top or middle text, separate section slides with headings and max lines per slide, and preview changes live. Reset to defaults restores the original look.`,
                    access: `${path(t`Song page`, '...', t`Presentation Options`)} ${t`or`} ${path(t`Settings`, t`Presentation`)}`,
                    target: settings('[data-help-target="settings-presentation"]'),
                },
                {
                    title: t`Single screen and dual screen`,
                    description: t`Choose "This monitor" for a full-screen presentation on this device, "Second monitor or wireless screen" when a cast display is available, or "External window" for a separate styled window with synchronised scrolling. Single-screen presentation has large previous, next and close controls; dual screen keeps presenter controls on this device.`,
                    access: `${t`Song page`} ${t`or`} ${t`set page`} > ${t`Present`}; ${t`rescan under`} ${path(t`Settings`, t`Presentation`)}`,
                    target: settings('[data-help-target="settings-presentation"]'),
                },
                {
                    title: t`Set presentation`,
                    description: t`A set can be started as a presentation from its first song. While presenting a set, the arrow keys move to the previous or next song, and the presenter shows the set name and position.`,
                    access: `${t`Open a set`} > ${t`Present`}`,
                    target: set_list,
                },
            ],
        },
        {
            id: 'player-mode',
            title: t`Player mode`,
            intro: t`Player mode shares the database, sets/playlists and settings with Worship Leader mode, but strips out leading tools such as chords, printing, editing and live set sharing.`,
            features: [
                {
                    title: t`Switch app mode`,
                    description: t`Switch between Worship Leader and Player at any time. Player mode only lists songs with good or professional quality MP3 recordings, and its search filters by language, tags and album.`,
                    access: path(t`Settings`, t`App`, t`App mode`, t`Player`),
                    target: settings('[data-help-target="settings-app-mode"]'),
                },
                {
                    title: t`Playback and queue`,
                    description: t`Start a song from a search row, a playlist, a song page or the player bar. The persistent bar sits at the bottom and includes album art, title, favourite, add to playlist, share, shuffle, previous, play/pause, next, progress seeking and buffering. It stays hidden until something is playing.`,
                    access: `${path(t`Player`, t`Search`)} ${t`or`} ${path(t`Playlists`, t`Play`)}, ${t`or`} ${t`open a song and press`} ${t`Play`}`,
                    target: search,
                },
                {
                    title: t`Recordings and favourite recording`,
                    description: t`The Player song page lists the song MP3 recordings. Mark one as the favourite recording for that song; it becomes the default when the song starts, and you can still play any other recording from the list.`,
                    access: path(t`Player`, t`open a song`, t`Recordings`),
                    target: search,
                },
                {
                    title: t`Playlists`,
                    description: t`Create playlists from the Playlists page, add songs from any Player song page or bar, and play or shuffle the whole list. Playlists can be renamed, deleted, reordered and shared as copies.`,
                    access: `${path(t`Player`, t`Playlists`, t`New Playlist`)}; ${t`use row actions or open for`} ${t`Play`} ${t`and`} ${t`Shuffle`}`,
                    target: set_list,
                },
                {
                    title: t`Restore what was playing`,
                    description: t`When you reopen Player mode it restores the last playlist and playback position, ready to carry on.`,
                    access: t`Automatic when Player mode starts.`,
                    target: settings('[data-help-target="settings-app-mode"]'),
                },
            ],
        },
        {
            id: 'tuner',
            title: t`Tuner`,
            features: [
                {
                    title: t`Microphone tuner`,
                    description: t`Shows the detected note, frequency, cents, a tuning gauge and a tune up or tune down hint. Choose chromatic, guitar, bass, ukulele or violin, see the expected strings for the chosen instrument, and adjust the A4 reference pitch. The microphone pauses when the page is hidden or you press "Pause tuner".`,
                    access: `${path(t`Desktop header`, t`Tuner`)} ${t`or`} ${path(t`Mobile bottom bar`, t`Tuner`)}; ${t`Worship Leader mode only`}`,
                    target: tuner,
                },
                {
                    title: t`Microphone permission messages`,
                    description: t`The tuner states clearly whether it is waiting for microphone permission, permission was denied, no microphone was found, or another app is using the microphone.`,
                    access: `${t`Tuner`} > ${t`permission message`} ${t`or`} ${t`Start tuner`}`,
                    target: { to: '/tuner', selector: '.tuner-stage' },
                },
            ],
        },
        {
            id: 'printing',
            title: t`Printing`,
            features: [
                {
                    title: t`Songbook creator`,
                    id: 'songbook-creator',
                    description: t`Open a set and choose Print Songbook to build a songbook with a live preview. Choose paper size, font and chord sizes, columns, songbook language and side-by-side translations, then include or omit chords, the front page, capo and key, translation source title, sources and numbers, translation source index, key index, albums, scripture references, authors and song ids. Print, reset to defaults, and the settings are remembered on this device.`,
                    access: `${t`Open a set`} > ${t`Print Songbook`}`,
                    target: set_list,
                },
            ],
        },
        {
            id: 'settings',
            title: t`Settings and data`,
            features: [
                {
                    title: t`Bible version`,
                    id: 'bible-version',
                    description: t`The Bible version used when you open a scripture reference.`,
                    access: path(t`Settings`, t`App`, t`Bible version`),
                    target: settings('[data-help-target="settings-bible-version"]'),
                    control: (
                        <div className="settings-row">
                            <BibleVersionPicker showLabel />
                        </div>
                    ),
                },
                {
                    title: t`Song list display`,
                    description: t`Show the key, time signature and tempo in each song list row.`,
                    access: path(t`Settings`, t`App`, t`Show key, time signature and tempo in song list`),
                    target: settings('[data-help-target="setting-show-key-in-list"]'),
                    control: <SettingSwitch setting="show-key-in-list" label={t`Show key, time signature and tempo in song list`} />,
                },
                {
                    title: t`Song languages`,
                    id: 'song-languages',
                    description: join_inline_link(
                        t`Choose which song languages to download for offline use. Switch the ${link} to "Online" to use all languages or "Offline" to use the language packs on this device.`,
                        <AboutLink target="about-feature-offline-online-databases">{t`Song Database`}</AboutLink>,
                    ),
                    access: `${path(t`Settings`, t`App`, t`Choose Song Languages`)} ${t`and`} ${path(t`Settings`, t`Database`, t`Song Database`)}`,
                    target: settings('[data-help-target="settings-song-languages"]'),
                    control: <SongLanguagesControl className="about-feature-button" />,
                },
                {
                    title: t`Offline and online databases`,
                    id: 'offline-online-databases',
                    description: join_inline_link(
                        t`Offline works without any internet connection and is quicker. Online always has the latest version of songs and needs less storage. The app defaults to offline wherever possible. See ${link} to change the downloaded packs.`,
                        <AboutLink target="about-feature-song-languages">{t`Song languages`}</AboutLink>,
                    ),
                    access: path(t`Settings`, t`Database`, t`Song Database`),
                    target: settings('[data-help-target="settings-database"]'),
                },
                {
                    title: t`Database updates`,
                    description: t`In offline mode the database updates automatically every 7 days, and Settings shows when the next update is due. Use "Update Songs" to refresh it manually; switching database types shows progress and a retry option if it fails.`,
                    access: path(t`Settings`, t`Database`, t`Update Songs`),
                    target: settings('[data-help-target="settings-database"]'),
                },
                {
                    title: t`Send Feedback`,
                    description: t`Use Send Feedback in the Settings title bar to rate the app and send comments. If you'd like a reply, include your contact email.`,
                    access: path(t`Settings`, t`title bar`, t`Send Feedback`),
                    target: settings('[data-help-target="settings-feedback"]'),
                },
            ],
        },
    ];

    return { new_features, sections };
}

interface FeatureItemProps {
    feature: AboutFeature;
    onSectionLink?: (sectionId: string) => void;
    onClose?: () => void;
}

function FeatureItem({ feature, onSectionLink, onClose }: FeatureItemProps) {
    const target = feature.target;
    return (
        <li className="about-feature" id={feature.id ? `about-feature-${feature.id}` : undefined}>
            <div className="about-feature-copy">
                {feature.sectionId && onSectionLink ? (
                    <button type="button" className="about-feature-title about-feature-title-link" onClick={() => onSectionLink(feature.sectionId!)}>
                        {feature.title} <span aria-hidden="true">↓</span>
                    </button>
                ) : (
                    <Typography component="h3" variant="subtitle2" className="about-feature-title">
                        {feature.title}
                    </Typography>
                )}
                <Typography component="p" variant="body2" className="about-feature-description">
                    {feature.description}
                </Typography>
                {feature.example ? <div className="about-feature-example">{feature.example}</div> : null}
            </div>
            <div className="about-feature-access-wrap">
                <button
                    type="button"
                    className="about-feature-access"
                    onClick={() => {
                        onClose?.();
                        navigate_to_help_target(target);
                    }}
                >
                    <span className="about-feature-access-label">{t`How to get there:`}</span>
                    <span className="about-feature-access-text">{feature.access}</span>
                    <span className="about-feature-access-arrow" aria-hidden="true">
                        →
                    </span>
                </button>
                {feature.control ? <div className="about-feature-control">{feature.control}</div> : null}
            </div>
        </li>
    );
}

export function AboutDialog({ onClose }: { onClose?: () => void }) {
    const { appLang } = useAppLang();
    const direction = locale_dir(appLang);
    const { new_features, sections } = get_about_content(appLang);
    const [active_section, setActiveSection] = useState<string>('new');
    const [pending_target, setPendingTarget] = useState<string | undefined>(undefined);

    useEffect(() => {
        if (!pending_target) return;
        const element = document.getElementById(pending_target);
        if (element) {
            element.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
            setPendingTarget(undefined);
        }
    }, [active_section, pending_target]);

    const section_for_target = (target_id: string) => {
        if (target_id.startsWith('about-section-')) {
            return target_id.slice('about-section-'.length);
        }
        if (target_id.startsWith('about-feature-')) {
            const feature_id = target_id.slice('about-feature-'.length);
            for (const section of sections) {
                if (section.features.some((feature) => feature.id === feature_id)) return section.id;
            }
        }
        return active_section;
    };

    const scroll_to_element = (target_id: string) => {
        const section_id = section_for_target(target_id);
        setActiveSection(section_id);
        setPendingTarget(target_id);
    };
    const scroll_to_section = (section_id: string) => {
        scroll_to_element(`about-section-${section_id}`);
    };
    const change_tab = (section_id: string) => {
        setPendingTarget(undefined);
        setActiveSection(section_id);
        const content = document.querySelector('.about-dialog-content');
        if (content instanceof HTMLElement) content.scrollTop = 0;
    };

    const active_section_data = sections.find((section) => section.id === active_section);
    const tabs = [{ id: 'new', title: t`New in this version` }, ...sections.map((section) => ({ id: section.id, title: section.title }))];

    return (
        <AppDialog
            open
            onClose={onClose}
            dir={direction}
            title={t`Help`}
            maxWidth="lg"
            fullWidth
            className="about-dialog"
            contentClassName="about-dialog-content"
        >
            <AboutScrollContext.Provider value={scroll_to_element}>
                <div className="about-page">
                    <Tabs
                        value={active_section}
                        onChange={(_e, value: string) => change_tab(value)}
                        variant="scrollable"
                        scrollButtons="auto"
                        allowScrollButtonsMobile
                        className="about-tabs"
                        aria-label={t`Help sections`}
                    >
                        {tabs.map((tab) => (
                            <Tab key={tab.id} value={tab.id} label={tab.title} id={`about-tab-${tab.id}`} aria-controls={`about-panel-${tab.id}`} />
                        ))}
                    </Tabs>

                    <div className="about-tab-panel" role="tabpanel" id={`about-panel-${active_section}`} aria-labelledby={`about-tab-${active_section}`}>
                        {active_section === 'new' ? (
                            <section id="about-section-new" className="about-section" aria-labelledby="about-new-heading">
                                <div className="about-section-heading">
                                    <Typography component="h2" variant="h6" id="about-new-heading" className="about-section-title">
                                        {t`New in this version`}
                                    </Typography>
                                </div>
                                <ul className="about-feature-list about-new-list">
                                    {new_features.map((feature) => (
                                        <FeatureItem key={feature.title} feature={feature} onSectionLink={scroll_to_section} onClose={onClose} />
                                    ))}
                                </ul>
                            </section>
                        ) : active_section_data ? (
                            <section
                                id={`about-section-${active_section_data.id}`}
                                className="about-section"
                                aria-labelledby={`about-${active_section_data.id}`}
                            >
                                <div className="about-section-heading">
                                    <div>
                                        <Typography component="h2" variant="h6" id={`about-${active_section_data.id}`} className="about-section-title">
                                            {active_section_data.title}
                                        </Typography>
                                        {active_section_data.intro ? (
                                            <Typography component="p" variant="body2" className="about-section-intro">
                                                {active_section_data.intro}
                                            </Typography>
                                        ) : null}
                                    </div>
                                </div>
                                <ul className="about-feature-list">
                                    {active_section_data.features.map((feature) => (
                                        <FeatureItem key={feature.title} feature={feature} onSectionLink={scroll_to_section} onClose={onClose} />
                                    ))}
                                </ul>
                                {active_section_data.extra}
                            </section>
                        ) : null}
                    </div>
                </div>
            </AboutScrollContext.Provider>
        </AppDialog>
    );
}
