import { t } from '@lingui/core/macro';
import { Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle } from '@mui/material';

import { useDialog } from '../use-dialog';

interface AlertProps {
    title?: string;
    message: string;
    onClose?: () => void;
}

export const Alert = ({ title, message, onClose }: AlertProps) => {
    const { closed, handleClose } = useDialog(onClose);

    return (
        <Dialog open={!closed} onClose={handleClose}>
            {title ? <DialogTitle>{title}</DialogTitle> : null}
            <DialogContent>
                <DialogContentText>{message}</DialogContentText>
            </DialogContent>
            <DialogActions>
                <Button onClick={handleClose} color="primary">
                    {t`OK`}
                </Button>
            </DialogActions>
        </Dialog>
    );
};
