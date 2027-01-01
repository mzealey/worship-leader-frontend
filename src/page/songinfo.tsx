import { t } from '@lingui/core/macro';
import { IconButton, Typography } from '@mui/material';
import clsx from 'clsx';
import type { ComponentType } from 'react';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { useIsPlayerMode } from '../app-mode';
import { useCanPrint } from '../can-print';
import { AppDialog } from '../component/app-dialog';
import { ImageButton } from '../component/basic';
import { useLastButtonHandler, type LastButtonHandler } from '../component/container';
import * as Icon from '../component/icons';
import { open_edit_song_dialog, open_new_song_dialog } from '../component/new-song-dialog';
import { PresentationOptions } from '../component/presentation-options';
import { Link } from '../component/router-link';
import { TextDirection } from '../component/song-list';
import { useSongSwipeNavigation } from '../component/song-swipe';
import { SongViewOptions } from '../component/song-view-options';
import { DialogPresent, MobileScroller, SetPrevNext, SongPageSidebar, SongPresentBtn, SongRefreshBtn, SongsDisplay } from '../component/songinfo-other';
import { FavouriteButton, SongInfoSide } from '../component/songinfo-sidebar';
import { TopBar } from '../component/top-bar';
import { statusbar } from '../cordova-utils';
import { DB } from '../db';
import { OfflineDBCommon } from '../db/offline-common';
import { song_feedback } from '../feedback';
import { match_media_watcher } from '../globals';
import { lang_name, useAppLang } from '../i18n';
import type { Subscription } from '../observable';

import { usePagePadding } from '../page-padding';
import { persistentStorage } from '../persistent-storage.es5';
import { handlePrint } from '../print-util';
import { send_fake_resize } from '../resize-watcher';
import { on_set_db_update } from '../set-db';
import { SetSwitcher } from '../set-switcher';
import { useSetting } from '../settings-store';
import type { Song, SongShortData } from '../song';
import { get_adjacent_song_id, type SongNavigationDirection } from '../song-navigation';
import { LOCALE_SORT } from '../sort-helpers';
import { TransposeDetails } from '../transpose-details';
import { scroll_to, try_to_run_fn } from '../util';
import { useWakeLock } from '../wake-lock';
import { DialogAddToSet } from './add-to-set';
import { PageCopyTextarea } from './copy';
import { PlayerSongInfo } from './player-songinfo';
import { PageSharer } from './sharer';

const FULL_SCREEN_EVENTS = ['webkitfullscreenchange', 'mozfullscreenchange', 'fullscreenchange', 'MSFullscreenChange'];

// External props that can be passed from outside
export interface PageSongInfoProps {
    requested_song_id?: number;
    set_id?: number;
}

const WorshipSongInfo: ComponentType<PageSongInfoProps> = ({ requested_song_id, set_id }: PageSongInfoProps) => {
    const { appLang } = useAppLang();
    const navigate = useNavigate();
    const location = useLocation();
    const present_on_load = new URLSearchParams(location.search).get('present') === '1';
    const { set: setLastButtonHandler } = useLastButtonHandler();
    const [display_lyrics] = useSetting('display-lyrics');
    const { canPrint } = useCanPrint();
    const verticalPagePadding = usePagePadding((state) => state.bottom + state.top);

    const [hide_sidebar, setHideSidebar] = useState<boolean>(() => persistentStorage.getObj('hide-sidebar', false));
    const [related_songs, setRelatedSongs] = useState<SongShortData[]>([]);
    const [transpose, setTranspose] = useState<TransposeDetails | undefined>(undefined);
    const [song, setSong] = useState<Song | undefined>(undefined);
    const [allow_sidebar, setAllowSidebar] = useState<boolean>(true);
    const [go_to_list_page, setGoToListPage] = useState<boolean>(false);
    const [is_printing, setIsPrinting] = useState<boolean>(false);
    const [in_presentation, setInPresentation] = useState<boolean>(false);
    const [song_loading, setSongLoading] = useState<boolean>(true);
    const [set_switcher, setSetSwitcher] = useState<SetSwitcher | undefined>(undefined);
    useWakeLock(display_lyrics && !!song);
    const [show_scroller, setShowScroller] = useState<boolean>(false);
    const [show_copy, setShowCopy] = useState<boolean>(false);
    const [show_present, setShowPresent] = useState<boolean>(false);
    const [show_view_options, setShowViewOptions] = useState<boolean>(false);
    const [show_presentation_options, setShowPresentationOptions] = useState<boolean>(false);
    const [share_link, setShareLink] = useState<string | undefined>(undefined);
    const [add_to_set, setAddToSet] = useState<boolean>(false);

    type MatchMediaSubscription = (MediaQueryList & { unsubscribe?: () => void }) | undefined;

    const presentation_area_ref = useRef<HTMLDivElement | null>(null);
    const last_print_id_ref = useRef<number | null>(null);
    const print_watcher_ref = useRef<MatchMediaSubscription>(undefined);
    const set_watcher_ref = useRef<Subscription | null>(null);
    const sidebar_watcher_ref = useRef<MatchMediaSubscription>(undefined);
    const scroller_watcher_ref = useRef<MatchMediaSubscription>(undefined);
    const update_item_refs_ref = useRef<((name: string, element: HTMLElement | null) => void) | undefined>(undefined);
    const load_request_id_ref = useRef(0);
    const in_presentation_ref = useRef(in_presentation);

    useEffect(() => {
        in_presentation_ref.current = in_presentation;
    }, [in_presentation]);

    const transposePayload = useMemo(() => {
        if (!transpose) return undefined;
        return {
            keyName: String(transpose.keyName ?? ''),
            capo: transpose.capo ?? 0,
        };
    }, [transpose]);

    const add_button_handler: LastButtonHandler = useMemo(
        () => ({
            icon: Icon.EditSong,
            title: () => t`Correct Song`,
            onClick: () => {
                if (song) open_edit_song_dialog(song);
            },
        }),
        [song],
    );

    const exit_button_handler: LastButtonHandler = useMemo(
        () => ({
            icon: Icon.ExitSet,
            title: () => t`Exit Set`,
            to: `/song/${requested_song_id}`,
        }),
        [requested_song_id],
    );

    const navigate_song = useCallback(
        (target_song_id: number) => {
            navigate(set_id !== undefined ? `/song/${target_song_id}/${set_id}` : `/song/${target_song_id}`);
        },
        [navigate, set_id],
    );

    const swipe_song = useCallback(
        (direction: SongNavigationDirection) => {
            if (!song) return;
            const target_song_id = get_adjacent_song_id(song.id, set_id, direction, set_switcher);
            if (target_song_id !== undefined) navigate_song(target_song_id);
        },
        [navigate_song, set_id, set_switcher, song],
    );

    const swipe_handlers = useSongSwipeNavigation(
        () => swipe_song(-1),
        () => swipe_song(1),
    );

    // Should we do a redirect to the list page if we are not showing the sidebar?
    const on_filter_change = useCallback(() => {
        if (!allow_sidebar) setGoToListPage(true);
    }, [allow_sidebar]);

    const onprinthandler = useCallback(() => {
        // Is probably called multiple times per print request and we don't know
        // how many sheets it output anyway so just send 1 per song id.
        if (song && song.id && last_print_id_ref.current != song.id) {
            last_print_id_ref.current = song.id;
            song_feedback('print', song.id);
        }
    }, [song]);

    const onprinthandler_ref = useRef(onprinthandler);
    onprinthandler_ref.current = onprinthandler;
    const legacy_onprinthandler = useCallback(() => onprinthandler_ref.current(), []);

    const setup_track_prints = useCallback(() => {
        // Track song prints. From https://www.tjvantoll.com/2012/06/15/detecting-print-requests-with-javascript/
        print_watcher_ref.current = match_media_watcher('print', (mql: MediaQueryList) => {
            if (mql.matches) {
                // before print
                onprinthandler_ref.current();
            } else {
                // after print — restore the non-print view
                setIsPrinting(false);
            }
        });

        if (!print_watcher_ref.current && window.onbeforeprint)
            // legacy patch
            window.onbeforeprint = legacy_onprinthandler;
    }, [legacy_onprinthandler]);

    // Trigger a print from the button on the page
    const _do_print = useCallback(() => {
        handlePrint(onprinthandler, undefined, () => setIsPrinting(false));
    }, [onprinthandler]);

    const do_print = useCallback(() => {
        setIsPrinting(true);
        // Wait for React to commit the DOM with is_printing=true (needed for
        // SheetMusicDisplay to render at 1000px print width) before blocking
        // the main thread with the synchronous window.print() call
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                _do_print();
            });
        });
    }, [_do_print]);

    const enter_single_presentor_mode = useCallback(() => {
        scroll_to(document.documentElement, 0, 500);
        setInPresentation(true);
        presentation_area_ref.current?.focus();
        if (song) {
            song_feedback('present', song.id);
        }

        // Try to get fullscreen through all browser prefixes
        try_to_run_fn(presentation_area_ref.current, [
            'requestFullscreen',
            'webkitRequestFullscreen',
            'webkitRequestFullScreen',
            'mozRequestFullScreen',
            'msRequestFullscreen',
        ]);
        statusbar('hide');
    }, [song]);

    const exit_single_presentor_mode = useCallback(() => {
        statusbar('show');

        // exit the full screen mode whatever called us (chrome 71+ throw error per https://github.com/jpilfold/ngx-image-viewer/issues/23)
        if (document.fullscreenElement || document.mozFullScreenElement || document.webkitFullscreenElement || document.msFullscreenElement)
            try_to_run_fn(document, ['exitFullscreen', 'webkitExitFullscreen', 'webkitCancelFullScreen', 'mozCancelFullScreen', 'msExitFullscreen']);
        setInPresentation(false);
    }, []);

    const handle_fullscreen_change = useCallback(() => {
        const fullscreenElement =
            document.fullscreenElement || document.mozFullScreenElement || document.webkitFullscreenElement || document.msFullscreenElement;
        if (!fullscreenElement) exit_single_presentor_mode();
    }, [exit_single_presentor_mode]);

    const presentor_key_event = useCallback(
        (e: KeyboardEvent) => {
            const target = e.target as HTMLElement | null;
            const is_input = !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.hasAttribute('contenteditable'));
            if (!is_input && !e.altKey && set_switcher && e.keyCode == 37) {
                // left
                e.preventDefault();
                navigate(`/song/${set_switcher.move(-1)}/${set_switcher.set_id}`);
                presentation_area_ref.current?.focus();
            } else if (!is_input && !e.altKey && set_switcher && e.keyCode == 39) {
                // right
                e.preventDefault();
                navigate(`/song/${set_switcher.move(1)}/${set_switcher.set_id}`);
                presentation_area_ref.current?.focus();
            } else if (e.keyCode == 122) {
                // F11
                if (in_presentation) exit_single_presentor_mode();
                else enter_single_presentor_mode();
                e.preventDefault();
            } else if (in_presentation && e.keyCode == 27) {
                // escape
                e.preventDefault();
                exit_single_presentor_mode();
            }
        },
        [set_switcher, in_presentation, exit_single_presentor_mode, enter_single_presentor_mode, navigate],
    );

    const update_set_switcher = useCallback(
        (newSong: Song | undefined = song) => {
            if (set_id !== undefined && newSong) setSetSwitcher(new SetSwitcher(set_id, newSong.id));
            else setSetSwitcher(undefined);
        },
        [song, set_id],
    );

    const new_song = useCallback(
        (newSong?: Song | null) => {
            console.log('new_song', newSong);
            setTranspose(undefined);
            update_set_switcher(newSong ?? undefined);

            if (newSong) setTranspose(new TransposeDetails(newSong, set_id));
        },
        [set_id, update_set_switcher],
    );

    const load_song = useCallback(async (song_id: number) => {
        const request_id = ++load_request_id_ref.current;
        console.log('loading song', song_id);
        setSongLoading(true);
        try {
            const db = await DB;
            const song = await db.get_song(song_id, true);
            if (request_id !== load_request_id_ref.current) return;

            song_feedback('view', song_id);
            if (in_presentation_ref.current) song_feedback('present', song_id);
            setSong(song || undefined);
            setRelatedSongs([]);

            scroll_to(document.documentElement, 0, 500);
            if (presentation_area_ref.current) scroll_to(presentation_area_ref.current, 0, 500); // for presentation mode

            if (!song) {
                setRelatedSongs([]);
                return;
            }

            const _songs = await db.get_songs((song.related_songs || []).map((s) => s.id));
            if (request_id !== load_request_id_ref.current) return;
            const songs: (SongShortData & { _lang_txt?: string })[] = _songs;

            // Sort according to language names but with original at the top
            songs.forEach((res) => (res._lang_txt = lang_name(res.lang)));
            songs.sort((a, b) => (b.is_original || 0) - (a.is_original || 0) || LOCALE_SORT(a._lang_txt!, b._lang_txt!));

            setRelatedSongs(songs);
        } catch (e) {
            if (request_id !== load_request_id_ref.current) return;
            console.error('Failed to load song', song_id, e);
            setSong(undefined);
            setRelatedSongs([]);
        } finally {
            if (request_id === load_request_id_ref.current) setSongLoading(false);
        }
    }, []);

    const refresh_song = useCallback(async () => {
        if (requested_song_id) {
            const db = await DB;

            if (db instanceof OfflineDBCommon) await db.refresh_song_from_db(requested_song_id);
            await load_song(requested_song_id);
        }
    }, [requested_song_id, load_song]);

    const toggle_sidebar = useCallback(() => {
        const new_hide_sidebar = !hide_sidebar;
        setHideSidebar(new_hide_sidebar);
        persistentStorage.setObj('hide-sidebar', new_hide_sidebar);

        // Toggle a SongXML/SheetMusic component refresh, probably by sending a fake resize event
        send_fake_resize();
    }, [hide_sidebar]);

    const fullscreen_handler_ref = useRef(handle_fullscreen_change);
    fullscreen_handler_ref.current = handle_fullscreen_change;
    const key_event_ref = useRef(presentor_key_event);
    key_event_ref.current = presentor_key_event;
    const update_set_switcher_ref = useRef(update_set_switcher);
    update_set_switcher_ref.current = update_set_switcher;

    useEffect(() => {
        // Set up a media query watcher that kills sidebar DOM whenever window gets smaller than the breakpoint that it gets hidden
        sidebar_watcher_ref.current = match_media_watcher('(max-width: 899.95px)', (e) => setAllowSidebar(!e.matches));
        scroller_watcher_ref.current = match_media_watcher('(max-width: 599.95px)', (e) => setShowScroller(e.matches));

        // Escape is not passed in chrome at least when exiting full screen mode so we need to catch it here
        const fullscreen_handler = () => fullscreen_handler_ref.current();
        const key_handler = (e: KeyboardEvent) => key_event_ref.current(e);
        FULL_SCREEN_EVENTS.map((e) => document.addEventListener(e, fullscreen_handler));
        document.body.addEventListener('keydown', key_handler);

        set_watcher_ref.current = on_set_db_update.subscribe(() => {
            // TODO: is there some way of identifying if there was a change to the one we are displaying?
            update_set_switcher_ref.current();
        });

        return () => {
            setLastButtonHandler(undefined);
            set_watcher_ref.current?.unsubscribe();
            set_watcher_ref.current = null;
            document.body.removeEventListener('keydown', key_handler);
            FULL_SCREEN_EVENTS.forEach((eventName) => document.removeEventListener(eventName, fullscreen_handler));
            sidebar_watcher_ref.current?.unsubscribe?.();
            scroller_watcher_ref.current?.unsubscribe?.();
            sidebar_watcher_ref.current = undefined;
            scroller_watcher_ref.current = undefined;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        setup_track_prints();
        return () => {
            print_watcher_ref.current?.unsubscribe?.();
            print_watcher_ref.current = undefined;
        };
    }, [setup_track_prints]);

    useEffect(() => {
        setLastButtonHandler(set_id ? exit_button_handler : add_button_handler);
    }, [set_id, exit_button_handler, add_button_handler, setLastButtonHandler]);

    useEffect(() => {
        new_song(song);
    }, [set_id, new_song, song]);

    useEffect(() => {
        if (!requested_song_id) return;
        load_song(requested_song_id);
        const request_ref = load_request_id_ref;
        return () => {
            // Invalidate any in-flight request when the song changes or the page unmounts.
            request_ref.current++;
        };
    }, [requested_song_id, load_song]);

    const set_presentation_area = (e: HTMLDivElement | null) => {
        presentation_area_ref.current = e;
    };
    const show_add_to_set = () => setAddToSet(true);
    const do_show_copy = () => setShowCopy(true);
    const do_show_edit = () => {
        if (song) open_edit_song_dialog(song);
    };
    const show_new = () => open_new_song_dialog();
    const do_show_present = () => setShowPresent(true);
    const show_share = () => {
        if (song) setShareLink(`song.html?song_id=${song.id}`);
    };

    const dummy = () => {};

    if (go_to_list_page) return <Navigate to="/" />;

    let title;
    if (!song_loading) {
        if (song) title = song.title;
        else if (requested_song_id)
            // not found - perhaps was removed from the db but more likely user
            // is offline and using offlinedb that doesn't have this language
            // in it
            title = t`Song not available - connect to internet to try again?` + ` (i${requested_song_id})`;
    }

    const show_sidebar = !hide_sidebar && allow_sidebar;
    let song_display;
    if (song)
        song_display = (
            <SongInfoSide
                related_songs={related_songs}
                song={song}
                on_filter_change={on_filter_change}
                update_item_refs={update_item_refs_ref.current || dummy}
            />
        );

    if (display_lyrics)
        song_display = (
            <SongsDisplay
                song={song}
                in_presentation={in_presentation}
                related_songs={related_songs}
                song_loading={song_loading}
                transpose={transpose}
                is_printing={is_printing}
                set_switcher={set_switcher}
                set_id={set_id}
                update_item_refs={update_item_refs_ref.current || dummy}
                exit_single_presentor_mode={exit_single_presentor_mode}
                set_presentation_area={set_presentation_area}
            >
                {song_display}
            </SongsDisplay>
        );

    return (
        <Fragment>
            {show_sidebar && song ? <SongPageSidebar active_song_id={song.id} /> : null}

            <div
                className={clsx('songinfo-page', show_sidebar && 'with-sidebar', set_switcher && 'with-set-nav')}
                style={{ minHeight: `calc(100vh - ${verticalPagePadding}px)` }}
                {...swipe_handlers}
            >
                <div className="songinfo-print-title">
                    <Typography component="h4" variant="inherit">
                        <TextDirection lang={song ? song.lang : appLang}>{title}</TextDirection>
                    </Typography>
                    {song && song.alternative_titles && song.alternative_titles.length > 0 ? (
                        <Typography component="h6" variant="inherit">
                            <TextDirection lang={song.lang}>{song.alternative_titles.join(', ')}</TextDirection>
                        </Typography>
                    ) : null}
                </div>

                <TopBar
                    className={clsx(show_sidebar && 'topbar-with-sidebar')}
                    documentTitle={title}
                    before={
                        allow_sidebar ? (
                            <IconButton
                                onClick={toggle_sidebar}
                                title={hide_sidebar ? t`Show Sidebar` : t`Hide Sidebar`}
                                aria-label={hide_sidebar ? t`Show Sidebar` : t`Hide Sidebar`}
                                color="primary"
                            >
                                {hide_sidebar ? <Icon.ListShow /> : <Icon.ListHide />}
                            </IconButton>
                        ) : (
                            <IconButton nativeButton={false} color="primary" title={t`Back`} aria-label={t`Back`} component={Link} to="/">
                                <Icon.Back />
                            </IconButton>
                        )
                    }
                    title={<TextDirection lang={song ? song.lang : appLang}>{title}</TextDirection>}
                    menuOnly={
                        <Fragment>
                            {display_lyrics && canPrint ? (
                                <ImageButton key="print" icon={Icon.Print} onClick={do_print}>
                                    {t`Print`}
                                </ImageButton>
                            ) : null}

                            {display_lyrics ? (
                                <ImageButton key="copy" icon={Icon.Copy} onClick={do_show_copy}>
                                    {t`Copy Song`}
                                </ImageButton>
                            ) : null}

                            {display_lyrics ? (
                                <ImageButton key="correct" icon={Icon.EditSong} onClick={do_show_edit} data-help-target="song-correct">
                                    {t`Correct Song`}
                                </ImageButton>
                            ) : null}
                            {display_lyrics ? (
                                <ImageButton key="new" icon={Icon.NewSong} onClick={show_new} data-help-target="song-new">
                                    {t`Submit New Song`}
                                </ImageButton>
                            ) : null}

                            <ImageButton
                                key="presentation-options"
                                onClick={() => setShowPresentationOptions((show) => !show)}
                                icon={Icon.PresentCast}
                                aria-expanded={show_presentation_options}
                                aria-controls="presentation-options-dialog"
                            >
                                {t`Presentation Options`}
                            </ImageButton>

                            <SongRefreshBtn key="refresh" onClick={refresh_song} />
                        </Fragment>
                    }
                    menuSections={[
                        ['favourite', 'set-toggle', 'share', 'present', 'print'],
                        ['copy', 'correct', 'refresh', 'new'],
                        ['view-options', 'presentation-options'],
                    ]}
                >
                    <FavouriteButton key="favourite" song={song} dataHelpTarget="song-favourite" />

                    {set_id ? (
                        <ImageButton key="set-toggle" component={Link} to={`/song/${requested_song_id}`} icon={Icon.ExitSet}>
                            {t`Exit Set`}
                        </ImageButton>
                    ) : (
                        <ImageButton key="set-toggle" onClick={show_add_to_set} icon={Icon.AddToSet} data-help-target="song-add-to-set">
                            {t`Add to Set`}
                        </ImageButton>
                    )}

                    {display_lyrics ? (
                        <SongPresentBtn
                            key="present"
                            show_dialog={do_show_present}
                            enter_single_presentor_mode={enter_single_presentor_mode}
                            auto_present={present_on_load}
                            song_ready={!!song && !song_loading}
                            data_help_target="song-present"
                        />
                    ) : null}

                    <ImageButton key="share" onClick={show_share} icon={Icon.Share} data-help-target="song-share">
                        {t`Share`}
                    </ImageButton>

                    <ImageButton
                        key="view-options"
                        onClick={() => setShowViewOptions((show) => !show)}
                        icon={Icon.Tune}
                        aria-expanded={show_view_options}
                        aria-controls="song-view-options"
                        data-help-target="song-view-options"
                    >
                        {t`View Options`}
                    </ImageButton>
                </TopBar>

                <SongViewOptions open={show_view_options} onClose={() => setShowViewOptions(false)} />

                {show_scroller ? <MobileScroller update_refs={(fn) => (update_item_refs_ref.current = fn ?? undefined)} /> : null}

                {add_to_set && song ? <DialogAddToSet transpose={transposePayload} song_id={song.id} onClose={() => setAddToSet(false)} /> : null}
                {show_present ? <DialogPresent enter_single_presentor_mode={enter_single_presentor_mode} onClose={() => setShowPresent(false)} /> : null}
                {show_presentation_options ? (
                    <AppDialog
                        id="presentation-options-dialog"
                        open
                        onClose={() => setShowPresentationOptions(false)}
                        title={t`Presentation Options`}
                        maxWidth="sm"
                        fullWidth
                        contentClassName="presentation-options-dialog-content"
                    >
                        <PresentationOptions />
                    </AppDialog>
                ) : null}
                {share_link ? (
                    <PageSharer
                        url={share_link}
                        title={t`How do you want to share this?`}
                        subject={t`A song from Worship Leader`}
                        onClose={(did_share) => {
                            if (did_share && song) song_feedback('share', song.id);
                            setShareLink(undefined);
                        }}
                    />
                ) : null}
                {show_copy && song ? <PageCopyTextarea song={song} onClose={() => setShowCopy(false)} /> : null}

                {song && set_id ? <SetPrevNext song_id={song.id} set_switcher={set_switcher} /> : null}

                {!song && requested_song_id && !song_loading ? (
                    <Typography component="p" variant="inherit" sx={{ fontWeight: 'bold', margin: '1em 0' }}>
                        {t`Song not available - connect to internet to try again?`} (i{requested_song_id})
                    </Typography>
                ) : null}

                {song_display}
            </div>
        </Fragment>
    );
};

export const PageSongInfo: ComponentType<PageSongInfoProps> = (props: PageSongInfoProps) => {
    const is_player = useIsPlayerMode();
    if (is_player) return <PlayerSongInfo {...props} />;
    return <WorshipSongInfo {...props} />;
};
