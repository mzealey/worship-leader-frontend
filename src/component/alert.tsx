import { t } from '@lingui/core/macro';
import { Button, DialogContentText } from '@mui/material';
import { AppDialog } from './app-dialog';

import { useDialog } from '../use-dialog';

interface AlertProps {
    title?: string;
    message: string;
    onClose?: () => void;
}

export const Alert = ({ title, message, onClose }: AlertProps) => {
    const { closed, handleClose } = useDialog(onClose);

    return (
        <AppDialog
            open={!closed}
            onClose={handleClose}
            title={title}
            showClose={false}
            actions={
                <Button onClick={handleClose} color="primary">
                    {t`OK`}
                </Button>
            }
        >
            <DialogContentText>{message}</DialogContentText>
        </AppDialog>
    );
};
