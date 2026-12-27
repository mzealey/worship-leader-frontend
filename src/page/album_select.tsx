import { t } from '@lingui/core/macro';
import { Button, List, ListItem, ListItemButton, ListItemText, TextField } from '@mui/material';
import { useEffect, useMemo, useState } from 'react';
import { AppDialog } from '../component/app-dialog';
import { DB } from '../db';
import { useSearchStore } from '../db-search';
import { get_db_chosen_langs } from '../db/common';
import { lang_name } from '../i18n';
import type { Album } from '../song';
import { LOCALE_SORT } from '../sort-helpers';
import { useDialog } from '../use-dialog';

export interface PageAlbumSelectProps {
    onClose?: () => void;
}

export const PageAlbumSelect = ({ onClose }: PageAlbumSelectProps) => {
    const { closed, handleClose } = useDialog(onClose);
    const [albums, setAlbums] = useState<Album[]>([]);
    const [search, setSearch] = useState('');
    const current_album_id = useSearchStore((state) => state.filters.album_id);

    useEffect(() => {
        let cancelled = false;
        DB.then((db) => (typeof db.get_albums === 'function' ? db.get_albums() : Promise.resolve([])))
            .then((list) => {
                if (!cancelled) setAlbums(list || []);
            })
            .catch(() => {
                if (!cancelled) setAlbums([]);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    const filtered_albums = useMemo(() => {
        const chosen_langs = get_db_chosen_langs();
        const query = search.trim().toLocaleLowerCase();
        return albums
            .filter((album) => !chosen_langs.length || chosen_langs.includes(album.lang as any))
            .filter((album) => !query || (album.title || '').toLocaleLowerCase().includes(query) || (album.searchdata || '').includes(query))
            .sort((a, b) => LOCALE_SORT(a.title || '', b.title || ''));
    }, [albums, search]);

    const select_album = (album: Album) => {
        useSearchStore.getState().setFilters({ album_id: String(album.id) });
        handleClose();
    };

    return (
        <AppDialog
            open={!closed}
            onClose={handleClose}
            fullWidth
            maxWidth="sm"
            title={t`Choose Album`}
            contentClassName="dialog-input-content"
            contentDividers
            actions={<Button onClick={handleClose}>{t`Cancel`}</Button>}
        >
            <TextField
                autoFocus
                fullWidth
                size="small"
                label={t`Search albums`}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="album-select-search"
            />
            <List dense disablePadding className="album-select-list">
                {filtered_albums.map((album) => (
                    <ListItem key={album.id} disablePadding>
                        <ListItemButton selected={String(album.id) === current_album_id} onClick={() => select_album(album)}>
                            <ListItemText primary={album.title} secondary={album.lang ? lang_name(album.lang) : undefined} />
                        </ListItemButton>
                    </ListItem>
                ))}
            </List>
        </AppDialog>
    );
};
