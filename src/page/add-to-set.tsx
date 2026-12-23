import { t } from '@lingui/core/macro';
import { Button, List, ListItem, ListItemButton, ListItemSecondaryAction, ListItemText } from '@mui/material';
import { useEffect, useState } from 'react';
import { useIsPlayerMode } from '../app-mode';
import { AppDialog } from '../component/app-dialog';
import { AutofocusTextField } from '../component/basic';
import { send_ui_notification } from '../component/notify';
import { song_feedback } from '../feedback';

import { SET_DB, on_set_db_update } from '../set-db';
import { useDialog } from '../use-dialog';

interface SetItem {
    id: number;
    name: string;
    total?: number;
    ro?: 0 | 1;
}

interface AddToSetListProps {
    add_to_set?: (set_id: number) => void;
}

const AddToSetList = ({ add_to_set }: AddToSetListProps) => {
    const [sets, setSets] = useState<SetItem[]>([]);

    useEffect(() => {
        const doUpdate = () => {
            SET_DB.get_set_list().then((sets) => setSets([...sets]));
        };

        const subscription = on_set_db_update.subscribe(() => doUpdate());
        doUpdate();

        return () => {
            subscription.unsubscribe();
        };
    }, []);

    const filteredSets = sets.filter((set) => !set.ro);
    if (!filteredSets.length) return null;

    return (
        <List disablePadding className="add-to-set-list">
            {filteredSets.map((set) => (
                <ListItem divider key={set.id} disablePadding>
                    <ListItemButton onClick={() => add_to_set?.(set.id)}>
                        <ListItemText primary={set.name} />
                        <ListItemSecondaryAction>{set.total}</ListItemSecondaryAction>
                    </ListItemButton>
                </ListItem>
            ))}
        </List>
    );
};

interface DialogAddToSetProps {
    song_id: number;
    transpose?: {
        keyName: string;
        capo: number;
    };
    onClose?: () => void;
}

export const DialogAddToSet = ({ song_id, transpose, onClose }: DialogAddToSetProps) => {
    const isPlayer = useIsPlayerMode();
    const { closed, handleClose } = useDialog(onClose);
    const [setName, setSetName] = useState('');

    const addSongToSet = (set_id: number) => {
        song_feedback('set_add', song_id);
        return SET_DB.add_song_to_set(set_id, song_id, transpose ? transpose.keyName : '', transpose ? transpose.capo : 0);
    };

    const createSet = () =>
        SET_DB.create_set(setName)
            .then((new_set_id) => addSongToSet(new_set_id))
            .finally(handleClose);

    const handleKeyUp = (e: React.KeyboardEvent<HTMLInputElement>) => {
        const set_name = (e.target as HTMLInputElement).value || '';
        setSetName(set_name);
        if (set_name.length && e.keyCode === 13) createSet();
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setSetName(e.target.value || '');
    };

    return (
        <AppDialog
            open={!closed}
            onClose={handleClose}
            title={isPlayer ? t`Add Song to Playlist` : t`Add Song to Set`}
            contentClassName="add-to-set-content"
            actions={
                <Button variant="contained" color="primary" disabled={!setName.length} onClick={createSet}>
                    {isPlayer ? t`Create and add song to playlist` : t`Create and add song to set`}
                </Button>
            }
        >
            <AutofocusTextField label={t`Name`} fullWidth value={setName} onKeyUp={handleKeyUp} onChange={handleChange} className="add-to-set-input" />

            <AddToSetList
                add_to_set={(set_id) =>
                    addSongToSet(set_id).then(handleClose, () =>
                        send_ui_notification({
                            message: isPlayer
                                ? t`This song is already in this playlist. Can't add a second time.`
                                : t`This song is already in this set. Can't add a second time.`,
                        }),
                    )
                }
            />
        </AppDialog>
    );
};
