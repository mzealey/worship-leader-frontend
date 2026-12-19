import { t } from '@lingui/core/macro';
import { Button, DialogContentText } from '@mui/material';
import { AppDialog } from '../component/app-dialog';

import { generate_set_share_link, type ShareableSet } from '../set-utils';
import { useDialog } from '../use-dialog';

interface PageSetShareProps {
    set: ShareableSet;
    onClose?: () => void;
    onShare?: (url: string) => void;
}

export const PageSetShare = (props: PageSetShareProps) => {
    const { set, onClose, onShare } = props;

    const { closed, handleClose } = useDialog(onClose);

    const doShare = (live_share: boolean) => {
        const link = generate_set_share_link(set, live_share);
        onShare?.(link);
        onClose?.();
    };

    return (
        <AppDialog
            open={!closed}
            onClose={handleClose}
            title={t`Share Set`}
            actions={
                <>
                    <Button onClick={handleClose}>{t`Cancel`}</Button>
                    <Button color="primary" onClick={() => doShare(true)}>
                        {t`Share Live Set`}
                    </Button>
                    <Button color="primary" onClick={() => doShare(false)}>
                        {t`Share Copy`}
                    </Button>
                </>
            }
        >
            <DialogContentText>{t`Do you want to share a copy of the set, or a live set which only you can make changes to and will automatically update for everyone when you make changes (if connected to the internet)?`}</DialogContentText>
        </AppDialog>
    );
};
