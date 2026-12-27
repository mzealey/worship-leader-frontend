import { Button, Typography } from '@mui/material';
import { AppDialog } from '../component/app-dialog';
import * as Icon from '../component/icons';

interface AboutFeature {
    title: string;
    description: string;
    access: string;
}

interface AboutSection {
    title: string;
    intro?: string;
    features: AboutFeature[];
}

// This guide is intentionally English only for now. Keep the copy plain and
// practical: what the feature does, then where to find it.
const NEW_FEATURES: AboutFeature[] = [
    {
        title: 'Tuner app',
        description:
            'Listens to the microphone and shows the note, cents and a moving tuning gauge. Pick chromatic, guitar, bass, ukulele or violin, adjust the A4 reference pitch, and pause the microphone whenever you want.',
        access: "See 'Tuner' in the desktop header or the mobile bottom bar.",
    },
    {
        title: 'Player mode and playlists',
        description:
            'A second app mode for playing songs rather than leading with chords. It only lists songs with good or professional quality MP3 recordings, adds a persistent player bar with queue, shuffle, seeking and buffering, and lets you mark a favourite recording for each song.',
        access: 'Settings > App > App mode > Player. Use Playlists, Search and Settings in Player mode.',
    },
    {
        title: 'Presentation options and set presenting',
        description:
            'Choose whether presentation shows chords, set the presentation chord, background and text colours, split verses for separate navigation, move lyrics between top and middle, and preview changes live. A set page can now start the whole set as a presentation, or open it in an external presenter window with synchronised scrolling.',
        access: 'Song page ... > Presentation Options, or Settings > Presentation. Use Present on a song or set page; F11 toggles single-screen presentation.',
    },
    {
        title: 'Song View Options drawer',
        description:
            'A side drawer on the song page with a live preview behind it and no blur. Adjust song and chord font size, chord colour, simplify chords, show chord boxes, side-by-side translations, chord fingerings, the all-chord sheet, H notation and solfege, or reset everything to defaults.',
        access: 'Song page title bar > View Options.',
    },
    {
        title: 'Chord diagrams and the all-chord sheet',
        description:
            'Chord fingerings open beside the chord in the lyrics with alternate fingerings and audio playback. You can also show every chord fingering at the top of the song; in side-by-side mode that sheet and the chord controls span both columns.',
        access: 'View Options > Show chord fingering for guitar? and Show all chord fingerings at the top?. Hover or tap a chord in the lyrics.',
    },
    {
        title: 'In-app YouTube mini player',
        description:
            'Videos open in a floating mini player inside the app instead of sending you out to YouTube. It follows the active theme, pauses the audio player and keeps the original YouTube link one tap away.',
        access: 'Song page sidebar > Videos > Youtube.',
    },
    {
        title: 'Search by key and album',
        description:
            'Search filters gain a key selector, and Player mode adds an album filter alongside language and tags. Key labels follow the H notation setting.',
        access: 'Song list search box > arrow button on the right > Select Key, or Album in Player mode.',
    },
    {
        title: 'New look, themes and navigation',
        description:
            'Redesigned around a blue-hour theme with Instrument Sans, glass top bars, rounded cards and a mobile bottom bar. Hymnal, Legacy and Vesper themes join light, dark and device mode, and the splash screen now shows startup progress.',
        access: 'Settings > App > Theme. Navigate from the desktop header or the mobile bottom bar.',
    },
    {
        title: 'Korean interface language and RTL fixes',
        description: 'Korean is now available as a UI language, and right-to-left layouts, icons, borders and alignment were fixed across the app.',
        access: 'Settings > App > App language.',
    },
];

const ABOUT_SECTIONS: AboutSection[] = [
    {
        title: 'Searching',
        intro: 'Searching starts with the search box. Type plain text, wildcards, song numbers, exact song ids, inline filter fields or a pasted link.',
        features: [
            {
                title: 'Search as you type',
                description:
                    "Type part of a title, a lyric phrase, an author or other song metadata. Matching ignores case, accents and punctuation, and a space keeps words together as a phrase; eg 'hes' finds 'He's' and 'amazing grace' finds the phrase. Without a language filter it searches every loaded song language.",
                access: 'Song list or song page sidebar > search box.',
            },
            {
                title: 'Wildcards',
                description:
                    "Two wildcards work in the search text. '*' stands for any run of characters, including none, and '.' stands for exactly one character. Try 'sil*nt' or 'silen.' to find Silent Night. There is no '?' wildcard and no regular expressions; most punctuation is ignored while '*' and '.' are kept as wildcards.",
                access: 'Song list search box.',
            },
            {
                title: 'Song numbers and songbook abbreviations',
                description:
                    "A plain number searches the song number in any songbook, eg '123'. A short songbook abbreviation directly before a number is reduced to the number, eg 'ty512' searches song number 512. Ordering by Song Number groups numbered songs by songbook.",
                access: 'Song list search box, or the filters panel > Sort Order > Song Number.',
            },
            {
                title: 'Exact song IDs',
                description:
                    "Search 'i1471' to open that song id directly. Several ids work separated by commas or spaces, eg 'i1471, i1472'. Pasting a full song URL containing song_id= is converted to the same id search, and other filters are ignored for exact id searches.",
                access: 'Song list search box.',
            },
            {
                title: 'Inline filter fields',
                description:
                    "Type key=value terms into the search box to set filters for that search, eg 'album_id=7', 'has_chord=1', 'has_mp3=1', 'songkey=C' or 'lang=en'. The key=value part is removed before the remaining text is searched. Use the filters panel for combinations with clear buttons.",
                access: 'Song list search box.',
            },
            {
                title: 'Songbook and album matches',
                description:
                    'Text that matches a songbook name, songbook abbreviation or album title also shows matching songbooks and albums above the songs. Click a songbook to filter to it or an album to show its songs. Album matches need at least 3 characters; songbook abbreviation matches work from the start of the abbreviation.',
                access: 'Song list search box and the meta rows above the results.',
            },
            {
                title: 'Paste links',
                description:
                    'Paste a song URL containing song_id to open that song, or paste a set link into the search box to create or open the set from the link.',
                access: 'Song list search box.',
            },
            {
                title: 'Search filters',
                description:
                    'Sort by popularity, title, rating, date added, date updated, song number or year. Narrow by language, tags, songbooks, key, recordings, chords, sheet music, originals or offline favourites; Player mode adds album. Tag checkboxes are tri-state: tick to include, cross to exclude, blank for either, with song counts shown. Selected filters display their value and can be cleared.',
                access: 'Song list search box > arrow button on the right.',
            },
            {
                title: 'Player search',
                description:
                    'In Player mode the search box only filters by language, tags and album. Only songs with good or professional quality MP3 recordings are listed, and tag counts count those songs only.',
                access: 'Player mode > Search > arrow button on the right.',
            },
            {
                title: 'Search commands',
                description:
                    "Type 'nocopyright' in the search box to stop observing copyright restrictions for this device; in debug builds 'forcecopyright' turns observing back on. Both clear the search box.",
                access: 'Song list search box.',
            },
        ],
    },
    {
        title: 'Song list',
        features: [
            {
                title: 'Song rows',
                description:
                    'Open a song from any row, favourite it, add it to a set or playlist, or share it. In Player mode each row also has a play button. The small symbols show whether a song has chords, sheet music or recordings.',
                access: 'Song list page > any song row.',
            },
            {
                title: 'Submit or correct a song',
                description:
                    'Submit New Song opens the editor as a dialog over the page you are on, so you do not lose your search or place in a set. Correct Song opens the same editor for an existing song. Both accept Chords or OpenSong format.',
                access: 'Desktop header > Submit New Song, mobile bottom bar > New Song, or song page ... > Submit New Song or Correct Song.',
            },
        ],
    },
    {
        title: 'Song page',
        features: [
            {
                title: 'Lyrics, chords and sheet music',
                description:
                    'Switch between the lyrics and chord chart and the ABC sheet music when a song has a score. The key and capo controls update both views live, and the capo setting can be saved with the song in a set.',
                access: 'Song page tabs and the Key and Capo controls above the song.',
            },
            {
                title: 'Transpose and capo',
                description:
                    'Change the key or transpose by semitones, and set a capo from 1 to 11. The printed song shows the current key and capo when they are set.',
                access: 'Song page > Key and Capo controls.',
            },
            {
                title: 'Side-by-side translations',
                description:
                    'Show a second translation beside the main song in two equal-width columns. Pick another translation from the dropdown or switch songs, and the secondary column stays lyrics-only without duplicating chords or the fingering sheet.',
                access: 'Song page > View Options > Do side-by-side display of translated songs.',
            },
            {
                title: 'Chord diagrams and chord sheet',
                description:
                    'Hover or tap a chord in the lyrics to show its guitar diagram, cycle through alternative fingerings and play the chord. Show all chord fingerings at the top of the song from View Options; diagrams with multiple fingerings cycle when tapped.',
                access: 'Song page > View Options > Show chord fingering for guitar? and Show all chord fingerings at the top?.',
            },
            {
                title: 'View options',
                description:
                    'Control lyrics visibility for security, side-by-side mode, song and chord font sizes, chords on/off, chord colour, guitar fingerings, chord sheet, H notation and solfege. Changes preview immediately and apply to both the song page and the defaults in Settings.',
                access: 'Song page > View Options. Defaults are also under Settings > View options.',
            },
            {
                title: 'Song details and translations',
                description:
                    'The right panel shows the title, alternative titles, original and related translations, source songbook and number, authors, music and scripture notes, year, language, tags, albums, ratings and recordings. Tap a source, author, tag or album to filter the search list.',
                access: 'Song page right-hand details panel. Tap a section heading to collapse or expand it.',
            },
            {
                title: 'Recordings and videos',
                description:
                    'Play MP3 recordings and instrumental tracks, open song videos in the mini player, and download sheet music PDFs. Copyright restricted songs hide their recordings while the copyright setting is on.',
                access: 'Song page sidebar > Song Recordings, Instrumental Recordings, Videos and Sheet Music.',
            },
            {
                title: 'Favourites and ratings',
                description:
                    'Mark a song as a favourite and give it 1 to 5 stars. Favourites can be filtered in the offline database, and Player mode also lets you favourite a specific recording.',
                access: 'Song page title bar > My Favourite and the stars in the details panel. Search filters > Favourites Only.',
            },
            {
                title: 'Copy, print and share',
                description:
                    'Copy the song as chords or OpenSong format with its Copy button, print a clean black-on-white song without the app chrome, or share a link by WhatsApp, email, Facebook, VK, SMS, copy link or the device share sheet.',
                access: 'Song page title bar > Share; ... > Print or Copy Song.',
            },
            {
                title: 'Present from a song',
                description:
                    'Start a single-screen presentation or send lyrics to a second monitor or wireless screen. F11 toggles presentation, Esc exits, the arrow keys move through verses or set songs, and presenter controls stay on this device when casting.',
                access: 'Song page > Present, or F11. Presentation Options are under the ... menu.',
            },
        ],
    },
    {
        title: 'Sets and playlists',
        features: [
            {
                title: 'Add songs to sets or playlists',
                description:
                    'Add the current song to an existing set or playlist, or type a new name to create one at the same time. The same song cannot be added twice to the same set.',
                access: 'Song page > Add to Set (Add to playlist in Player mode).',
            },
            {
                title: 'Manage sets and playlists',
                description:
                    'Open a set to see its songs and total, drag rows to reorder them, and remove songs you no longer need. Rename or delete a set from the list, and in Player mode play or shuffle the whole playlist.',
                access: 'Desktop header > Set List, or mobile bottom bar > Set List (Playlists in Player mode).',
            },
            {
                title: 'Share sets and playlists',
                description:
                    'Share a live set that updates for everyone when you change it, or share a copy that stays fixed. Player playlists share as copies. Sharing uses the same share sheet as songs.',
                access: 'Set or playlist row > Share, or open the set > Share.',
            },
            {
                title: 'Present or print a set',
                description:
                    'Start a set in presentation mode from its first song, or open Print Songbook. The songbook has controls for paper size, font and chord sizes, columns, two-sided printing, front page, chords, double spacing, capo, translation sources, indexes, albums, authors, ids, language and side-by-side translations, with a live preview, reset and saved settings.',
                access: 'Open a set > Present or Print Songbook.',
            },
            {
                title: 'Export and import sets and favourites',
                description:
                    'Export all sets or playlists and favourites as a JSON file, then import or drag and drop the file on another device. Existing items are kept and matching sets are updated when the imported copy is newer.',
                access: 'Set List / Playlists page > Import/Export, or Settings > App > Import/Export.',
            },
        ],
    },
    {
        title: 'Presenting',
        features: [
            {
                title: 'Presentation options',
                description:
                    'Show or hide chords in presentation, pick the presentation chord colour, show verses separately so you can move through them one at a time, and place lyrics at the top or middle of the screen. The settings page includes a live preview.',
                access: 'Song page ... > Presentation Options, or Settings > Presentation.',
            },
            {
                title: 'Single screen and dual screen',
                description:
                    'Choose This monitor for a full-screen presentation on this device, or Second monitor or wireless screen when a cast display is available. Single-screen presentation has large previous, next and close controls; dual screen keeps presenter controls on this device.',
                access: 'Song page or set page > Present. Use Rescan for wireless screens under Settings > Presentation if a screen is missing.',
            },
            {
                title: 'Set presentation',
                description:
                    'A set can be started as a presentation from its first song. While presenting a set, the arrow keys move to the previous or next song, and the presenter shows the set name and position.',
                access: 'Open a set > Present.',
            },
        ],
    },
    {
        title: 'Player mode',
        intro: 'Player mode shares the database, sets/playlists and settings with Worship Leader mode, but strips out leading tools such as chords, printing, editing and live set sharing.',
        features: [
            {
                title: 'Switch app mode',
                description:
                    'Switch between Worship Leader and Player at any time. Player mode only lists songs with good or professional quality MP3 recordings, and its search filters by language, tags and album.',
                access: 'Settings > App > App mode > Player.',
            },
            {
                title: 'Playback and queue',
                description:
                    'Start a song from a search row, a playlist, a song page or the player bar. The persistent bar sits at the bottom and includes album art, title, favourite, add to playlist, share, shuffle, previous, play/pause, next, progress seeking and buffering. It stays hidden until something is playing.',
                access: 'Player mode > Search or Playlists > Play, or open a song and press Play.',
            },
            {
                title: 'Recordings and favourite recording',
                description:
                    'The Player song page lists the song MP3 recordings. Mark one as the favourite recording for that song; it becomes the default when the song starts, and you can still play any other recording from the list.',
                access: 'Player mode > open a song > Recordings.',
            },
            {
                title: 'Playlists',
                description:
                    'Create playlists from the Playlists page, add songs from any Player song page or bar, and play or shuffle the whole list. Playlists can be renamed, deleted, reordered and shared as copies.',
                access: 'Player mode > Playlists > New Playlist. Use the row actions or open a playlist for Play and Shuffle.',
            },
            {
                title: 'Restore what was playing',
                description: 'When you reopen Player mode it restores the last playlist and playback position, ready to carry on.',
                access: 'Automatic when Player mode starts.',
            },
        ],
    },
    {
        title: 'Tuner',
        features: [
            {
                title: 'Microphone tuner',
                description:
                    'Shows the detected note, frequency, cents, a tuning gauge and a tune up or tune down hint. Choose chromatic, guitar, bass, ukulele or violin, see the expected strings for the chosen instrument, and adjust the A4 reference pitch. The microphone pauses when the page is hidden or you press pause.',
                access: 'Desktop header > Tuner, or mobile bottom bar > Tuner. Tuner is in Worship Leader mode only.',
            },
            {
                title: 'Microphone permission messages',
                description:
                    'The tuner states clearly whether it is waiting for microphone permission, permission was denied, no microphone was found, or another app is using the microphone.',
                access: 'Tuner page > permission message or Start tuner button.',
            },
        ],
    },
    {
        title: 'Settings and data',
        features: [
            {
                title: 'App language, mode and theme',
                description:
                    'Choose the interface language, switch between Worship Leader and Player mode, and pick Default on device mode, Light mode, Hymnal, Legacy, Dark mode or Vesper. Printing always stays black on white.',
                access: 'Settings > App.',
            },
            {
                title: 'Song list display',
                description:
                    'Show the key, time signature and tempo in song list rows. Player mode has the same Display Lyrics? switch for the Player song page.',
                access: 'Settings > App.',
            },
            {
                title: 'Song languages and offline packs',
                description:
                    'Choose which song languages to download for offline use. The database can be online for all languages or offline for the language packs on this device.',
                access: 'Settings > Languages, and Settings > Database > Song Database.',
            },
            {
                title: 'Database updates',
                description:
                    'In offline mode the database updates automatically every 7 days, and Settings shows when the next update is due. Use Update Songs to refresh it manually; switching database types shows progress and a retry option if it fails.',
                access: 'Settings > Database.',
            },
            {
                title: 'App information and this guide',
                description:
                    'App information shows the version, build date, git revision, database version, online/offline state and event socket status, with a Copy button. The About button opens this guide again.',
                access: 'Desktop header > About, or mobile Settings > App information > About Worship Leader. Use Copy in Settings > App information.',
            },
            {
                title: 'Contact',
                description: 'Email the app contact address about corrections, recordings or anything else.',
                access: 'Settings title bar > Contact.',
            },
        ],
    },
];

function FeatureItem({ feature }: { feature: AboutFeature }) {
    return (
        <li className="about-feature">
            <div className="about-feature-copy">
                <Typography component="h3" variant="subtitle2" className="about-feature-title">
                    {feature.title}
                </Typography>
                <Typography component="p" variant="body2" className="about-feature-description">
                    {feature.description}
                </Typography>
            </div>
            <Typography component="p" variant="caption" className="about-feature-access">
                <span className="about-feature-access-label">How to get there:</span> {feature.access}
            </Typography>
        </li>
    );
}

export function AboutDialog({ onClose }: { onClose?: () => void }) {
    return (
        <AppDialog
            open
            onClose={onClose}
            dir="ltr"
            title="About Worship Leader"
            maxWidth="lg"
            fullWidth
            className="about-dialog"
            contentClassName="about-dialog-content"
            actions={
                <Button color="primary" variant="contained" onClick={onClose}>
                    Close
                </Button>
            }
        >
            <div className="about-page">
                <section className="about-hero">
                    <div className="about-hero-mark" aria-hidden="true">
                        <Icon.Logo />
                    </div>
                    <div className="about-hero-copy">
                        <Typography component="p" variant="overline" className="about-hero-eyebrow">
                            App guide
                        </Typography>
                        <Typography component="p" variant="body1" className="about-hero-lead">
                            Worship Leader is a songbook, chord chart, set planner, presenter and Player app. Start on the Song list, open a song for lyrics,
                            chords, sheet music and recordings, and use the navigation to reach Sets, Tuner, Settings and this About guide. Everything in this
                            popup is in the app; nothing here is a separate download.
                        </Typography>
                        <Typography component="p" variant="caption" className="about-hero-note">
                            This page is in English only for now. Feature locations use &gt; for each step.
                        </Typography>
                    </div>
                </section>

                <section className="about-section about-section-new" aria-labelledby="about-new-heading">
                    <div className="about-section-heading">
                        <div>
                            <Typography component="h2" variant="h6" id="about-new-heading" className="about-section-title">
                                New since the previous version
                            </Typography>
                            <Typography component="p" variant="body2" className="about-section-intro">
                                High level features on this branch compared with the main branch. It lists what you can now do rather than internal changes or
                                bug fixes.
                            </Typography>
                        </div>
                        <span className="about-section-badge">{NEW_FEATURES.length} additions</span>
                    </div>
                    <ul className="about-feature-list about-new-list">
                        {NEW_FEATURES.map((feature) => (
                            <FeatureItem key={feature.title} feature={feature} />
                        ))}
                    </ul>
                </section>

                {ABOUT_SECTIONS.map((section) => (
                    <section key={section.title} className="about-section" aria-labelledby={`about-${section.title.replace(/\s+/g, '-').toLowerCase()}`}>
                        <div className="about-section-heading">
                            <div>
                                <Typography
                                    component="h2"
                                    variant="h6"
                                    id={`about-${section.title.replace(/\s+/g, '-').toLowerCase()}`}
                                    className="about-section-title"
                                >
                                    {section.title}
                                </Typography>
                                {section.intro ? (
                                    <Typography component="p" variant="body2" className="about-section-intro">
                                        {section.intro}
                                    </Typography>
                                ) : null}
                            </div>
                        </div>
                        <ul className="about-feature-list">
                            {section.features.map((feature) => (
                                <FeatureItem key={feature.title} feature={feature} />
                            ))}
                        </ul>
                    </section>
                ))}

                <Typography component="p" variant="caption" className="about-footer-note">
                    Made for worship teams. If a feature is hard to find or the wording does not match what you see, email Contact from Settings and it will get
                    fixed.
                </Typography>
            </div>
        </AppDialog>
    );
}
