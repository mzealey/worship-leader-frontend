import { t } from '@lingui/core/macro';
import { IconButton, List, ListItem, ListItemButton, ListItemSecondaryAction, ListItemText, Typography } from '@mui/material';
import { Fragment, useEffect, useState } from 'react';
import { ImageButton } from '../component/basic';
import * as Icon from '../component/icons';
import { Link } from '../component/router-link';
import { TopBar } from '../component/top-bar';

import { SET_DB, on_set_db_update } from '../set-db';
import { PageSetDelete } from './dialog-set-delete';
import { PageSetImportExport } from './dialog-set-import-export';
import { PageSetRename } from './dialog-set-rename';

interface SetItem {
    id: number;
    name: string;
    total?: number;
    ro?: 0 | 1;
    shared_live?: 0 | 1;
    live?: 0 | 1;
}

// Custom hook to replace SetWatcher
const useSetWatcher = () => {
    const [sets, setSets] = useState<SetItem[]>([]);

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
    set: SetItem;
    divider?: boolean;
}

const SetListItem = ({ withActions, set, divider, ...props }: SetListItemProps) => {
    const [showDelete, setShowDelete] = useState(false);
    const [showRename, setShowRename] = useState(false);

    return (
        <Fragment>
            {showDelete ? <PageSetDelete set_id={set.id} onClose={() => setShowDelete(false)} /> : null}
            {showRename ? <PageSetRename set_id={set.id} onClose={() => setShowRename(false)} /> : null}

            <ListItem key={set.id} disablePadding divider={divider} className="set-list-item">
                <ListItemButton nativeButton={false} component={Link} to={`/set-view/${set.id}`} className="set-list-link" {...props}>
                    <ListItemText
                        primary={
                            <span>
                                {set.name} {set.shared_live || set.live ? <Icon.LiveSet /> : null}
                            </span>
                        }
                    />
                </ListItemButton>

                <ListItemSecondaryAction className="set-list-actions">
                    <span className="set-list-total">{set.total}</span>
                    {withActions ? (
                        <span className="set-list-buttons">
                            {!set.ro && (
                                <IconButton onClick={() => setShowRename(true)} title={t`Rename Set`} aria-label={t`Rename Set`}>
                                    <Icon.Rename />
                                </IconButton>
                            )}

                            <IconButton onClick={() => setShowDelete(true)} title={t`Delete`} aria-label={t`Delete`}>
                                <Icon.Delete />
                            </IconButton>
                        </span>
                    ) : null}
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
    let sets = useSetWatcher();

    if (!sets.length) {
        return noEmptyText ? null : (
            <Typography component="p" variant="inherit" sx={{ margin: '1em 0' }}>
                {t`You don't have any sets yet, choose a song and click 'Add Song to Set' to make one`}
            </Typography>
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
    const [showImportExport, setShowImportExport] = useState(false);

    return (
        <div>
            <TopBar title={t`Sets`}>
                <ImageButton icon={Icon.ImportExport} onClick={() => setShowImportExport(true)}>
                    {t`Import/Export`}
                </ImageButton>
            </TopBar>

            {showImportExport ? <PageSetImportExport onClose={() => setShowImportExport(false)} /> : null}

            <SetList withActions divider />
        </div>
    );
};
