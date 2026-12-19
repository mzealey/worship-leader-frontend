import { t } from '@lingui/core/macro';
import { Button, Dialog, DialogActions, DialogContent, DialogContentText } from '@mui/material';
import { useCallback, useEffect, useState } from 'react';
import { DialogTitleWithClose } from '../component/basic';
import { BUILD_TYPE, get_client_type } from '../globals';
import { get_deferred_install_prompt, subscribe_install_prompt, type BeforeInstallPromptEvent } from '../install-prompt';

import { get_app_dl_link, should_show_prompt } from '../platform-utils';
import { is_bot } from '../splash-util.es5';
import { useDialog } from '../use-dialog';

interface PromptConfig {
    href?: string;
    target?: string;
    component?: string;
    onClick?: () => void;
}

export const PageNativePrompter = ({ onClose }: { onClose?: () => void }) => {
    const { closed, handleClose: dialogHandleClose } = useDialog(onClose);
    const [prompt, setPrompt] = useState<PromptConfig | undefined>(undefined);

    const handleClose = useCallback(() => {
        dialogHandleClose();
    }, [dialogHandleClose]);

    useEffect(() => {
        if (
            BUILD_TYPE !== 'www' ||
            get_client_type() !== 'www' || // only on web version (not app etc)
            is_bot()
        ) {
            return;
        }

        const link = get_app_dl_link();

        if (link) {
            // native app available for this platform
            if (should_show_prompt()) setPrompt({ ...link, component: 'a', onClick: handleClose });
            return;
        }

        // No native app available - prompt the PWA install once the browser
        // provides an install prompt (cached early at startup in case it fires
        // before the app has finished initializing).
        let shown = false;
        const showPrompt = (pwa_prompt?: BeforeInstallPromptEvent) => {
            if (shown || !pwa_prompt) return;
            if (!should_show_prompt()) {
                shown = true;
                return;
            }
            shown = true;
            setPrompt({
                onClick: () => {
                    if (pwa_prompt.prompt) void pwa_prompt.prompt();
                    handleClose();
                },
            });
        };

        showPrompt(get_deferred_install_prompt());
        const unsubscribe = subscribe_install_prompt(() => showPrompt(get_deferred_install_prompt()));

        return () => {
            unsubscribe();
        };
    }, [handleClose]);

    if (!prompt) {
        return null;
    }

    return (
        <Dialog open={!closed} onClose={handleClose}>
            <DialogTitleWithClose handleClose={handleClose}>{t`Native App Available`}</DialogTitleWithClose>
            <DialogContent>
                <DialogContentText>{t`You are currently using this app in a web browser. It's much easier to use the native app available from the store. Do you want to download this now?`}</DialogContentText>
            </DialogContent>
            <DialogActions>
                <Button onClick={handleClose}>{t`Continue`}</Button>
                <Button color="primary" {...prompt}>
                    {t`Download App`}
                </Button>
            </DialogActions>
        </Dialog>
    );
};
