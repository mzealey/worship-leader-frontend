import { t } from '@lingui/core/macro';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import { IconButton, Tooltip } from '@mui/material';
import { useState } from 'react';

interface InfoTipProps {
    text: string;
    label?: string;
}

export function InfoTip({ text, label }: InfoTipProps) {
    const [open, setOpen] = useState(false);
    const title = label ?? t`More information`;

    return (
        <Tooltip title={text} open={open} onClose={() => setOpen(false)} onOpen={() => setOpen(true)} placement="top" arrow>
            <IconButton
                type="button"
                size="small"
                className="info-tip-button"
                aria-label={title}
                title={title}
                onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    setOpen((was_open) => !was_open);
                }}
                onKeyDown={(e) => {
                    if (e.key === 'Escape') setOpen(false);
                }}
            >
                <InfoOutlined fontSize="small" />
            </IconButton>
        </Tooltip>
    );
}
