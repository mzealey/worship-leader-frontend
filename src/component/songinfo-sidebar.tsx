import { t } from '@lingui/core/macro';
import { Button, ButtonBase, IconButton, List, ListItem, ListItemButton, ListItemText, Link as MuiLink, Typography } from '@mui/material';
import type { SvgIconProps } from '@mui/material/SvgIcon';
import clsx from 'clsx';
import type { ComponentType, ReactNode, SyntheticEvent } from 'react';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { convert_chord_notation } from '../chord-notation-util';
import { AudioPlayer } from '../component/audio-player';
import { DropDownIcon, ImageButton } from '../component/basic';
import { TagsSection } from '../component/tags-section';
import { eventSocket } from '../event-socket';
import { FAVOURITE_DB, useFavouriteVersion } from '../favourite-db';
import { file_feedback, song_feedback } from '../feedback';
import { try_window_open_download } from '../file-download-utils';
import { set_filter_source } from '../filter-sources';
import { API_HOST } from '../globals';
import { lang_name, song_info_label } from '../i18n';
import type { Subscription } from '../observable';

import { persistentStorage } from '../persistent-storage.es5';
import { set_search_text } from '../search';
import { useSetting } from '../settings-store';
import { maybe_convert_solfege } from '../solfege-util';
import type { AlbumSong, Song, SongShortData } from '../song';
import { type SongFile } from '../song';
import type { TransposeDetails } from '../transpose-details';
import { get_youtube_id } from '../util';
import * as Icon from './icons';
import { ScriptureReferences } from './scripture-references';
import { SongListLink, TextDirection } from './song-list';
import { open_youtube_video } from './youtube-player';

const rating_event = eventSocket.add_queue('rating', 500);

type AudioSectionItem = {
    file: SongFile;
    song: Song;
};

type SheetMusicItem = AudioSectionItem & { dl_href: string };

type VideoSectionItem = AudioSectionItem & { youtube_id: string };

type SongInfoEntry = {
    type: string;
    value: string;
};

interface InfoLineProps {
    label: string;
    children: ReactNode;
}

function InfoLine({ label, children }: InfoLineProps) {
    return (
        <div className="sidebar-info-line">
            <span className="info-label">{label}</span>: {children}
        </div>
    );
}

export const PrintCapoDisplay = ({ transpose }: { transpose?: TransposeDetails | null }) => {
    const [use_h_notation] = useSetting('use-h-notation');
    const [capo, setCapo] = useState(0);
    const [key, setKey] = useState<TransposeDetails['key'] | undefined>(undefined);
    const [is_minor, setIsMinor] = useState(false);
    const watcherRef = useRef<Subscription | null>(null);

    const transpose_updated = useCallback(() => {
        setCapo(transpose ? transpose.capo : 0);
        setKey(transpose ? transpose.key : undefined);
        setIsMinor(!!(transpose ? transpose.is_minor : 0));
    }, [transpose]);

    useEffect(() => {
        watcherRef.current?.unsubscribe();
        if (transpose) {
            watcherRef.current = transpose.subscribe(transpose_updated);
        } else {
            watcherRef.current = null;
        }
        transpose_updated();

        return () => {
            watcherRef.current?.unsubscribe();
            watcherRef.current = null;
        };
    }, [transpose, transpose_updated]);

    return (
        <div className="print-capo">
            {capo > 0 && <InfoLine label={t`Capo`}>{capo}</InfoLine>}
            {key ? (
                <InfoLine label={t`Key`}>
                    {convert_chord_notation(maybe_convert_solfege(key.name), !!use_h_notation)}
                    {is_minor ? 'm' : ''}
                </InfoLine>
            ) : null}
        </div>
    );
};

const TopImage = ({ img }: { img?: string }) => {
    const [show_img, setShowImg] = useState(false);

    useEffect(() => {
        setShowImg(false);
    }, [img]);

    const show_img_handler = () => setShowImg(true);

    const horiz_margin = 18,
        vert_margin = 18;
    const viewBox = [-horiz_margin, -vert_margin, 2 * horiz_margin + Icon._logo_width, 2 * vert_margin + Icon._logo_height].join(' ');

    // TODO: kapak/large
    return (
        <Fragment>
            {img ? (
                <img
                    className={clsx('sidebar-top-image', !show_img && 'top-image-hidden')}
                    src={img.replace(/kapak\//, 'kapak/large/')}
                    onLoad={show_img_handler}
                    alt=""
                />
            ) : null}
            {!show_img && <Icon.Logo viewBox={viewBox} className="sidebar-top-image sidebar-logo-image" />}
        </Fragment>
    );
};

interface SidebarHeaderProps {
    section: string;
    title?: string;
    partialDisplay?: boolean;
    oneLine?: boolean;
    noPrint?: boolean;
    count?: number;
    icon?: ComponentType<SvgIconProps>;
    dataHelpTarget?: string;
    children: ReactNode;
}

const SidebarHeader = ({
    section,
    title,
    partialDisplay = false,
    oneLine = false,
    noPrint = false,
    count,
    icon: HeaderIcon,
    dataHelpTarget,
    children,
}: SidebarHeaderProps) => {
    const [collapsed, setCollapsed] = useState(false);

    useEffect(() => {
        setCollapsed(!!persistentStorage.getObj<boolean>('collapsed-' + section, false));
    }, [section]);

    const set_collapse = (collapsed: boolean) => {
        persistentStorage.setObj('collapsed-' + section, collapsed);
        setCollapsed(collapsed);
    };

    const toggle_collapse = () => set_collapse(!collapsed);

    const titleText = title || undefined;

    // TODO: In most cases only need to render children if not collapsed
    return (
        <div className={clsx('sidebar-header', noPrint && 'no-print')} title={titleText} data-help-target={dataHelpTarget}>
            <IconButton
                className={clsx('sidebar-header-toggle', oneLine ? 'one-line' : 'two-line')}
                onClick={toggle_collapse}
                aria-label={titleText}
                aria-expanded={!collapsed}
                size="small"
            >
                <DropDownIcon collapsed={collapsed} />
            </IconButton>

            {titleText ? (
                <ButtonBase component="h3" className="sidebar-header-title" onClick={toggle_collapse} aria-expanded={!collapsed}>
                    {HeaderIcon ? <HeaderIcon color="primary" /> : null}
                    {titleText}
                    {collapsed && count ? ` (${count})` : null}
                </ButtonBase>
            ) : null}
            {!collapsed || partialDisplay ? (
                <div className={clsx('sidebar-header-content', oneLine && 'one-line', collapsed && partialDisplay && 'partial-collapsed')}>{children}</div>
            ) : null}
        </div>
    );
};

function AlbumEntry({ lang, album_song, on_filter_change }: { lang: string; album_song: AlbumSong; on_filter_change: () => void }) {
    const img = album_song.album.image_path;

    let entry = (
        <div className="sidebar-album-row">
            {img ? (
                <div className="sidebar-album-img-wrap">
                    <img className="sidebar-album-img" alt={t`Albums`} src={img} />
                </div>
            ) : null}
            <div className="sidebar-album-text">
                <TextDirection lang={lang}>
                    {album_song.album.title} {album_song.track ? ` (${t`Track`} ${album_song.track})` : null}
                </TextDirection>
            </div>
        </div>
    );

    if (album_song.album.purchase_path)
        entry = (
            <MuiLink target="_blank" rel="noopener noreferrer" href={album_song.album.purchase_path} className="sidebar-album-link">
                {entry}
            </MuiLink>
        );
    else
        entry = (
            <MuiLink
                component="button"
                type="button"
                onClick={() => {
                    set_search_text(`album_id=${album_song.album.id}`);
                    on_filter_change();
                }}
                className="sidebar-album-link"
            >
                {entry}
            </MuiLink>
        );

    return entry;
}

const AlbumSection = ({ song, on_filter_change }: { song: Song; on_filter_change: () => void }) => {
    const albums = song.albums || [];
    return (
        <SidebarHeader section="albums" title={t`Albums`} count={albums.length} noPrint>
            {albums.map((album_song, idx) => (
                <AlbumEntry key={idx} album_song={album_song} lang={song.lang} on_filter_change={on_filter_change} />
            ))}
        </SidebarHeader>
    );
};

const AudioSectionEntries = ({ items }: { items: AudioSectionItem[] }) => {
    return (
        <Fragment>
            {items.map((v) => (
                <AudioPlayer key={v.file.id ?? `${v.file.type}-${v.song.id}`} {...v} />
            ))}
        </Fragment>
    );
};

const SheetMusicSection = ({ items }: { items: SheetMusicItem[] }) => {
    return items.map((v) => (
        <Button
            key={v.file.id ?? `${v.file.type}-${v.song.id}`}
            size="small"
            className="sidebar-media-button"
            startIcon={<Icon.Download />}
            onClick={() => {
                file_feedback('download', v.song.id, v.file.id);
                song_feedback('download', v.song.id);
                try_window_open_download(v.dl_href);
            }}
        >
            {t`Download`}
        </Button>
    ));
};

const VideoSection = ({ items }: { items: VideoSectionItem[] }) => {
    return items.map((v) => (
        <Button
            key={v.file.id ?? `${v.file.type}-${v.song.id}`}
            size="small"
            className="sidebar-media-button"
            title={t`Youtube`}
            startIcon={<Icon.Video />}
            onClick={() => {
                song_feedback('download', v.song.id);
                open_youtube_video(v.song, v.file, v.youtube_id);
            }}
        >
            {t`Youtube`}
        </Button>
    ));
};

export const SongTopInfoSection = ({ song }: { song: Song }) => {
    return (
        <div id="song-info-top">
            {((song.info || []) as SongInfoEntry[])
                .filter((d) => d.type == 'tempo' || d.type == 'timesignature') // these go in the top section
                .map((d, i) => (
                    <InfoLine key={i} label={song_info_label(d.type)}>
                        <TextDirection lang={song.lang}>{d.value}</TextDirection>
                    </InfoLine>
                ))}
        </div>
    );
};

export const FavouriteButton = ({ song, compact, dataHelpTarget }: { song?: Song; compact?: boolean; dataHelpTarget?: string }) => {
    const favourite_version = useFavouriteVersion();
    const [is_favourite, setIsFavourite] = useState(false);

    useEffect(() => {
        if (song) {
            setIsFavourite(FAVOURITE_DB.get_favourite(song.id));
        }
    }, [song, favourite_version]);

    if (!song) return null;

    const toggle_favourite = () => {
        FAVOURITE_DB.set_favourite(song.id, !FAVOURITE_DB.get_favourite(song.id));
        setIsFavourite(FAVOURITE_DB.get_favourite(song.id));
        song_feedback('favourite', song.id);
    };

    if (compact) {
        return (
            <IconButton
                size="small"
                color="error"
                className={clsx('favourite-button-compact', is_favourite && 'active')}
                onClick={toggle_favourite}
                aria-label={t`My Favourite`}
                title={t`My Favourite`}
                aria-pressed={is_favourite}
                data-help-target={dataHelpTarget}
            >
                {is_favourite ? <Icon.SymbolFavourite className="favourite-heart" /> : <Icon.SymbolNotFavourite className="favourite-heart" />}
            </IconButton>
        );
    }

    return (
        <ImageButton
            iconColor="error"
            className="favourite-button"
            icon={is_favourite ? Icon.SymbolFavourite : Icon.SymbolNotFavourite}
            onClick={toggle_favourite}
            data-help-target={dataHelpTarget}
        >
            {t`My Favourite`}
        </ImageButton>
    );
};

const RatingSection = ({ song }: { song: Song }) => {
    const [my_rating, setMyRating] = useState(0);
    const [preview_rating, setPreviewRating] = useState<number | null>(null);

    useEffect(() => {
        setMyRating(FAVOURITE_DB.get_rating(song.id));
    }, [song]);

    const rating_update = (_event: SyntheticEvent<Element, Event> | null, new_rating: number | null) => {
        if (new_rating == null) return;
        const song_id = song.id;
        FAVOURITE_DB.set_rating(song_id, new_rating);
        rating_event([song_id, new_rating], song_id);
        setMyRating(new_rating);
    };

    const get_label_text = (value: number) => `${value} ${value === 1 ? t`Star` : t`Stars`}`;
    const displayed_rating = preview_rating ?? my_rating;

    return (
        <div className="rating-section">
            <div className="rating-inner">
                <span className="rating-label">{t`Rating`}</span>
                <div className="rating-stars-wrap">
                    <div className="rating-stars" role="radiogroup" aria-label={t`Rating`} onMouseLeave={() => setPreviewRating(null)}>
                        {[1, 2, 3, 4, 5].map((value) => {
                            const label = get_label_text(value);
                            return (
                                <button
                                    key={value}
                                    type="button"
                                    role="radio"
                                    aria-checked={my_rating === value}
                                    aria-label={label}
                                    title={label}
                                    className={clsx('rating-star', value <= displayed_rating && 'filled')}
                                    onMouseEnter={() => setPreviewRating(value)}
                                    onFocus={() => setPreviewRating(value)}
                                    onBlur={() => setPreviewRating(null)}
                                    onClick={() => rating_update(null, value)}
                                >
                                    {value <= displayed_rating ? <Icon.SymbolStar /> : <Icon.SymbolStarBorder />}
                                </button>
                            );
                        })}
                    </div>
                    {song.rating > 0 ? <span className="rating-average">({song.rating / 10})</span> : null}
                </div>
            </div>
        </div>
    );
};
const SongInfoSection = ({ song, on_filter_change }: { song: Song; on_filter_change: () => void }) => {
    const info_render = useMemo(() => {
        const entries: ReactNode[] = [];

        (song.sources || [])
            // Don't include random sources that are not proper songbooks
            .filter((source) => source.number || source.abbreviation)
            .forEach((source, idx) => {
                entries.push(
                    <InfoLine key={`s${idx}`} label={t`Source`}>
                        <TextDirection lang={song.lang}>
                            <MuiLink
                                component="button"
                                type="button"
                                className="search-link"
                                onClick={() => {
                                    set_filter_source(source.id);
                                    on_filter_change();
                                }}
                            >
                                {source.name}
                            </MuiLink>{' '}
                            {source.number}
                        </TextDirection>
                    </InfoLine>,
                );
            });

        ((song.info || []) as SongInfoEntry[])
            .filter((d) => d.type != 'tempo' && d.type != 'timesignature')
            .forEach((d, idx) => {
                let value: ReactNode = <TextDirection lang={song.lang}>{d.value}</TextDirection>;

                if (d.type === 'sref') {
                    value = (
                        <TextDirection lang={song.lang}>
                            <ScriptureReferences value={d.value} />
                        </TextDirection>
                    );
                }

                // In certain types add it as a link to search for this
                if (['words', 'music', 'wordsandmusic', 'translator', 'arrangedby'].includes(d.type)) {
                    value = (
                        <MuiLink
                            component="button"
                            type="button"
                            className="search-link"
                            onClick={() => {
                                set_search_text(d.value);
                                on_filter_change();
                            }}
                        >
                            {value}
                        </MuiLink>
                    );
                }

                entries.push(
                    <InfoLine key={`i${idx}`} label={song_info_label(d.type)}>
                        {value}
                    </InfoLine>,
                );
            });

        return entries;
    }, [on_filter_change, song]);

    return (
        <SidebarHeader section="song-info" title={t`Details`} partialDisplay>
            <div>
                {info_render}
                {song.year ? <InfoLine label={t`Year written`}>{song.year}</InfoLine> : null}
                {song.lang ? <InfoLine label={t`Language`}>{lang_name(song.lang)}</InfoLine> : null}
            </div>
        </SidebarHeader>
    );
};

const RelatedSongs = ({ related_songs, lang }: { related_songs: SongShortData[]; lang: string }) => {
    const [display_all, setDisplayAll] = useState(false);

    useEffect(() => {
        setDisplayAll(false);
    }, [related_songs]);

    const songs = related_songs;
    const count = songs.length;

    // Mask with a clickbox when we have loads of related songs
    let display_songs = songs;
    if (!display_all && songs.length > 2) {
        display_songs = songs.filter((s) => s.is_original || s.lang == lang);
        if (!display_songs.length) display_songs = [songs[0]];
    }

    // If there is only one item not displayed then don't bother with showing the box
    if (display_songs.length + 1 >= songs.length) display_songs = songs;

    return (
        <SidebarHeader section="translations" title={t`Translations`} count={songs.length} noPrint>
            <List disablePadding>
                {display_songs.map((song, idx) => (
                    <SongListLink withStripe={idx % 2 == 0} key={song.id} song={song} prefix={lang_name(song.lang) + ': '} />
                ))}
                {display_songs.length != songs.length && (
                    <ListItem divider disablePadding>
                        <ListItemButton onClick={() => setDisplayAll(true)}>
                            <ListItemText primary={t`Show all ${count} translations`} />
                        </ListItemButton>
                    </ListItem>
                )}
            </List>
        </SidebarHeader>
    );
};

export const SongInfoSide = ({
    update_item_refs,
    related_songs,
    song,
    on_filter_change,
}: {
    update_item_refs: (name: string, e: HTMLElement | null) => void;
    related_songs: SongShortData[];
    song?: Song;
    on_filter_change: () => void;
}) => {
    const [observe_copyright] = useSetting('observe-copyright');

    if (!song) return null;

    const links_done: Record<string, true> = {};
    const sections: {
        'mp3-instrumentals': AudioSectionItem[];
        'mp3-words': AudioSectionItem[];
        'sheet-music': SheetMusicItem[];
        videos: VideoSectionItem[];
    } = {
        'mp3-instrumentals': [],
        'mp3-words': [],
        'sheet-music': [],
        videos: [],
    };

    const change_domain = (path?: string) => (path || '').replace(/^https?:\/\/songs.(yasamkilisesi|worshipleaderapp).com/i, API_HOST);

    (song.files || []).forEach((d) => {
        // In 99% of cases, replace the file path with whatever our main host
        // is set to to allow using cdn to work around network restrictions.
        // For web (esp http/2) this should also speed up content fetching as
        // not required to negotiate a new connection.
        d.path = change_domain(d.path);

        const data: AudioSectionItem = { file: d, song };
        if (d.type == 'mp3' || d.type == 'promomp3' || d.type == 'instmp3' || d.type == 'backmp3') {
            // Don't display MP3 player on copyright restricted songs to avoid
            // getting blocked from the store
            if (observe_copyright && song.copyright_restricted) return;

            sections[d.type == 'instmp3' ? 'mp3-instrumentals' : 'mp3-words'].push(data);
        } else if (d.type == 'sheetpdf') {
            if (!d.download_path || d.download_path != 'none') {
                const dl_href = change_domain(d.download_path || d.path);

                if (dl_href in links_done) return;
                links_done[dl_href] = true;
                sections['sheet-music'].push({ ...data, dl_href });
            }
        } else if (d.type == 'video') {
            const youtube_id = get_youtube_id(d);
            if (youtube_id) sections.videos.push({ ...data, youtube_id });
        }
    });

    const img = (song.albums || []).map((a) => a.album.image_path).filter((img) => !!img)[0];

    return (
        <div id="song-right" className="songinfo-side-panel" data-help-target="song-details" ref={(e: HTMLDivElement) => update_item_refs('details', e)}>
            <TopImage img={img} />

            <div className="songinfo-side-title">
                <Typography component="h5" variant="inherit">
                    <TextDirection lang={song.lang}>{song.title}</TextDirection>
                </Typography>

                {song.alternative_titles && song.alternative_titles.length > 0 ? (
                    <Typography component="h6" variant="inherit">
                        <TextDirection lang={song.lang}>{song.alternative_titles.join(', ')}</TextDirection>
                    </Typography>
                ) : null}
            </div>

            {related_songs && related_songs.length > 0 ? <RelatedSongs lang={song.lang} related_songs={related_songs} /> : null}

            <SongInfoSection song={song} on_filter_change={on_filter_change} />

            <RatingSection song={song} />

            {song.tags.length > 0 && (
                <SidebarHeader section="tags" title={t`Tags`} count={song.tags.length} noPrint>
                    <TagsSection tags={song.tags} on_filter_change={on_filter_change} />
                </SidebarHeader>
            )}

            {(song.albums || []).length > 0 && <AlbumSection song={song} on_filter_change={on_filter_change} />}

            {sections['mp3-words'].length + sections['mp3-instrumentals'].length > 0 && <div ref={(e: HTMLDivElement) => update_item_refs('music', e)} />}

            {sections['mp3-words'].length > 0 && (
                <SidebarHeader
                    section="mp3"
                    noPrint
                    title={t`Song Recordings`}
                    icon={Icon.SymbolHasMP3}
                    count={sections['mp3-words'].length}
                    dataHelpTarget="song-recordings"
                >
                    <AudioSectionEntries items={sections['mp3-words']} />
                </SidebarHeader>
            )}

            {sections['mp3-instrumentals'].length > 0 && (
                <SidebarHeader section="mp3" noPrint title={t`Instrumental Recordings`} icon={Icon.SymbolHasMP3} dataHelpTarget="song-recordings">
                    <AudioSectionEntries items={sections['mp3-instrumentals']} />
                </SidebarHeader>
            )}

            {sections['videos'].length > 0 && (
                <>
                    <div ref={(e: HTMLDivElement) => update_item_refs('videos', e)} />
                    <SidebarHeader section="videos" title={t`Videos`} noPrint count={sections.videos.length} icon={Icon.Video}>
                        <VideoSection items={sections.videos} />
                    </SidebarHeader>
                </>
            )}

            {sections['sheet-music'].length > 0 && (
                <SidebarHeader noPrint section="sheet-music" title={t`Sheet Music`} count={sections['sheet-music'].length}>
                    <SheetMusicSection items={sections['sheet-music']} />
                </SidebarHeader>
            )}
        </div>
    );
};
