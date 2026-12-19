import { Dialog, DialogActions, DialogContent, type DialogProps } from '@mui/material';
import type { ReactNode } from 'react';
import { DialogTitleWithClose } from './basic';

export interface AppDialogProps extends Omit<DialogProps, 'title'> {
    title?: ReactNode;
    onClose?: () => void;
    actions?: ReactNode;
    children?: ReactNode;
    contentClassName?: string;
    contentDividers?: boolean;
    showClose?: boolean;
}

// Standard dialog shell: consistent title/close button, content padding and
// action row across the app.
export function AppDialog({ open = true, title, onClose, actions, children, contentClassName, contentDividers, showClose = true, ...props }: AppDialogProps) {
    return (
        <Dialog open={open} onClose={onClose} {...props}>
            {title ? <DialogTitleWithClose handleClose={showClose ? onClose : undefined}>{title}</DialogTitleWithClose> : null}
            <DialogContent dividers={contentDividers} className={contentClassName}>
                {children}
            </DialogContent>
            {actions ? <DialogActions>{actions}</DialogActions> : null}
        </Dialog>
    );
}
