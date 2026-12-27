import { t } from '@lingui/core/macro';
import { Button } from '@mui/material';
import { useEffect, useState } from 'react';
import { useIsPlayerMode } from '../app-mode';
import { AppDialog } from '../component/app-dialog';
import { AutofocusTextField } from '../component/basic';

import { SET_DB } from '../set-db';
import { useDialog } from '../use-dialog';

interface PageSetRenameProps {
    set_id: number;
    onClose?: () => void;
}

export const PageSetRename = ({ set_id, onClose }: PageSetRenameProps) => {
    const isPlayer = useIsPlayerMode();
    const { closed, handleClose } = useDialog(onClose);
    const [setName, setSetName] = useState('');

    useEffect(() => {
        SET_DB.get_set_title(set_id).then((title) => setSetName(title || ''));
    }, [set_id]);

    const doRename = () => {
        SET_DB.rename_set(set_id, setName).finally(handleClose);
    };

    return (
        <AppDialog
            open={!closed}
            onClose={handleClose}
            title={isPlayer ? t`Rename Playlist` : t`Rename Set`}
            contentClassName="dialog-form-content"
            actions={
                <>
                    <Button onClick={handleClose}>{t`Cancel`}</Button>
                    <Button color="primary" onClick={doRename} disabled={!setName.length}>
                        {t`Rename`}
                    </Button>
                </>
            }
        >
            <AutofocusTextField
                label={t`Name`}
                fullWidth
                value={setName}
                onKeyUp={(e: React.KeyboardEvent<HTMLInputElement>) => setSetName((e.target as HTMLInputElement).value)}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSetName(e.target.value)}
            />
        </AppDialog>
    );
};
