import { Popover, Stack } from '@mui/material';
import type { ReactNode } from 'react';

interface TopBarPopoverProps {
    open: boolean;
    anchorEl: Element | null;
    onClose: () => void;
    children?: ReactNode;
}

export function TopBarPopover({ open, anchorEl, onClose, children }: TopBarPopoverProps) {
    return (
        <Popover open={open} anchorEl={anchorEl} anchorOrigin={{ horizontal: 'left', vertical: 'bottom' }} onClick={onClose}>
            <Stack className="menu-popover-content">{children}</Stack>
        </Popover>
    );
}
