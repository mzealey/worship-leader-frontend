import { t } from '@lingui/core/macro';
import { Button, Dialog, DialogActions, DialogContent, DialogContentText } from '@mui/material';
import { DialogTitleWithClose } from '../component/basic';

import { SET_DB } from '../set-db';
import { useDialog } from '../use-dialog';

interface PageSetDeleteProps {
    set_id: number;
    onClose?: () => void;
}

export const PageSetDelete = ({ set_id, onClose }: PageSetDeleteProps) => {
    const { closed, handleClose } = useDialog(onClose);

    const doDelete = () => {
        SET_DB.delete_set(set_id);
        handleClose();
    };

    return (
        <Dialog open={!closed} onClose={handleClose}>
            <DialogTitleWithClose handleClose={handleClose}>{t`Delete Set?`}</DialogTitleWithClose>
            <DialogContent>
                <DialogContentText>{t`Do you really want to delete this set?`}</DialogContentText>
            </DialogContent>
            <DialogActions>
                <Button onClick={handleClose}>{t`Cancel`}</Button>
                <Button color="primary" onClick={doDelete}>
                    {t`Delete`}
                </Button>
            </DialogActions>
        </Dialog>
    );
};
