import { t } from '@lingui/core/macro';
import {
    Avatar,
    CircularProgress,
    IconButton,
    List,
    ListItem,
    ListItemAvatar,
    ListItemButton,
    ListItemSecondaryAction,
    ListItemText,
    Typography,
} from '@mui/material';
import clsx from 'clsx';
import React, { Fragment, lazy, memo, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import unknown_album_icon from '../../img/unknown_album_icon.png';
import { useIsPlayerMode } from '../app-mode';
import { convert_chord_notation } from '../chord-notation-util';
import { DB, on_db_languages_update } from '../db';
import { DBSearch, useSearchStore, useSongListStore } from '../db-search';
import { FAVOURITE_DB, useFavouriteVersion } from '../favourite-db';
import { set_filter_source } from '../filter-sources';
import { useAppLang } from '../i18n';

import { usePlayerStore } from '../player-store';
import { react_get_text } from '../react-get-text';
import { on_resize } from '../resize-watcher';
import { set_search_text } from '../search';
import { useSetting } from '../settings-store';
import type { Album, MaybeLoadedSong, RelatedSong, Song, SongShortData, SongSource } from '../song';
import { get_text_title } from '../song-utils';
import type { UnknownArgs } from '../util';
import { debounce, ensure_visible, is_rtl, is_vertical_lang, scroll_to } from '../util';
import * as Icon from './icons';

const LazyDialogAddToSet = lazy(() => import('../page/add-to-set').then((m) => ({ default: m.DialogAddToSet })));

interface TextDirectionProps extends React.HTMLAttributes<HTMLSpanElement> {
    text?: string;
    lang?: string;
    is_main_block?: boolean;
}

export const TextDirection = ({ text, lang, is_main_block, children, className, ...other_props }: TextDirectionProps) => {
    const dir = is_rtl(text || react_get_text(children)) ? 'rtl' : 'ltr';
    return (
        <span {...other_props} lang={lang} dir={dir} className={clsx(className, { 'vertical-lr vertical-lr-scroll': is_main_block && is_vertical_lang(lang) })}>
            {children}
        </span>
    );
};

interface FavouriteSymbolProps {
    songId: number;
}

const FavouriteSymbol = memo(function FavouriteSymbol({ songId }: FavouriteSymbolProps) {
    useFavouriteVersion();
    const isFavourite = !!FAVOURITE_DB.get_favourite(songId);

    return isFavourite ? <Icon.SymbolFavourite className="song-flag song-flag-favourite" /> : null;
});

interface SongListLinkHeaderProps {
    prefix?: React.ReactNode;
    song: MaybeLoadedSong | RelatedSong;
    children?: React.ReactNode;
    player_mode?: boolean;
}

const SongListLinkHeader = memo(function SongListLinkHeader({ prefix, song, children, player_mode }: SongListLinkHeaderProps) {
    const { appLang } = useAppLang();
    const [display_chords] = useSetting('display-chords');
    const [showKeyInList] = useSetting('show-key-in-list');
    const [use_h_notation] = useSetting('use-h-notation');

    const stopClicks = useCallback((e: React.MouseEvent) => {
        e.stopPropagation();
        e.preventDefault();
    }, []);

    if ('not_loaded' in song && song.not_loaded) {
        return (
            <Fragment>
                <ListItemText
                    primary={
                        <TextDirection lang={appLang}>
                            {t`Song not available - connect to internet to try again?`} (i{song.id})
                        </TextDirection>
                    }
                />
                {children && !player_mode ? (
                    <ListItemSecondaryAction className="song-list-secondary">
                        <span className="song-list-children">{children}</span>
                    </ListItemSecondaryAction>
                ) : null}
            </Fragment>
        );
    }

    const fullSong = song as Song;

    const title = get_text_title(fullSong);
    const whiteSpaceStyle = { whiteSpace: 'nowrap' as const };

    const titleElement = (
        <TextDirection style={whiteSpaceStyle} text={title} lang={fullSong.lang} title={title}>
            {title}
        </TextDirection>
    );

    const fullTitle = prefix ? (
        <span style={whiteSpaceStyle} dir={is_rtl(title) ? 'rtl' : 'ltr'}>
            {prefix}
            {titleElement}
        </span>
    ) : (
        titleElement
    );

    const sec_props = children ? { onClick: stopClicks } : {};

    const key_items: string[] = [];
    if (showKeyInList && !player_mode) {
        if (fullSong.songkey) key_items.push(t`Key` + ': ' + convert_chord_notation(fullSong.songkey, !!use_h_notation));

        if (fullSong.info) {
            const timesig = fullSong.info.find((d) => d.type === 'timesignature');
            if (timesig) key_items.push(timesig.value);

            const tempo = fullSong.info.find((d) => d.type === 'tempo');
            if (tempo) key_items.push(t`Tempo` + ': ' + tempo.value);
        }
    }

    const alts = (fullSong.alternative_titles || []).join(', ');
    return (
        <Fragment>
            <ListItemText
                primary={fullTitle}
                secondary={
                    <Fragment>
                        {alts.length > 0 ? (
                            <TextDirection lang={fullSong.lang} style={{ whiteSpace: 'nowrap' }}>
                                {alts}
                            </TextDirection>
                        ) : null}
                        {key_items.length > 0 && (
                            <Typography component="p" variant="inherit" sx={{ margin: 0 }}>
                                {key_items.join(', ')}
                            </Typography>
                        )}
                    </Fragment>
                }
                slotProps={{ secondary: { color: 'initial' } }}
            />

            {!player_mode || children ? (
                <ListItemSecondaryAction {...sec_props} className="song-list-secondary">
                    {!player_mode ? (
                        <Fragment>
                            <FavouriteSymbol songId={fullSong.id} />
                            {!!fullSong.is_original && <Icon.SymbolOriginal className="song-flag song-flag-original" />}
                            {!!fullSong.has_chord && display_chords ? <Icon.SymbolHasChord className="song-flag song-flag-chord" /> : null}
                            {!!fullSong.has_mp3 && <Icon.SymbolHasMP3 className="song-flag song-flag-mp3" />}
                            {!!fullSong.has_sheet && <Icon.SymbolHasSheet className="song-flag song-flag-sheet" />}
                        </Fragment>
                    ) : null}
                    {children ? <span className="song-list-children">{children}</span> : null}
                </ListItemSecondaryAction>
            ) : null}
        </Fragment>
    );
});

interface SongListLinkProps {
    withStripe?: boolean;
    realRef?: React.Ref<any>;
    prefix?: React.ReactNode;
    song: MaybeLoadedSong | RelatedSong;
    is_active?: boolean;
    children?: React.ReactNode;
    set_id?: number;
    noAddToSet?: boolean;
    onPlay?: (song: MaybeLoadedSong | RelatedSong) => void;
    disablePlay?: boolean;
}

export const SongListLink = memo(
    function SongListLink({ withStripe, realRef, prefix, song, is_active, children, set_id, noAddToSet, onPlay, disablePlay }: SongListLinkProps) {
        const [addToSet, setAddToSet] = useState(false);
        const isPlayer = useIsPlayerMode();

        const handleAddToSet = useCallback(
            (e: React.MouseEvent) => {
                e.preventDefault();
                if (!noAddToSet) setAddToSet(true);
            },
            [noAddToSet],
        );

        const long_press_timer_ref = useRef<number | undefined>(undefined);
        const long_press_start_ref = useRef<{ x: number; y: number } | undefined>(undefined);
        const long_press_triggered_ref = useRef(false);

        const clearLongPress = useCallback(() => {
            if (long_press_timer_ref.current !== undefined) {
                window.clearTimeout(long_press_timer_ref.current);
                long_press_timer_ref.current = undefined;
            }
            long_press_start_ref.current = undefined;
        }, []);

        useEffect(() => clearLongPress, [clearLongPress]);

        const handleTouchStart = useCallback(
            (e: React.TouchEvent) => {
                if (noAddToSet || isPlayer || e.touches.length !== 1) return;
                const touch = e.touches[0];
                clearLongPress();
                long_press_triggered_ref.current = false;
                long_press_start_ref.current = { x: touch.clientX, y: touch.clientY };
                long_press_timer_ref.current = window.setTimeout(() => {
                    long_press_triggered_ref.current = true;
                    setAddToSet(true);
                }, 550);
            },
            [clearLongPress, isPlayer, noAddToSet],
        );

        const handleTouchMove = useCallback(
            (e: React.TouchEvent) => {
                const start = long_press_start_ref.current;
                if (!start || e.touches.length !== 1) return;
                const touch = e.touches[0];
                if (Math.abs(touch.clientX - start.x) > 10 || Math.abs(touch.clientY - start.y) > 10) clearLongPress();
            },
            [clearLongPress],
        );

        const handleTouchEnd = useCallback(
            (e: React.TouchEvent) => {
                clearLongPress();
                if (long_press_triggered_ref.current) {
                    e.preventDefault();
                    window.setTimeout(() => {
                        long_press_triggered_ref.current = false;
                    }, 0);
                }
            },
            [clearLongPress],
        );

        const handleClick = useCallback((e: React.MouseEvent) => {
            if (!long_press_triggered_ref.current) return;
            e.preventDefault();
            e.stopPropagation();
            long_press_triggered_ref.current = false;
        }, []);

        const path = set_id ? `/song/${song.id}/${set_id}` : `/song/${song.id}`;
        const handlePlay = useCallback(
            (e: React.MouseEvent) => {
                e.preventDefault();
                e.stopPropagation();
                if (onPlay) {
                    onPlay(song);
                } else if ('not_loaded' in song && song.not_loaded) {
                    return;
                } else {
                    void usePlayerStore.getState().playFromSearch(song.id);
                }
            },
            [onPlay, song],
        );

        if (isPlayer) {
            return (
                <Fragment>
                    {addToSet ? (
                        <Suspense fallback={null}>
                            <LazyDialogAddToSet song_id={song.id} onClose={() => setAddToSet(false)} />
                        </Suspense>
                    ) : null}
                    <ListItem
                        disablePadding
                        ref={realRef}
                        className={clsx('song-list-item', 'player-song-list-item', withStripe && 'stripe', children && 'with-icons', `songid-${song.id}`)}
                    >
                        <ListItemButton component={Link} to={path} selected={is_active}>
                            <SongListLinkHeader song={song} prefix={prefix} player_mode />
                        </ListItemButton>
                        {!disablePlay ? (
                            <ListItemSecondaryAction className="song-list-secondary player-song-actions">
                                {children ? <span className="song-list-children">{children}</span> : null}
                                <IconButton className="player-play-btn" color="primary" aria-label={t`Play`} title={t`Play`} onClick={handlePlay} size="small">
                                    <Icon.Play />
                                </IconButton>
                            </ListItemSecondaryAction>
                        ) : children ? (
                            <ListItemSecondaryAction className="song-list-secondary player-song-actions">
                                <span className="song-list-children">{children}</span>
                            </ListItemSecondaryAction>
                        ) : null}
                    </ListItem>
                </Fragment>
            );
        }

        return (
            <Fragment>
                {addToSet ? (
                    <Suspense fallback={null}>
                        <LazyDialogAddToSet song_id={song.id} onClose={() => setAddToSet(false)} />
                    </Suspense>
                ) : null}
                <ListItem
                    disablePadding
                    ref={realRef}
                    className={clsx('song-list-item', withStripe && 'stripe', children && 'with-icons', `songid-${song.id}`)}
                    onTouchStart={handleTouchStart}
                    onTouchMove={handleTouchMove}
                    onTouchEnd={handleTouchEnd}
                    onTouchCancel={clearLongPress}
                >
                    <ListItemButton component={Link} to={path} onContextMenu={handleAddToSet} onClick={handleClick} selected={is_active}>
                        <SongListLinkHeader song={song} prefix={prefix}>
                            {children}
                        </SongListLinkHeader>
                    </ListItemButton>
                </ListItem>
            </Fragment>
        );
    },
    (prevProps, nextProps) =>
        prevProps.song.id === nextProps.song.id &&
        prevProps.is_active === nextProps.is_active &&
        prevProps.withStripe === nextProps.withStripe &&
        prevProps.prefix === nextProps.prefix &&
        prevProps.children === nextProps.children &&
        prevProps.set_id === nextProps.set_id &&
        prevProps.noAddToSet === nextProps.noAddToSet &&
        prevProps.onPlay === nextProps.onPlay &&
        prevProps.disablePlay === nextProps.disablePlay,
);

interface AlbumMetaLinkProps {
    meta: Album;
}

function AlbumMetaLink({ meta }: AlbumMetaLinkProps) {
    const onclick = () => set_search_text(`album_id=${meta.id}`);

    return (
        <ListItem disablePadding className="song-list-item song-meta-album">
            <ListItemButton onClick={onclick}>
                <ListItemAvatar>
                    <Avatar src={meta.image_path || unknown_album_icon} />
                </ListItemAvatar>
                <ListItemText primary={<TextDirection lang={meta.lang}>{meta.title}</TextDirection>} />
            </ListItemButton>
        </ListItem>
    );
}

interface SongSourceMetaLinkProps {
    meta: SongSource;
}

function SongSourceMetaLink({ meta }: SongSourceMetaLinkProps) {
    const onclick = () => set_filter_source(meta.id);

    return (
        <ListItem disablePadding className="song-list-item song-meta-source">
            <ListItemButton onClick={onclick}>
                <ListItemText
                    primary={
                        <TextDirection lang={meta.lang}>
                            {meta.name} {meta.abbreviation ? `(${meta.abbreviation})` : null}
                        </TextDirection>
                    }
                />
            </ListItemButton>
        </ListItem>
    );
}

interface MetaLinkProps {
    meta: SongSource | Album;
    withStripe?: boolean;
}

function MetaLink({ meta, ...props }: MetaLinkProps) {
    const Elem = meta._type == 'album' ? AlbumMetaLink : SongSourceMetaLink;
    return <Elem meta={meta as any} {...props} />;
}

interface PagerElemProps {
    current_search?: DBSearch;
    on_change: () => void;
}

export function PagerElem({ current_search, on_change }: PagerElemProps) {
    const pager = useSongListStore((state) => state.pager);

    const pager_prev = () => {
        current_search?.change_page(-1);
        on_change();
    };

    const pager_next = () => {
        current_search?.change_page(1);
        on_change();
    };

    if (!pager || pager.no_results()) return null;

    const first = pager.first();
    const last = pager.last();
    const total = pager.total < 0 ? '...' : pager.total;

    return (
        <div className="pager">
            <IconButton color="primary" style={{ visibility: pager.has_prev() ? 'visible' : 'hidden' }} onClick={pager_prev} aria-label={t`Previous`}>
                <Icon.Prev />
            </IconButton>

            <div className="pager-label">{t`Displaying results ${first} to ${last} of ${total}`}</div>

            <IconButton color="primary" style={{ visibility: pager.has_next() ? 'visible' : 'hidden' }} onClick={pager_next} aria-label={t`Next`}>
                <Icon.Next />
            </IconButton>
        </div>
    );
}

const rerun_search = () => {
    DB.then((db) => {
        const cur_search = useSearchStore.getState().current_search;
        if (cur_search && cur_search.isEqual(db)) return;

        new DBSearch(db).run();
    });
};
useSearchStore.subscribe(rerun_search);
on_db_languages_update.subscribe(rerun_search);
rerun_search();

type ScrollContainer = HTMLElement | Document | null;

export interface SongListProps {
    container?: ScrollContainer;
    active_song_id?: number;
}

export function SongList({ container, active_song_id }: SongListProps) {
    const current_search = useSearchStore((state) => state.current_search);
    const requested_items = useSongListStore((state) => state.requested_items);
    const items = useSongListStore((state) => state.items);

    const [is_loading, setIsLoading] = useState(false);
    const [show_spinner, setShowSpinner] = useState(false);
    const [infinite_scroll, setInfiniteScroll] = useState(false);

    type DebounceArgs = UnknownArgs;

    const infinite_watcher_ref = useRef<[HTMLElement | Document, (...args: DebounceArgs) => void] | null>(null);
    const on_resize_ref = useRef<{ unsubscribe: () => void } | null>(null);
    const spinner_timer_ref = useRef<number | null>(null);
    const watcher_ref = useRef<{ unsubscribe: () => void } | null>(null);
    const songlist_ref = useRef<HTMLUListElement | null>(null);
    const cur_infinite_promise_ref = useRef<Promise<unknown> | null>(null);
    const current_search_ref = useRef(current_search);
    current_search_ref.current = current_search;

    const scroll_to_active_id = useCallback(() => {
        if (!songlist_ref.current || !container) return;

        const active = songlist_ref.current.querySelector(`.songid-${active_song_id}`) as HTMLElement | null;
        if (active) {
            const parent = container === document ? undefined : (container as HTMLElement);
            ensure_visible(active, parent, 500);
        }
    }, [active_song_id, container]);

    const scroll_to_top = useCallback(() => {
        if (container) scroll_to(container === document ? document.documentElement : (container as HTMLElement), 0, 500);
    }, [container]);

    const set_songlist = useCallback((e: HTMLUListElement | null) => {
        songlist_ref.current = e;
    }, []);

    const remove_infinite_watcher = useCallback(() => {
        if (infinite_watcher_ref.current) {
            const [scroll_container, debouncer] = infinite_watcher_ref.current;
            scroll_container.removeEventListener('scroll', debouncer);
            if (on_resize_ref.current) {
                on_resize_ref.current.unsubscribe();
                on_resize_ref.current = null;
            }
            infinite_watcher_ref.current = null;
        }
    }, []);

    const setup_infinite_scroll = useCallback(() => {
        remove_infinite_watcher();
        if (!container) return;

        const generate_debouncer = (e: HTMLElement, get_container_height: () => number) =>
            debounce(
                () => {
                    const scroll_top = e.scrollTop;
                    const bottom_scroll_top = e.scrollHeight - get_container_height();

                    let perc_scroll = scroll_top / bottom_scroll_top;
                    if (!bottom_scroll_top && !scroll_top) perc_scroll = 1;

                    if (!cur_infinite_promise_ref.current && perc_scroll > 0.8 && current_search_ref.current) {
                        const promise = current_search_ref.current.infinite_scroll();
                        if (promise) {
                            cur_infinite_promise_ref.current = promise;
                            promise.finally(() => {
                                cur_infinite_promise_ref.current = null;
                            });
                        }
                    }
                },
                200,
                { leading: true, trailing: true },
            );

        const debouncer =
            container === document
                ? generate_debouncer(document.documentElement, () => window.innerHeight)
                : generate_debouncer(container as HTMLElement, () => (container as HTMLElement).clientHeight);

        const target = container === document ? document : (container as HTMLElement);
        infinite_watcher_ref.current = [target, debouncer];
        target.addEventListener('scroll', debouncer);
        on_resize_ref.current = on_resize(debouncer);
    }, [container, remove_infinite_watcher]);

    const watch_current_search = useCallback(() => {
        if (watcher_ref.current) {
            watcher_ref.current.unsubscribe();
            watcher_ref.current = null;
        }

        if (current_search) {
            watcher_ref.current = current_search.subscribe(({ state, infinite_scroll }: { state: string; infinite_scroll?: boolean }) => {
                const loading = state == 'running';
                setIsLoading(loading);
                setInfiniteScroll(!!infinite_scroll);

                if (loading) {
                    spinner_timer_ref.current = window.setTimeout(() => {
                        setShowSpinner(true);
                        spinner_timer_ref.current = null;
                    }, 100);
                } else if (spinner_timer_ref.current) {
                    window.clearTimeout(spinner_timer_ref.current);
                    spinner_timer_ref.current = null;
                } else {
                    setShowSpinner(false);
                }
            });
        }
    }, [current_search]);

    // Initial mount + current_search change
    useEffect(() => {
        setup_infinite_scroll();
        watch_current_search();

        return () => {
            remove_infinite_watcher();
            if (watcher_ref.current) {
                watcher_ref.current.unsubscribe();
            }
        };
    }, [setup_infinite_scroll, watch_current_search, remove_infinite_watcher]);

    useEffect(() => {
        scroll_to_active_id();
    }, [scroll_to_active_id]);

    const on_first_page = !requested_items?.infinite_scroll || requested_items?.start == 0;

    const loader = (
        <div className="song-list-loader">
            <CircularProgress />
        </div>
    );
    if (show_spinner && !infinite_scroll) return loader;

    return (
        <Fragment>
            <PagerElem current_search={current_search} on_change={scroll_to_top} />

            {!is_loading && on_first_page && items.length == 0 ? (
                <div className="empty-state">
                    <Icon.Search />
                    <Typography component="p" variant="inherit">
                        {t`No results found`}
                    </Typography>
                </div>
            ) : null}
            {(infinite_scroll || !show_spinner) && items.length > 0 ? (
                <List ref={set_songlist} disablePadding>
                    {items.map((item, idx: number) =>
                        '_type' in item ? (
                            <MetaLink withStripe={idx % 2 == 0} key={`${item._type}${item.id}`} meta={item} />
                        ) : (
                            <SongListLink withStripe={idx % 2 == 0} key={item.id} is_active={item.id == active_song_id} song={item as SongShortData} />
                        ),
                    )}
                </List>
            ) : null}

            {show_spinner ? loader : null}

            <PagerElem current_search={current_search} on_change={scroll_to_top} />
        </Fragment>
    );
}
