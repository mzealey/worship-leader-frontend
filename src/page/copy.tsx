import { t } from '@lingui/core/macro';
import { Button, Dialog, DialogActions, DialogContent } from '@mui/material';
import { useState } from 'react';
import { DialogTitleWithClose } from '../component/basic';
import { ContentEditable } from '../component/content-editable';

import type { Song } from '../song';
import { convert_to_pre } from '../songxml-util';
import { useDialog } from '../use-dialog';
import { EditTypeChooser } from './edit';

interface PageCopyTextareaProps {
    song: Song;
    onClose?: () => void;
}

export const PageCopyTextarea = ({ song, onClose }: PageCopyTextareaProps) => {
    const { closed, handleClose } = useDialog(onClose);
    const [type, setType] = useState('chords');

    return (
        <Dialog open={!closed} onClose={handleClose} fullWidth maxWidth="md">
            <DialogTitleWithClose handleClose={handleClose}>{t`Copy Song`}</DialogTitleWithClose>
            <DialogContent>
                <EditTypeChooser onChange={(newType: string) => setType(newType)} format={type} />

                <ContentEditable content={convert_to_pre(song.songxml, type === 'opensong', true)} />
            </DialogContent>
            <DialogActions>
                <Button onClick={handleClose}>{t`Cancel`}</Button>
            </DialogActions>
        </Dialog>
    );
};
