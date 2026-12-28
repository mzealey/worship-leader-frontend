import { t } from '@lingui/core/macro';
import { IconButton, List, ListItem, ListItemButton, ListItemSecondaryAction, ListItemText, Typography } from '@mui/material';
import { Fragment, useEffect, useState } from 'react';
import { useIsPlayerMode } from '../app-mode';
import { ImageButton } from '../component/basic';
import * as Icon from '../component/icons';
import { Link } from '../component/router-link';
import { useSwipeToDelete } from '../component/swipe-to-delete';
import { TopBar } from '../component/top-bar';

import { SET_DB, on_set_db_update, type SetEntry } from '../set-db';
import { generate_set_share_link, type ShareableSet } from '../set-utils';
import { DialogSetCreate } from './dialog-set-create';
import { PageSetDelete } from './dialog-set-delete';
import { PageSetImportExport } from './dialog-set-import-export';
import { PageSetRename } from './dialog-set-rename';
import { PageSetShare } from './dialog-set-share';
import { PageSharer } from './sharer';

// Custom hook to replace SetWatcher
const useSetWatcher = () => {
    const [sets, setSets] = useState<SetEntry[]>([]);

    useEffect(() => {
        const doUpdate = () => {
            SET_DB.get_set_list().then((sets) => setSets([...sets]));
        };

        doUpdate();
        const sub = on_set_db_update.subscribe(() => doUpdate());

        return () => {
            sub.unsubscribe();
        };
    }, []);

    return sets;
};

interface SetListItemProps {
    withActions?: boolean;
    set: SetEntry;
    divider?: boolean;
}

const SetListItem = ({ withActions, set, divider, ...props }: SetListItemProps) => {
    const isPlayer = useIsPlayerMode();
    const [showDelete, setShowDelete] = useState(false);
    const [showRename, setShowRename] = useState(false);
    const [showShareDialog, setShowShareDialog] = useState(false);
    const [shareLink, setShareLink] = useState<string | null>(null);
    const can_delete = !!(withActions && !set.ro);
    const swipe = useSwipeToDelete(() => setShowDelete(true), !can_delete);

    const shareable_set: ShareableSet = {
        ...set,
        uuid: set.uuid || '',
        songs: set.songs || [],
    };

    const shareSet = () => {
        if (isPlayer) {
            setShareLink(generate_set_share_link(shareable_set, false));
        } else if (set.live) {
            setShareLink(generate_set_share_link(shareable_set, true));
        } else {
            setShowShareDialog(true);
        }
    };

    return (
        <Fragment>
            {showDelete ? <PageSetDelete set_id={set.id} onClose={() => setShowDelete(false)} /> : null}
            {showRename ? <PageSetRename set_id={set.id} onClose={() => setShowRename(false)} /> : null}
            {showShareDialog ? <PageSetShare set={shareable_set} onClose={() => setShowShareDialog(false)} onShare={setShareLink} /> : null}
            {shareLink ? (
                <PageSharer
                    url={shareLink}
                    title={t`How do you want to share this?`}
                    subject={isPlayer ? t`A playlist from Worship Leader` : t`A set from Worship Leader`}
                    onClose={() => setShareLink(null)}
                />
            ) : null}

            <ListItem
                key={set.id}
                disablePadding
                divider={divider}
                className="set-list-item"
                onTouchStart={swipe.onTouchStart}
                onTouchMove={swipe.onTouchMove}
                onTouchEnd={swipe.onTouchEnd}
                onTouchCancel={swipe.onTouchCancel}
                onClickCapture={swipe.onClickCapture}
                style={swipe.style}
            >
                <ListItemButton nativeButton={false} component={Link} to={`/set-view/${set.id}`} className="set-list-link" {...props}>
                    <ListItemText
                        primary={
                            <span>
                                {set.name} {!isPlayer && (set.shared_live || set.live) ? <Icon.LiveSet /> : null}
                            </span>
                        }
                    />
                </ListItemButton>

                <ListItemSecondaryAction className="set-list-actions">
                    <span className="set-list-total">{set.total}</span>
                    <span className="set-list-buttons">
                        <IconButton onClick={shareSet} title={t`Share`} aria-label={t`Share`}>
                            <Icon.Share />
                        </IconButton>
                        {withActions && !set.ro ? (
                            <IconButton
                                onClick={() => setShowRename(true)}
                                title={isPlayer ? t`Rename Playlist` : t`Rename Set`}
                                aria-label={isPlayer ? t`Rename Playlist` : t`Rename Set`}
                            >
                                <Icon.Rename />
                            </IconButton>
                        ) : null}

                        {withActions ? (
                            <IconButton onClick={() => setShowDelete(true)} title={t`Delete`} aria-label={t`Delete`}>
                                <Icon.Delete />
                            </IconButton>
                        ) : null}
                    </span>
                </ListItemSecondaryAction>
            </ListItem>
        </Fragment>
    );
};

interface SetListProps {
    withActions?: boolean;
    noEmptyText?: boolean;
    maxItems?: number;
    divider?: boolean;
}

export const SetList = ({ withActions, noEmptyText, maxItems, divider }: SetListProps) => {
    const isPlayer = useIsPlayerMode();
    let sets = useSetWatcher();

    if (!sets.length) {
        return noEmptyText ? null : (
            <div className="empty-state set-list-empty">
                <Icon.Set />
                <Typography component="p" variant="inherit">
                    {isPlayer
                        ? t`You don't have any playlists yet. Add songs from a song page to create one.`
                        : t`You don't have any sets yet, choose a song and click 'Add Song to Set' to make one`}
                </Typography>
            </div>
        );
    }

    if (maxItems) {
        sets = sets.slice(0, maxItems);
    }

    return (
        <List disablePadding>
            {sets.map((set) => (
                <SetListItem key={set.id} withActions={withActions} set={set} divider={divider} />
            ))}
        </List>
    );
};

export const PageSetList = () => {
    const isPlayer = useIsPlayerMode();
    const [showImportExport, setShowImportExport] = useState(false);
    const [showCreate, setShowCreate] = useState(false);

    return (
        <div className="set-list-page" data-help-target="set-list">
            <TopBar title={isPlayer ? t`Playlists` : t`Sets`}>
                {isPlayer ? (
                    <ImageButton icon={Icon.Add} onClick={() => setShowCreate(true)}>
                        {t`New Playlist`}
                    </ImageButton>
                ) : null}
                <ImageButton icon={Icon.ImportExport} onClick={() => setShowImportExport(true)} data-help-target="set-list-import-export">
                    {t`Import/Export`}
                </ImageButton>
            </TopBar>

            {showImportExport ? <PageSetImportExport onClose={() => setShowImportExport(false)} /> : null}
            {showCreate ? (
                <DialogSetCreate
                    onClose={() => setShowCreate(false)}
                    onCreated={() => {
                        setShowCreate(false);
                    }}
                />
            ) : null}

            <SetList withActions divider />
        </div>
    );
};
