import { t } from '@lingui/core/macro';
import { Button } from '@mui/material';
import { useState } from 'react';
import { AppDialog } from '../component/app-dialog';
import { ContentEditable } from '../component/content-editable';
import { CopyButton } from '../component/copy-button';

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
    const content = convert_to_pre(song.songxml, type === 'opensong', true);

    return (
        <AppDialog
            open={!closed}
            onClose={handleClose}
            fullWidth
            maxWidth="md"
            title={t`Copy Song`}
            contentClassName="copy-dialog-content"
            actions={
                <>
                    <Button onClick={handleClose}>{t`Cancel`}</Button>
                    <CopyButton text={content} />
                </>
            }
        >
            <div className="copy-dialog-fields">
                <EditTypeChooser onChange={(newType: string) => setType(newType)} format={type} />

                <div className="edit-field">
                    <span className="edit-field-label">{t`Lyrics and Chords`}</span>
                    <div className="edit-content">
                        <ContentEditable content={content} ariaLabel={t`Lyrics and Chords`} />
                    </div>
                </div>
            </div>
        </AppDialog>
    );
};
