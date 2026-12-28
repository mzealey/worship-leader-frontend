import { t } from '@lingui/core/macro';
import {
    Button,
    CircularProgress,
    IconButton,
    List,
    ListItem,
    ListItemButton,
    ListItemIcon,
    ListItemText,
    NativeSelect,
    Tab,
    Tabs,
    Typography,
} from '@mui/material';
import clsx from 'clsx';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { can_do_worker } from '../abc2svg';
import { AppDialog } from '../component/app-dialog';
import { ImageButton } from '../component/basic';
import { PresenterView } from '../component/presenter-view';
import { SheetMusicDisplay } from '../component/score';
import { SearchArea } from '../component/search-area';
import { SongList } from '../component/song-list';
import { CapoChange, ChordSelect } from '../component/songinfo-chords';
import { PrintCapoDisplay, SongTopInfoSection } from '../component/songinfo-sidebar';
import { SongXMLDisplay } from '../component/songxml';
import { Theme } from '../component/theme';
import { DB, on_db_change } from '../db';
import type { PresentationCommon } from '../dual-present';
import { DEBUG_PRESENTATION, get_presentation, useCast } from '../dual-present';
import { lang_name } from '../i18n';
import { song_slide_title } from '../i18n/messages';
import { presentation_css_vars } from '../presentation-style';

import { usePagePadding } from '../page-padding';
import { SET_DB } from '../set-db';
import type { SetSwitcher } from '../set-switcher';
import { useSetting } from '../settings-store';
import type { Song, SongShortData } from '../song';
import { get_text_title } from '../song-utils';
import { get_song_slides } from '../songxml-util';
import type { TransposeDetails } from '../transpose-details';
import { useDialog } from '../use-dialog';
import { is_rtl, is_vertical_lang, scroll_to } from '../util';
import { ChordSheet } from './chord-sheet';
import * as Icon from './icons';
import { Link } from './router-link';

export const DialogPresent = ({ enter_single_presentor_mode, onClose }: { enter_single_presentor_mode: () => void; onClose?: () => void }) => {
    const [presentation, setPresentation] = useState<PresentationCommon | undefined>(undefined);
    const { closed, handleClose } = useDialog(onClose);

    useEffect(() => {
        get_presentation().then((presentation) => setPresentation(presentation));
    }, []);

    return (
        <AppDialog open={!closed} onClose={handleClose} title={t`Choose presentation device`} actions={<Button onClick={handleClose}>{t`Cancel`}</Button>}>
            <List>
                <ListItem divider disablePadding>
                    <ListItemButton
                        onClick={() => {
                            handleClose();
                            enter_single_presentor_mode();
                        }}
                    >
                        <ListItemIcon>
                            <Icon.PresentFullScreen />
                        </ListItemIcon>
                        <ListItemText primary={t`This monitor`} />
                    </ListItemButton>
                </ListItem>
                {presentation ? (
                    <>
                        <ListItem divider disablePadding>
                            <ListItemButton
                                onClick={() => {
                                    handleClose();
                                    presentation.enter_cast_mode();
                                }}
                            >
                                <ListItemIcon>
                                    <Icon.PresentCast />
                                </ListItemIcon>
                                <ListItemText primary={t`Second monitor or wireless screen`} />
                            </ListItemButton>
                        </ListItem>
                        <ListItem divider disablePadding>
                            <ListItemButton
                                onClick={() => {
                                    handleClose();
                                    presentation.enter_external_window_mode();
                                }}
                            >
                                <ListItemIcon>
                                    <Icon.Present />
                                </ListItemIcon>
                                <ListItemText primary={t`External window`} />
                            </ListItemButton>
                        </ListItem>
                    </>
                ) : null}
            </List>
        </AppDialog>
    );
};

export const SongRefreshBtn = ({ onClick }: { onClick: () => void }) => {
    const [db_type, setDbType] = useState<string | undefined>(undefined);

    useEffect(() => {
        const watcher = on_db_change.subscribe(() => {
            DB.then((db) => setDbType(db.type()));
        });
        DB.then((db) => setDbType(db.type()));

        return () => {
            watcher.unsubscribe();
        };
    }, []);

    if (db_type !== 'offline') return null;

    return (
        <ImageButton onClick={onClick} icon={Icon.ReloadSong}>
            {t`Refresh Song`}
        </ImageButton>
    );
};

export const SongPresentBtn = ({
    show_dialog,
    enter_single_presentor_mode,
    auto_present = false,
    song_ready = false,
    data_help_target,
}: {
    show_dialog: () => void;
    enter_single_presentor_mode: () => void;
    auto_present?: boolean;
    song_ready?: boolean;
    data_help_target?: string;
}) => {
    const cast_active = useCast((state) => state.active);
    const cast_available = useCast((state) => state.available);
    const [presentation, setPresentation] = useState<PresentationCommon | undefined>(undefined);
    const auto_present_done = useRef(false);

    useEffect(() => {
        get_presentation().then((presentation) => setPresentation(presentation));
    }, []);

    const toggle_cast = useCallback(() => {
        if (presentation && presentation.is_casting()) presentation.exit_cast_mode();
        else if (cast_available || DEBUG_PRESENTATION) show_dialog();
        else enter_single_presentor_mode();
    }, [presentation, cast_available, show_dialog, enter_single_presentor_mode]);

    useEffect(() => {
        if (!auto_present || !song_ready || !presentation || auto_present_done.current) return;
        auto_present_done.current = true;
        toggle_cast();
    }, [auto_present, song_ready, presentation, toggle_cast]);

    return (
        <ImageButton
            onClick={toggle_cast}
            icon={cast_active ? Icon.ExitPresent : Icon.Present}
            variant={cast_active ? 'contained' : 'text'}
            color={cast_active ? 'primary' : undefined}
            iconColor={cast_active ? 'inherit' : cast_available ? 'primary' : 'inherit'}
            data-help-target={data_help_target}
        >
            {t`Present`}
        </ImageButton>
    );
};

export const SetPrevNext = ({ song_id: _song_id, set_switcher }: { song_id: number; set_switcher?: SetSwitcher }) => {
    const [title, setTitle] = useState('');

    useEffect(() => {
        if (set_switcher) {
            SET_DB.get_set_title(set_switcher.set_id).then((title) => setTitle(title));
        }
    }, [set_switcher]);

    if (!set_switcher) return null;

    const position = set_switcher.position();
    return (
        <div className="set-prev-next">
            <div className="set-prev-next-btn" style={{ visibility: set_switcher.can_prev() ? 'visible' : 'hidden' }}>
                <IconButton
                    nativeButton={false}
                    color="primary"
                    size="small"
                    component={Link}
                    to={`/song/${set_switcher.move(-1)}/${set_switcher.set_id}`}
                    aria-label={t`Previous`}
                    title={t`Previous`}
                >
                    <Icon.Prev />
                </IconButton>
            </div>

            <div className="set-prev-next-title">
                <Typography component="h6" variant="inherit">
                    {t`Set`}: {title} {position > -1 && ` (${position + 1})`}
                </Typography>
            </div>

            <div className="set-prev-next-btn" style={{ visibility: set_switcher.can_next() ? 'visible' : 'hidden' }}>
                <IconButton
                    nativeButton={false}
                    color="primary"
                    size="small"
                    component={Link}
                    to={`/song/${set_switcher.move(1)}/${set_switcher.set_id}`}
                    aria-label={t`Next`}
                    title={t`Next`}
                >
                    <Icon.Next />
                </IconButton>
            </div>
        </div>
    );
};

interface PresentationMoverProps {
    set_switcher?: SetSwitcher;
    exit_single_presentor_mode?: () => void;
    onPrevSection?: () => void;
    onNextSection?: () => void;
}

const PresentationMover: React.FC<PresentationMoverProps> = ({
    set_switcher,
    exit_single_presentor_mode,
    onPrevSection,
    onNextSection,
}: PresentationMoverProps) => {
    useEffect(() => {
        document.documentElement.classList.add('presentation-active');
        return () => document.documentElement.classList.remove('presentation-active');
    }, []);

    return (
        <Fragment>
            {onPrevSection ? (
                <IconButton onClick={onPrevSection} className="presentation-mover-btn pos-left" aria-label={t`Previous`}>
                    <Icon.Prev />
                </IconButton>
            ) : set_switcher && set_switcher.can_prev() ? (
                <IconButton
                    nativeButton={false}
                    component={Link}
                    to={`/song/${set_switcher.move(-1)}/${set_switcher.set_id}`}
                    className="presentation-mover-btn pos-left"
                    aria-label={t`Previous`}
                >
                    <Icon.Prev />
                </IconButton>
            ) : null}
            {onNextSection ? (
                <IconButton onClick={onNextSection} className="presentation-mover-btn pos-right" aria-label={t`Next`}>
                    <Icon.Next />
                </IconButton>
            ) : set_switcher && set_switcher.can_next() ? (
                <IconButton
                    nativeButton={false}
                    component={Link}
                    to={`/song/${set_switcher.move(1)}/${set_switcher.set_id}`}
                    className="presentation-mover-btn pos-right"
                    aria-label={t`Next`}
                >
                    <Icon.Next />
                </IconButton>
            ) : null}
            {exit_single_presentor_mode ? (
                <IconButton onClick={exit_single_presentor_mode} className="presentation-mover-btn pos-bottom" aria-label={t`Close`}>
                    <Icon.Close />
                </IconButton>
            ) : null}
        </Fragment>
    );
};

export const SongPageSidebar = ({ active_song_id }: { active_song_id: number }) => {
    const verticalPagePadding = usePagePadding((state) => state.bottom + state.top);
    const [sidebar, setSidebar] = useState<HTMLDivElement | null>(null);
    const set_sidebar = useCallback((e: HTMLDivElement | null) => setSidebar(e), []);

    return (
        <div id="sidebar" className="songinfo-sidebar" style={{ height: `calc(100vh - ${verticalPagePadding}px)` }}>
            <SearchArea thin />

            <div className="songinfo-sidebar-scroll-wrap">
                <div ref={set_sidebar} className="songinfo-sidebar-scroll">
                    <SongList active_song_id={active_song_id} container={sidebar} />
                </div>
            </div>
        </div>
    );
};

interface MouseHiderProps {
    children: React.ReactNode;
    className?: string;
}

const MouseHider = ({ children, className }: MouseHiderProps) => {
    const [hide_mouse, setHideMouse] = useState(false);
    const last_mouse_move = useRef<number>(0);

    const on_mouse_move = () => {
        last_mouse_move.current = Date.now();
        if (hide_mouse) {
            setHideMouse(false);
        }
    };

    useEffect(() => {
        last_mouse_move.current = Date.now();

        const hide_cursor_interval = window.setInterval(() => {
            // Hide the mouse after a certain time of no movement. Some devices such as apple don't do this automatically
            if (Date.now() - last_mouse_move.current > 200 && !hide_mouse) setHideMouse(true);
        }, 1000);

        return () => {
            window.clearInterval(hide_cursor_interval);
        };
    }, [hide_mouse]);

    // TODO: make this apply to songxml too ?
    return (
        <div className={className} style={{ cursor: hide_mouse ? 'none !important' : '' }} onMouseMove={on_mouse_move}>
            {children}
        </div>
    );
};

interface SongsDisplayProps {
    song?: Song;
    in_presentation?: boolean;
    related_songs?: SongShortData[];
    song_loading?: boolean;
    transpose?: TransposeDetails;
    is_printing?: boolean;
    set_switcher?: SetSwitcher;
    set_id?: number;
    update_item_refs: (name: string, e: HTMLElement | null) => void;
    exit_single_presentor_mode?: () => void;
    set_presentation_area?: (e: HTMLDivElement | null) => void;
    children?: React.ReactNode;
}
export const SongsDisplay = ({
    song,
    in_presentation,
    related_songs,
    song_loading,
    transpose,
    is_printing,
    set_switcher,
    set_id: _set_id,
    update_item_refs,
    exit_single_presentor_mode,
    set_presentation_area,
    children,
}: SongsDisplayProps) => {
    const [setting_sidebyside] = useSetting('sidebyside');
    const [observe_copyright] = useSetting('observe-copyright');
    const [show_chords_in_presentation] = useSetting('show-chords-in-presentation');
    const [show_verses_separately] = useSetting('show-verses-separately');
    const [presentation_position] = useSetting('presentation-position');
    const [presentation_background_color] = useSetting('presentation-background-color');
    const [presentation_background_image] = useSetting('presentation-background-image');
    const [presentation_background_type] = useSetting('presentation-background-type');
    const [presentation_background_image_brightness] = useSetting('presentation-background-image-brightness');
    const [presentation_background_image_blur] = useSetting('presentation-background-image-blur');
    const [presentation_max_lines] = useSetting('presentation-max-lines');
    const [presentation_show_part_title] = useSetting('presentation-show-part-title');
    const [presentation_text_color] = useSetting('presentation-text-color');
    const [presentation_text_shadow] = useSetting('presentation-text-shadow');
    const [presentation_font_size] = useSetting('presentation-font-size');
    const [display_chords] = useSetting('display-chords');
    const [show_chord_sheet] = useSetting('show-chord-sheet');
    const [chord_color] = useSetting('chord-color');
    const [use_h_notation] = useSetting('use-h-notation');
    const [use_solfege] = useSetting('use-solfege');
    const [auto_scroll_speed] = useSetting('auto-scroll-speed');
    const [sec_id, setSecId] = useState<number | undefined>(undefined);
    const [sec_song, setSecSong] = useState<Song | null>(null);
    const [prefer_score, setPreferScore] = useState<number>(0);
    const [section_index, setSectionIndex] = useState<number>(0);
    const [auto_scroll_active, setAutoScrollActive] = useState<boolean>(false);
    const [score_controls_target, setScoreControlsTarget] = useState<HTMLDivElement | null>(null);
    const display_ref = useRef<HTMLDivElement>(null);
    const is_vertical = !!(song && is_vertical_lang(song.lang));

    const max_lines = Number.isFinite(presentation_max_lines) ? presentation_max_lines : 0;
    const use_slides = !!(in_presentation && song && show_verses_separately);
    const slides = useMemo(() => (use_slides && song ? get_song_slides(song.songxml, max_lines) : []), [use_slides, song, max_lines]);
    const active_section_index = slides.length ? Math.min(section_index, slides.length - 1) : 0;
    const active_slide = slides[active_section_index];
    const display_song = useMemo(
        () => (use_slides && slides.length > 1 && song && active_slide ? { ...song, songxml: active_slide.songxml } : song),
        [use_slides, slides.length, active_slide, song],
    );

    const toggle_auto_scroll = useCallback(() => {
        setAutoScrollActive((active) => !active);
    }, []);

    useEffect(() => {
        setSectionIndex(0);
    }, [song?.id, show_verses_separately, max_lines, presentation_show_part_title]);

    useEffect(() => {
        setAutoScrollActive(false);
    }, [song?.id, song?.songxml]);

    useEffect(() => {
        if (in_presentation || is_printing) setAutoScrollActive(false);
    }, [in_presentation, is_printing]);

    useEffect(() => {
        if (!auto_scroll_active || in_presentation) return;
        let frame = 0;
        let last_time: number | undefined;
        let elapsed_time = 0;
        let start_scroll = 0;
        let expected_scroll = 0;
        let cancelled = false;
        const speed = Number.isFinite(auto_scroll_speed) && auto_scroll_speed > 0 ? auto_scroll_speed : 10;
        const root = document.documentElement;
        const horizontal_scroller = is_vertical
            ? (display_ref.current?.querySelector<HTMLElement>('.presentation-area .songxml.vertical-lr-scroll') ?? null)
            : null;
        const horizontal = !!horizontal_scroller;
        const scroll_target: HTMLElement = horizontal_scroller ?? root;
        const get_scroll = () => (horizontal ? scroll_target.scrollLeft : root.scrollTop);
        const set_scroll = (position: number) => {
            if (horizontal) scroll_target.scrollLeft = position;
            else root.scrollTop = position;
        };
        const get_max_scroll = () =>
            horizontal ? Math.max(0, scroll_target.scrollWidth - scroll_target.clientWidth) : Math.max(0, root.scrollHeight - window.innerHeight);
        const stop_for_manual_scroll = () => setAutoScrollActive(false);

        const step = (timestamp: number) => {
            if (cancelled) return;
            const max_scroll = get_max_scroll();
            if (last_time === undefined) {
                last_time = timestamp;
                start_scroll = get_scroll();
                expected_scroll = start_scroll;
                if (start_scroll >= max_scroll - 0.5) {
                    setAutoScrollActive(false);
                    return;
                }
            } else {
                elapsed_time += Math.min(0.1, Math.max(0, (timestamp - last_time) / 1000));
                last_time = timestamp;
                // Compute the absolute position instead of adding per-frame
                // deltas: browsers quantise scroll positions and accumulating
                // rounded increments makes slower speeds crawl and faster ones jump.
                const next_scroll = Math.min(max_scroll, start_scroll + speed * elapsed_time);
                expected_scroll = next_scroll;
                set_scroll(next_scroll);
                if (next_scroll >= max_scroll - 0.5) {
                    setAutoScrollActive(false);
                    return;
                }
            }
            if (typeof window.requestAnimationFrame === 'function') frame = window.requestAnimationFrame(step);
        };
        // Any scroll that moves away from the programmatic position means the
        // user (wheel, touch, keyboard or scrollbar) has taken over.
        const handle_scroll = () => {
            if (Math.abs(get_scroll() - expected_scroll) > 2) stop_for_manual_scroll();
        };
        if (horizontal) scroll_target.addEventListener('scroll', handle_scroll, { passive: true });
        else window.addEventListener('scroll', handle_scroll, { passive: true });
        window.addEventListener('wheel', stop_for_manual_scroll, { passive: true });
        window.addEventListener('touchmove', stop_for_manual_scroll, { passive: true });
        if (typeof window.requestAnimationFrame === 'function') frame = window.requestAnimationFrame(step);
        return () => {
            cancelled = true;
            if (horizontal) scroll_target.removeEventListener('scroll', handle_scroll);
            else window.removeEventListener('scroll', handle_scroll);
            window.removeEventListener('wheel', stop_for_manual_scroll);
            window.removeEventListener('touchmove', stop_for_manual_scroll);
            if (frame && typeof window.cancelAnimationFrame === 'function') window.cancelAnimationFrame(frame);
        };
    }, [auto_scroll_active, auto_scroll_speed, in_presentation, is_vertical]);

    // Some helper functions...
    const abc_file = () => (song ? song.files || [] : []).find((file: Song['files'][number]) => file.type == 'abccache');
    const has_score = () => !!abc_file();
    const is_copyright_restrict = !!(observe_copyright && song?.copyright_restricted);
    const is_show_score = useCallback(() => {
        const abc = (song ? song.files || [] : []).find((file) => file.type == 'abccache');
        return !!abc && !!prefer_score && can_do_worker();
    }, [song, prefer_score]);
    const use_sidebyside = useCallback(() => setting_sidebyside && !is_show_score(), [setting_sidebyside, is_show_score]);

    const update_sec_display = useCallback((newSecId: number) => {
        console.log('showing sec', newSecId);
        setSecId(newSecId);
        DB.then((db) => db.get_song(newSecId)).then((sec_song) => setSecSong(sec_song));
    }, []);

    useEffect(() => {
        if (song) {
            setSecSong(null);
            setSecId(undefined);
        }
    }, [song]);

    useEffect(() => {
        if (related_songs && use_sidebyside() && related_songs.length) {
            // If we are doing side-by-side ensure that we have a sec_id
            // and that it is in the list of related songs, otherwise reset
            // it to the first one.
            let newSecId = sec_id;
            if (!newSecId || !related_songs.filter((s) => s.id == newSecId).length) newSecId = related_songs[0].id;

            update_sec_display(newSecId);
        }
    }, [related_songs, sec_id, update_sec_display, use_sidebyside]);

    useEffect(() => {
        scroll_to(document.documentElement, 0, 500);
    }, [prefer_score]);

    useEffect(() => {
        if (slides.length <= 1) return;

        const handler = (e: KeyboardEvent) => {
            if (e.altKey) return;
            const target = e.target as HTMLElement | null;
            if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.hasAttribute('contenteditable'))) return;

            if (e.keyCode === 37 && active_section_index > 0) {
                e.preventDefault();
                e.stopPropagation();
                setSectionIndex(active_section_index - 1);
            } else if (e.keyCode === 39 && active_section_index < slides.length - 1) {
                e.preventDefault();
                e.stopPropagation();
                setSectionIndex(active_section_index + 1);
            }
        };
        window.addEventListener('keydown', handler, true);
        return () => window.removeEventListener('keydown', handler, true);
    }, [slides.length, active_section_index]);

    const sec_change = (e: React.ChangeEvent<HTMLSelectElement>) => update_sec_display(parseInt(e.target.value, 10));
    const tab_change = (_event: React.SyntheticEvent, value: number) => setPreferScore(value);

    const show_score = is_show_score();
    const is_rtl_song = song && is_rtl(song.songxml);
    const abc_file_obj = abc_file(); // TODO: In future can change this to a chooser somehow if there are multiple musics

    const setup_chord_boxes = !!song?.songxml && (has_score() || /<chord>/i.test(song.songxml));
    const no_chords = !!(in_presentation && !show_chords_in_presentation);
    const sidebyside_active = !!(related_songs && related_songs.length > 0 && use_sidebyside());
    const show_shared_chord_sheet = !!(
        sidebyside_active &&
        !in_presentation &&
        show_chord_sheet &&
        display_chords &&
        !is_copyright_restrict &&
        song &&
        /<chord>/i.test(song.songxml)
    );

    const presentation_area_style = in_presentation
        ? (presentation_css_vars({
              background_color: presentation_background_type === 'image' ? 'transparent' : presentation_background_color,
              text_color: presentation_text_color,
              background_image: presentation_background_type === 'image' ? presentation_background_image : '',
              background_image_brightness: presentation_background_image_brightness,
              background_image_blur: presentation_background_image_blur,
              text_shadow: presentation_text_shadow,
              font_size: presentation_font_size,
          }) as CSSProperties)
        : undefined;

    const show_chord_buttons = !!(display_chords && setup_chord_boxes && transpose);
    const show_auto_scroll = !!(song && !in_presentation && !is_printing && !show_score && !is_copyright_restrict);
    const capo_and_chord_controls =
        display_chords || show_auto_scroll || show_score ? (
            <>
                {display_chords ? <PrintCapoDisplay transpose={transpose} /> : null}
                <div className={clsx('song-controls-buttons', show_score && 'with-score-controls')}>
                    {show_chord_buttons ? (
                        <>
                            <div>
                                <CapoChange song_id={song!.id} set_switcher={set_switcher} transpose={transpose} />
                            </div>
                            <div>
                                <ChordSelect set_switcher={set_switcher} song={song} transpose={transpose} />
                            </div>
                        </>
                    ) : null}
                    {show_auto_scroll ? (
                        <div className="song-controls-auto-scroll">
                            <Button
                                size="small"
                                variant={auto_scroll_active ? 'contained' : 'outlined'}
                                startIcon={auto_scroll_active ? <Icon.Pause /> : <Icon.Play />}
                                onClick={toggle_auto_scroll}
                                aria-pressed={auto_scroll_active}
                                data-help-target="song-auto-scroll"
                            >
                                {t`Auto-scroll`}
                            </Button>
                        </div>
                    ) : null}
                    {show_score ? <div className="score-controls-slot" ref={setScoreControlsTarget} /> : null}
                </div>
            </>
        ) : null;

    const primary_song_display = is_copyright_restrict ? (
        <Typography component="b" variant="inherit">
            {t`Unfortunately, due to copyright reasons this song cannot be displayed`}
        </Typography>
    ) : show_score ? (
        <SheetMusicDisplay
            song={display_song}
            transpose={transpose}
            is_printing={is_printing}
            abc_file={abc_file_obj}
            in_presentation={in_presentation}
            controls_target={score_controls_target}
        />
    ) : (
        <SongXMLDisplay
            song={display_song}
            transpose={transpose}
            is_printing={is_printing}
            no_chords={no_chords}
            no_chord_sheet={sidebyside_active}
            in_presentation={in_presentation}
        />
    );

    return (
        <div
            className="song-display"
            ref={(e) => {
                display_ref.current = e;
                update_item_refs('song', e as HTMLElement | null);
            }}
        >
            {song_loading ? (
                <div className="song-display-loading">
                    <CircularProgress />
                </div>
            ) : null}

            <div className={clsx('print-source-note', !(show_score || is_vertical) && 'vertical', is_rtl_song ? 'rtl' : 'ltr')}>
                {t`Printed from https://worshipleaderapp.com`}
            </div>

            <div className={clsx('song-and-details', !song && song_loading && 'loading')}>
                <div className="songs">
                    <div className="song-tabs">
                        {!is_copyright_restrict && has_score() && (
                            <Tabs value={prefer_score} variant="fullWidth" centered textColor="primary" indicatorColor="primary" onChange={tab_change}>
                                <Tab
                                    value={0}
                                    iconPosition="start"
                                    icon={<Icon.SymbolHasChord />}
                                    label={<span className="song-tab-label">{t`Lyrics and Chords`}</span>}
                                />
                                <Tab
                                    value={1}
                                    iconPosition="start"
                                    icon={<Icon.SymbolHasSheet />}
                                    label={<span className="song-tab-label">{t`Sheet Music`}</span>}
                                />
                            </Tabs>
                        )}
                    </div>

                    {sidebyside_active && (show_chord_buttons || show_auto_scroll) ? (
                        <div className="sidebyside-top">
                            {capo_and_chord_controls}
                            {show_shared_chord_sheet && song ? (
                                <ChordSheet
                                    song={song}
                                    transpose={transpose}
                                    chordColor={chord_color}
                                    useHNotation={!!use_h_notation}
                                    useSolfege={use_solfege}
                                />
                            ) : null}
                        </div>
                    ) : null}

                    <div className="flex">
                        <div className="song-controls">
                            <PresenterView song={song!} />

                            {!sidebyside_active ? capo_and_chord_controls : null}

                            {song ? <SongTopInfoSection song={song} /> : null}

                            <div
                                className={clsx(
                                    'presentation-area',
                                    in_presentation && 'presentation-screen',
                                    in_presentation && is_vertical && 'presentation-vertical',
                                    in_presentation && `presentation-position-${presentation_position}`,
                                )}
                                style={presentation_area_style}
                                ref={set_presentation_area}
                            >
                                {in_presentation ? (
                                    <MouseHider className="presentation-screen-wrapper">
                                        <div className="presentation-screen">
                                            <div className="presentation-background" aria-hidden="true" />
                                            <PresentationMover
                                                set_switcher={set_switcher}
                                                exit_single_presentor_mode={exit_single_presentor_mode}
                                                onPrevSection={
                                                    slides.length > 1 && active_section_index > 0 ? () => setSectionIndex(active_section_index - 1) : undefined
                                                }
                                                onNextSection={
                                                    slides.length > 1 && active_section_index < slides.length - 1
                                                        ? () => setSectionIndex(active_section_index + 1)
                                                        : undefined
                                                }
                                            />

                                            <div className="presentation-song-content">
                                                {presentation_show_part_title && active_slide ? (
                                                    <div className="presentation-part-title" data-testid="presentation-part-title">
                                                        {song_slide_title(active_slide)}
                                                    </div>
                                                ) : null}
                                                {primary_song_display}
                                            </div>
                                        </div>
                                    </MouseHider>
                                ) : (
                                    primary_song_display
                                )}
                            </div>
                        </div>

                        {sidebyside_active ? (
                            <div className="sidebyside-panel">
                                <div>
                                    <IconButton
                                        nativeButton={false}
                                        color="primary"
                                        size="small"
                                        component={Link}
                                        to={`/song/${sec_id}`}
                                        onClick={() => setSecId(song!.id)}
                                        title={t`Switch Songs`}
                                        aria-label={t`Switch Songs`}
                                    >
                                        <Icon.SwapSec fontSize="large" />
                                    </IconButton>
                                    <NativeSelect value={sec_id} onChange={sec_change}>
                                        {related_songs.map((song) => (
                                            <option key={song.id} value={song.id}>
                                                {lang_name(song.lang) + ': ' + get_text_title(song)}
                                            </option>
                                        ))}
                                    </NativeSelect>
                                </div>
                                {sec_song ? <SongXMLDisplay song={sec_song} transpose={transpose} no_chords /> : null}
                            </div>
                        ) : null}
                    </div>
                </div>

                {children}
            </div>
        </div>
    );
};

interface ScrollButtonProps extends React.ComponentProps<typeof Button> {
    active: boolean;
    icon: React.ElementType;
    label: string;
}

function ScrollButton({ active, icon: ThisIcon, label, ...props }: ScrollButtonProps) {
    return (
        <Button {...props} className={clsx('scroll-button', active && 'active')}>
            <ThisIcon />
            {active ? label : null}
        </Button>
    );
}

type MobileScrollerProps = {
    update_refs: (callback?: (name: string, e: HTMLElement | null) => void) => void;
};
export const MobileScroller: React.FC<MobileScrollerProps> = ({ update_refs }: MobileScrollerProps) => {
    const [activeComponent, setActiveComponent] = useState<string | undefined>(undefined);
    const [section_refs, setSectionRefs] = useState<Record<string, HTMLElement | null>>({});
    const selfRef = useRef<HTMLDivElement | null>(null);

    const get_bottom = () => {
        if (!selfRef.current) return 0;

        return selfRef.current.offsetTop + selfRef.current.offsetHeight;
    };

    const update_buttons = useCallback(() => {
        const our_pos = document.documentElement.scrollTop + get_bottom();
        let closest: { offset: number; name: string } | undefined;
        for (const name in section_refs) {
            const ref = section_refs[name];
            if (!ref) continue;

            const offset = ref.offsetTop;
            if (our_pos >= offset && (!closest || offset > closest.offset)) closest = { offset, name };
        }

        if (closest && closest.name != activeComponent) setActiveComponent(closest.name);
    }, [section_refs, activeComponent]);

    const update_item_refs = useCallback(
        (name: string, e: HTMLElement | null) => {
            setSectionRefs((prev) => ({ ...prev, [name]: e }));
            update_buttons();
        },
        [update_buttons],
    );

    const scroll_to_section = (name: string) => {
        const ref = section_refs[name];
        if (ref && selfRef.current) scroll_to(document.documentElement, ref.offsetTop - get_bottom(), 400);
    };

    useEffect(() => {
        document.addEventListener('scroll', update_buttons);
        update_refs(update_item_refs);

        return () => {
            document.removeEventListener('scroll', update_buttons);
            update_refs();
        };
    }, [update_buttons, update_refs, update_item_refs]);

    const items = [
        {
            name: 'song',
            label: t`Song`,
            icon: Icon.SymbolHasChord,
        },
        {
            name: 'details',
            label: t`Details`,
            icon: Icon.Details,
        },
        {
            name: 'music',
            label: t`Music`,
            icon: Icon.SymbolHasMP3,
        },
        {
            name: 'videos',
            label: t`Videos`,
            icon: Icon.Video,
        },
    ];

    return (
        <div className="mobile-scroller" ref={selfRef}>
            <div className="mobile-scroller-bar">
                <Theme section="Bottom">
                    <div className="mobile-scroller-buttons">
                        {items
                            .filter((item) => !!section_refs[item.name])
                            .map((item) => (
                                <ScrollButton
                                    key={item.name}
                                    active={activeComponent == item.name}
                                    icon={item.icon}
                                    label={item.label}
                                    onClick={() => scroll_to_section(item.name)}
                                />
                            ))}
                    </div>
                </Theme>
            </div>
            <div className="mobile-scroller-spacer" />
        </div>
    );
};
