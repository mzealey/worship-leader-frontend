import { t } from '@lingui/core/macro';
import { Button, DialogContentText } from '@mui/material';
import { useIsPlayerMode } from '../app-mode';
import { AppDialog } from '../component/app-dialog';

import { SET_DB } from '../set-db';
import { useDialog } from '../use-dialog';

interface PageSetDeleteProps {
    set_id: number;
    onClose?: () => void;
}

export const PageSetDelete = ({ set_id, onClose }: PageSetDeleteProps) => {
    const isPlayer = useIsPlayerMode();
    const { closed, handleClose } = useDialog(onClose);

    const doDelete = () => {
        SET_DB.delete_set(set_id);
        handleClose();
    };

    return (
        <AppDialog
            open={!closed}
            onClose={handleClose}
            title={isPlayer ? t`Delete Playlist?` : t`Delete Set?`}
            actions={
                <>
                    <Button onClick={handleClose}>{t`Cancel`}</Button>
                    <Button color="primary" onClick={doDelete}>
                        {t`Delete`}
                    </Button>
                </>
            }
        >
            <DialogContentText>{isPlayer ? t`Do you really want to delete this playlist?` : t`Do you really want to delete this set?`}</DialogContentText>
        </AppDialog>
    );
};
