import { t } from '@lingui/core/macro';
import { Button } from '@mui/material';
import { useState } from 'react';
import { DialogDbLangs } from '../page/db-langs';
import * as Icon from './icons';

export function SongLanguagesControl({ className }: { className?: string }) {
    const [show, setShow] = useState(false);

    return (
        <>
            <Button color="primary" variant="contained" fullWidth startIcon={<Icon.Language />} onClick={() => setShow(true)} className={className}>
                {t`Choose Song Languages`}
            </Button>
            {show ? <DialogDbLangs onClose={() => setShow(false)} /> : null}
        </>
    );
}
