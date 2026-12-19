import { closestCenter, DndContext, MouseSensor, TouchSensor, useSensor, useSensors } from '@dnd-kit/core';
import { restrictToVerticalAxis, restrictToWindowEdges } from '@dnd-kit/modifiers';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { t } from '@lingui/core/macro';
import { Alert, Button, CircularProgress, IconButton, List } from '@mui/material';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { ImageButton } from '../component/basic';
import * as Icon from '../component/icons';
import { Link } from '../component/router-link';
import { SongListLink } from '../component/song-list';
import { TopBar } from '../component/top-bar';
import { DB, DB_AVAILABLE, on_db_change } from '../db';

import { on_set_db_update, SET_DB, type SetEntry } from '../set-db';
import { generate_set_share_link } from '../set-utils';
import type { MaybeLoadedSong } from '../song';
import { PageSetShare } from './dialog-set-share';
import { PageSharer } from './sharer';

interface SongListSortableProps {
    id: number;
    index: number;
    song: MaybeLoadedSong;
    set: SetEntry;
    onDeleteItem: () => void;
}

const SongListSortable = ({ id, index, song, set, onDeleteItem }: SongListSortableProps) => {
    const { setNodeRef, transform, attributes, listeners, transition } = useSortable({
        id: id,
    });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
    };

    return (
        <div ref={setNodeRef} style={style}>
            <SongListLink withStripe={index % 2 == 1} song={song} set_id={set?.id} noAddToSet>
                {!set.ro && (
                    <IconButton onClick={onDeleteItem} size="large" title={t`Delete`} aria-label={t`Delete`}>
                        <Icon.Delete />
                    </IconButton>
                )}
                {!set.ro && (
                    <IconButton title={t`Sort`} aria-label={t`Sort`} disableRipple style={{ cursor: 'move' }} size="large" {...attributes} {...listeners}>
                        <Icon.Drag />
                    </IconButton>
                )}
            </SongListLink>
        </div>
    );
};

interface SetViewSortableProps {
    songs: MaybeLoadedSong[];
    set: SetEntry;
    onSortEnd: (oldIndex: number, newIndex: number) => void;
    onDeleteItem: (song_id: number) => void;
}

const DRAG_STYLE_ID = 'dnd-drag-prevents-clicks';
const addDragPreventionStyle = () => {
    if (document.getElementById(DRAG_STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = DRAG_STYLE_ID;
    style.textContent = 'a { pointer-events: none !important; }';
    document.head.appendChild(style);
};
const removeDragPreventionStyle = () => {
    // Delay removal so any queued click events fire harmlessly
    setTimeout(() => {
        const style = document.getElementById(DRAG_STYLE_ID);
        if (style) style.remove();
    }, 0);
};

const SetViewSortable = ({ songs, set, onSortEnd, onDeleteItem }: SetViewSortableProps) => {
    const [activeSong, setActiveSong] = useState<number | string | null>(null);
    const sensors = useSensors(useSensor(MouseSensor), useSensor(TouchSensor));
    return (
        <DndContext
            sensors={sensors}
            modifiers={[restrictToVerticalAxis, restrictToWindowEdges]}
            collisionDetection={closestCenter}
            onDragStart={({ active }) => {
                if (!active) return;
                addDragPreventionStyle();
                setActiveSong(active.id);
            }}
            onDragEnd={({ over }) => {
                // TODO: This assumes that a set has a unique set of songs in it
                if (over && activeSong && over.id !== activeSong)
                    onSortEnd(
                        songs.findIndex((s) => s.id === activeSong),
                        songs.findIndex((s) => s.id === over.id),
                    );
                setActiveSong(null);
                removeDragPreventionStyle();
            }}
            onDragCancel={() => {
                setActiveSong(null);
                removeDragPreventionStyle();
            }}
        >
            <List component="div" disablePadding>
                <SortableContext strategy={verticalListSortingStrategy} items={songs}>
                    {songs.map((song, idx) => (
                        <SongListSortable id={song.id} key={song.id} index={idx} song={song} set={set} onDeleteItem={() => onDeleteItem(song.id)} />
                    ))}
                </SortableContext>
            </List>
        </DndContext>
    );
};

export interface PageSetViewProps {
    set_id: number;
}

export const PageSetView = ({ set_id }: PageSetViewProps) => {
    const navigate = useNavigate();
    const [songs, setSongs] = useState<MaybeLoadedSong[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [loadError, setLoadError] = useState<boolean>(false);
    const [set, setSet] = useState<SetEntry | null>(null);
    const [shareSetDialog, setShareSetDialog] = useState<boolean>(false);
    const [shareSetLink, setShareSetLink] = useState<string | null>(null);
    const [canPrint, setCanPrint] = useState<boolean>(false);

    const do_update = useCallback(
        async (show_loading: boolean) => {
            if (show_loading) {
                setIsLoading(true);
                setLoadError(false);
            }

            try {
                const songsList = SET_DB.get_songs(set_id);
                const order: Record<number, number> = {};
                songsList.forEach((s, idx) => {
                    order[s.song_id] = idx;
                });

                // Load song details for the set and then sort them according to the requested order
                const song_promise = DB.then((db) =>
                    db.get_songs(
                        songsList.map((s) => s.song_id),
                        true,
                        true,
                    ),
                ).then((songsResult) => songsResult.sort((a, b) => order[a.id] - order[b.id]));

                const [songsResult, setResult] = await Promise.all([song_promise, SET_DB.get_set(set_id)]);
                setSongs(songsResult);
                setSet(setResult);
                setLoadError(false);
            } catch (e) {
                console.error('Failed to load set', set_id, e);
                setLoadError(true);
            } finally {
                setIsLoading(false);
            }
        },
        [set_id],
    );

    useEffect(() => {
        do_update(true);
        const subscription = on_set_db_update.subscribe(() => do_update(false));

        return () => {
            subscription.unsubscribe();
        };
    }, [set_id, do_update]);

    useEffect(() => {
        let cancelled = false;
        const checkDbType = () => {
            DB_AVAILABLE.then((db) => {
                if (!cancelled) setCanPrint(db.type() === 'offline');
            }).catch(() => {
                if (!cancelled) setCanPrint(false);
            });
        };
        checkDbType();
        const subscription = on_db_change.subscribe(checkDbType);

        return () => {
            cancelled = true;
            subscription.unsubscribe();
        };
    }, []);

    const shareSet = () => {
        if (!set) return;
        if (set.live) {
            setShareSetLink(generate_set_share_link(set, true));
        } else {
            setShareSetDialog(true);
        }
    };

    if (!set) {
        return (
            <div>
                <TopBar
                    before={
                        <IconButton nativeButton={false} color="inherit" title={t`Back`} aria-label={t`Back`} component={Link} to="/set-list" size="large">
                            <Icon.Back />
                        </IconButton>
                    }
                    title={t`Set`}
                />
                {isLoading ? (
                    <div className="set-view-loading">
                        <CircularProgress />
                    </div>
                ) : loadError ? (
                    <div className="set-view-error">
                        <Alert severity="error">{t`Database update failed, please check your internet connection`}</Alert>
                        <Button variant="contained" onClick={() => do_update(true)}>
                            {t`Retry`}
                        </Button>
                    </div>
                ) : null}
            </div>
        );
    }

    return (
        <div>
            <TopBar
                before={
                    <IconButton nativeButton={false} color="inherit" title={t`Back`} aria-label={t`Back`} component={Link} to="/set-list" size="large">
                        <Icon.Back />
                    </IconButton>
                }
                documentTitle={set.name}
                title={(set.live ? t`Live Set` : t`Set`) + ': ' + set.name}
            >
                {canPrint ? (
                    <ImageButton icon={Icon.Print} onClick={() => navigate(`/print-songbook/${set.id}`)}>
                        {t`Print Songbook`}
                    </ImageButton>
                ) : null}
                <ImageButton icon={Icon.Share} onClick={shareSet}>
                    {t`Share`}
                </ImageButton>
            </TopBar>

            {shareSetDialog ? <PageSetShare set={set} onClose={() => setShareSetDialog(false)} onShare={setShareSetLink} /> : null}
            {shareSetLink ? (
                <PageSharer
                    url={shareSetLink}
                    title={t`How do you want to share this?`}
                    subject={t`A set from Worship Leader`}
                    onClose={() => setShareSetLink(null)}
                />
            ) : null}

            {isLoading ? <CircularProgress /> : null}

            <SetViewSortable
                songs={songs || []}
                set={set}
                onSortEnd={(oldIndex, newIndex) => {
                    // Have to update a new copy of the array...
                    const newSongs = [...(songs || [])];
                    newSongs.splice(newIndex, 0, newSongs.splice(oldIndex, 1)[0]);
                    SET_DB.update_set_db_order(
                        set.id,
                        newSongs.map((song) => song.id),
                    );
                    setSongs(newSongs);
                }}
                onDeleteItem={(song_id) => {
                    SET_DB.delete_song_from_set(song_id, set.id);
                    setSongs((songs || []).filter((song) => song.id !== song_id));
                }}
            />
        </div>
    );
};
