import { t } from '@lingui/core/macro';
import { CircularProgress, IconButton, List, ListItem, ListItemButton, ListItemText, Typography } from '@mui/material';
import clsx from 'clsx';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import * as Icon from '../component/icons';
import { Link } from '../component/router-link';
import { SongActions } from '../component/song-actions';
import { SongListLink, TextDirection } from '../component/song-list';
import { useSongSwipeNavigation } from '../component/song-swipe';
import { SongXMLDisplay } from '../component/songxml';
import { TopBar } from '../component/top-bar';
import { DB } from '../db';
import { lang_name } from '../i18n';
import { usePlayerStore } from '../player-store';
import { get_album_image, get_mp3_files, song_has_quality_mp3s } from '../quality-mp3';
import { useFavouriteRecordingId, useRecordingFavouriteStore } from '../recording-favourite-db';
import { useSetting } from '../settings-store';
import type { Song, SongShortData } from '../song';
import { get_adjacent_song_id, type SongNavigationDirection } from '../song-navigation';
import { get_text_title } from '../song-utils';
import { LOCALE_SORT } from '../sort-helpers';
import { useWakeLock } from '../wake-lock';

export interface PlayerSongInfoProps {
    requested_song_id?: number;
    set_id?: number;
}

export const PlayerSongInfo = ({ requested_song_id, set_id }: PlayerSongInfoProps) => {
    const [display_lyrics] = useSetting('display-lyrics');
    const [song, setSong] = useState<Song | undefined>(undefined);
    useWakeLock(display_lyrics && !!song);
    const [related_songs, setRelatedSongs] = useState<SongShortData[]>([]);
    const [song_loading, setSongLoading] = useState<boolean>(true);
    const [show_all_translations, setShowAllTranslations] = useState<boolean>(false);
    const load_request_id_ref = useRef(0);
    const navigate = useNavigate();

    const current_track = usePlayerStore((state) => state.current);
    const playing = usePlayerStore((state) => state.playing);
    const favourite_recording_id = useFavouriteRecordingId(song?.id);

    useEffect(() => {
        if (!requested_song_id) {
            setSong(undefined);
            setSongLoading(false);
            return;
        }
        const request_id = ++load_request_id_ref.current;
        let cancelled = false;
        setSongLoading(true);
        setShowAllTranslations(false);
        (async () => {
            try {
                const db = await DB;
                const loaded = await db.get_song(requested_song_id, true);
                if (cancelled || request_id !== load_request_id_ref.current) return;
                setSong(loaded || undefined);
                setRelatedSongs([]);
                if (!loaded) return;

                const songs = await db.get_songs((loaded.related_songs || []).map((related) => related.id));
                if (cancelled || request_id !== load_request_id_ref.current) return;
                const related: (SongShortData & { _lang_txt?: string })[] = songs as (SongShortData & { _lang_txt?: string })[];
                related.forEach((entry) => (entry._lang_txt = lang_name(entry.lang)));
                related.sort((a, b) => (b.is_original || 0) - (a.is_original || 0) || LOCALE_SORT(a._lang_txt!, b._lang_txt!));
                setRelatedSongs(related);
            } catch (e) {
                if (cancelled || request_id !== load_request_id_ref.current) return;
                console.error('Failed to load song', requested_song_id, e);
                setSong(undefined);
                setRelatedSongs([]);
            } finally {
                if (!cancelled && request_id === load_request_id_ref.current) setSongLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [requested_song_id]);

    const recordings = useMemo(() => (song ? get_mp3_files(song) : []), [song]);
    const album_image = song ? get_album_image(song) : undefined;
    const is_current_song = !!song && current_track?.song.id === song.id;
    const is_playing_this_song = is_current_song && playing;

    const visible_translations = useMemo(() => {
        if (!song) return related_songs;
        if (show_all_translations || related_songs.length <= 2) return related_songs;
        let shown = related_songs.filter((related) => related.is_original || related.lang === song.lang);
        if (!shown.length) shown = [related_songs[0]];
        if (shown.length + 1 >= related_songs.length) return related_songs;
        return shown;
    }, [related_songs, show_all_translations, song]);

    const toggle_translations = useCallback(() => setShowAllTranslations(true), []);

    const play_song = useCallback(() => {
        if (!song) return;
        if (is_current_song) usePlayerStore.getState().togglePlay();
        else void usePlayerStore.getState().playSong(song.id, { set_id });
    }, [song, is_current_song, set_id]);

    const play_recording = useCallback(
        (file_id: number) => {
            if (!song) return;
            if (is_current_song) void usePlayerStore.getState().selectFile(file_id);
            else void usePlayerStore.getState().playSong(song.id, { set_id, file_id });
        },
        [song, is_current_song, set_id],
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
            const target_song_id = get_adjacent_song_id(song.id, set_id, direction);
            if (target_song_id !== undefined) navigate_song(target_song_id);
        },
        [navigate_song, set_id, song],
    );

    const swipe_handlers = useSongSwipeNavigation(
        () => swipe_song(-1),
        () => swipe_song(1),
    );

    const back_to = set_id ? `/set-view/${set_id}` : '/';

    if (song_loading && !song) {
        return (
            <div className="player-songinfo-page">
                <TopBar
                    before={
                        <IconButton nativeButton={false} color="inherit" title={t`Back`} aria-label={t`Back`} component={Link} to={back_to} size="large">
                            <Icon.Back />
                        </IconButton>
                    }
                    title={t`Song`}
                />
                <div className="player-songinfo-loading">
                    <CircularProgress />
                </div>
            </div>
        );
    }

    if (!song) {
        return (
            <div className="player-songinfo-page">
                <TopBar
                    before={
                        <IconButton nativeButton={false} color="inherit" title={t`Back`} aria-label={t`Back`} component={Link} to={back_to} size="large">
                            <Icon.Back />
                        </IconButton>
                    }
                    title={t`Song`}
                />
                <Typography component="p" variant="inherit" sx={{ margin: '1em' }}>
                    {requested_song_id ? `${t`Song not available - connect to internet to try again?`} (i${requested_song_id})` : t`No song selected`}
                </Typography>
            </div>
        );
    }

    const show_more_translations = visible_translations.length !== related_songs.length;

    return (
        <div className="player-songinfo-page" {...swipe_handlers}>
            <TopBar
                noMenu
                documentTitle={song.title}
                before={
                    <IconButton nativeButton={false} color="inherit" title={t`Back`} aria-label={t`Back`} component={Link} to={back_to} size="large">
                        <Icon.Back />
                    </IconButton>
                }
                title={<TextDirection lang={song.lang}>{song.title}</TextDirection>}
            >
                <IconButton
                    color="primary"
                    className="player-songinfo-play"
                    onClick={play_song}
                    title={is_playing_this_song ? t`Pause` : t`Play`}
                    aria-label={is_playing_this_song ? t`Pause` : t`Play`}
                    size="large"
                >
                    {is_playing_this_song ? <Icon.Pause /> : <Icon.Play />}
                </IconButton>
            </TopBar>

            <div className="player-songinfo-content">
                {album_image ? <img className="player-songinfo-album-art" src={album_image.replace(/kapak\//, 'kapak/large/')} alt={t`Album art`} /> : null}

                <SongActions song={song} className="player-songinfo-actions" />

                {display_lyrics ? (
                    <section className="player-songinfo-lyrics">
                        <SongXMLDisplay song={song} no_chords />
                    </section>
                ) : null}

                {related_songs.length > 0 ? (
                    <section className="player-songinfo-translations" aria-label={t`Translations`}>
                        <Typography component="h2" variant="subtitle2" className="player-songinfo-section-title">
                            {t`Translations`}
                        </Typography>
                        <List disablePadding>
                            {visible_translations.map((related, idx) => {
                                const available_in_player = song_has_quality_mp3s(related);
                                const title = `${lang_name(related.lang)}: ${get_text_title(related)}`;
                                if (!available_in_player) {
                                    return (
                                        <ListItem key={related.id} disablePadding className={clsx('player-translation-unavailable', idx % 2 === 0 && 'stripe')}>
                                            <ListItemText primary={<TextDirection lang={related.lang}>{title}</TextDirection>} />
                                        </ListItem>
                                    );
                                }
                                return (
                                    <SongListLink
                                        key={related.id}
                                        withStripe={idx % 2 === 0}
                                        song={related}
                                        prefix={lang_name(related.lang) + ': '}
                                        set_id={set_id}
                                        onPlay={(song) => {
                                            void usePlayerStore.getState().playSong(song.id, set_id ? { set_id } : undefined);
                                        }}
                                    />
                                );
                            })}
                            {show_more_translations ? (
                                <ListItem divider disablePadding>
                                    <ListItemButton onClick={toggle_translations}>
                                        <ListItemText primary={t`Show all ${related_songs.length} translations`} />
                                    </ListItemButton>
                                </ListItem>
                            ) : null}
                        </List>
                    </section>
                ) : null}

                {recordings.length > 0 ? (
                    <section className="player-songinfo-recordings" aria-label={t`Recordings`}>
                        <Typography component="h2" variant="subtitle2" className="player-songinfo-section-title">
                            {t`Recordings`}
                        </Typography>
                        <List dense disablePadding>
                            {recordings.map((file, idx) => {
                                const selected = is_current_song && current_track?.file.id === file.id;
                                const is_favourite = favourite_recording_id === file.id;
                                return (
                                    <ListItem
                                        key={file.id ?? `${file.path}-${idx}`}
                                        disablePadding
                                        divider={idx < recordings.length - 1}
                                        className="player-recording-row"
                                    >
                                        <ListItemButton
                                            selected={selected}
                                            onClick={() => play_recording(file.id)}
                                            className={clsx('player-recording-item', selected && 'selected')}
                                        >
                                            <ListItemText primary={`${t`Recording`} ${idx + 1}`} />
                                            <IconIcon selected={selected} playing={is_playing_this_song} />
                                        </ListItemButton>
                                        <IconButton
                                            size="small"
                                            color="error"
                                            className={clsx('player-recording-favourite', is_favourite && 'active')}
                                            aria-label={t`Favourite recording`}
                                            title={t`Favourite recording`}
                                            aria-pressed={is_favourite}
                                            onClick={(e) => {
                                                e.preventDefault();
                                                e.stopPropagation();
                                                useRecordingFavouriteStore.getState().toggle_favourite(song.id, file.id);
                                            }}
                                        >
                                            {is_favourite ? (
                                                <Icon.SymbolFavourite className="favourite-heart" />
                                            ) : (
                                                <Icon.SymbolNotFavourite className="favourite-heart" />
                                            )}
                                        </IconButton>
                                    </ListItem>
                                );
                            })}
                        </List>
                    </section>
                ) : null}
            </div>
        </div>
    );
};

function IconIcon({ selected, playing }: { selected: boolean; playing: boolean }) {
    if (selected && playing) return <Icon.Pause color="primary" />;
    return <Icon.Play color={selected ? 'primary' : 'inherit'} />;
}
