import { t } from '@lingui/core/macro';
import { IconButton } from '@mui/material';
import clsx from 'clsx';
import { useState } from 'react';
import { DialogAddToSet } from '../page/add-to-set';
import { PageSharer } from '../page/sharer';
import type { Song } from '../song';
import { ImageButton } from './basic';
import * as Icon from './icons';
import { FavouriteButton } from './songinfo-sidebar';

export interface SongActionsProps {
    song?: Song;
    compact?: boolean;
    className?: string;
}

export function SongActions({ song, compact = false, className }: SongActionsProps) {
    const [add_to_playlist, setAddToPlaylist] = useState(false);
    const [share_link, setShareLink] = useState<string | undefined>(undefined);

    if (!song) return null;

    const open_add_to_playlist = () => setAddToPlaylist(true);
    const share = () => setShareLink(`song.html?song_id=${song.id}`);

    return (
        <div className={clsx('song-actions', compact && 'song-actions-compact', className)}>
            <FavouriteButton song={song} compact={compact} />
            {compact ? (
                <>
                    <IconButton size="small" color="primary" onClick={open_add_to_playlist} aria-label={t`Add to playlist`} title={t`Add to playlist`}>
                        <Icon.AddToSet />
                    </IconButton>
                    <IconButton size="small" color="primary" onClick={share} aria-label={t`Share`} title={t`Share`}>
                        <Icon.Share />
                    </IconButton>
                </>
            ) : (
                <>
                    <ImageButton icon={Icon.AddToSet} onClick={open_add_to_playlist}>
                        {t`Add to playlist`}
                    </ImageButton>
                    <ImageButton icon={Icon.Share} onClick={share}>
                        {t`Share`}
                    </ImageButton>
                </>
            )}

            {add_to_playlist ? <DialogAddToSet song_id={song.id} onClose={() => setAddToPlaylist(false)} /> : null}
            {share_link ? (
                <PageSharer
                    url={share_link}
                    title={t`How do you want to share this?`}
                    subject={t`A song from Worship Leader`}
                    onClose={() => setShareLink(undefined)}
                />
            ) : null}
        </div>
    );
}
