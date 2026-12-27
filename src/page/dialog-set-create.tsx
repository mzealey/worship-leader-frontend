import { t } from '@lingui/core/macro';
import { Button } from '@mui/material';
import { useState } from 'react';
import { AppDialog } from '../component/app-dialog';
import { AutofocusTextField } from '../component/basic';
import { SET_DB } from '../set-db';
import { useDialog } from '../use-dialog';

interface DialogSetCreateProps {
    onClose?: () => void;
    onCreated?: (set_id: number) => void;
}

export const DialogSetCreate = ({ onClose, onCreated }: DialogSetCreateProps) => {
    const { closed, handleClose } = useDialog(onClose);
    const [name, setName] = useState('');

    const create = () => {
        SET_DB.create_set(name.trim()).then((set_id) => {
            handleClose();
            onCreated?.(set_id);
        });
    };

    return (
        <AppDialog
            open={!closed}
            onClose={handleClose}
            title={t`New Playlist`}
            contentClassName="dialog-form-content"
            actions={
                <>
                    <Button onClick={handleClose}>{t`Cancel`}</Button>
                    <Button color="primary" variant="contained" onClick={create} disabled={!name.trim()}>
                        {t`Create`}
                    </Button>
                </>
            }
        >
            <AutofocusTextField
                label={t`Name`}
                fullWidth
                value={name}
                onKeyUp={(e: React.KeyboardEvent<HTMLInputElement>) => {
                    if (e.key === 'Enter' && name.trim()) create();
                }}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setName(e.target.value)}
            />
        </AppDialog>
    );
};
