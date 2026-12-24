import { t } from '@lingui/core/macro';
import { Button } from '@mui/material';
import clsx from 'clsx';
import { useEffect, useRef, useState } from 'react';
import { copy_to_clipboard } from '../clipboard';
import * as Icon from './icons';
import { send_ui_notification } from './notify';

interface CopyButtonProps extends Omit<React.ComponentProps<typeof Button>, 'onClick' | 'children' | 'startIcon'> {
    text: string;
}

export function CopyButton({ text, className, variant = 'outlined', size = 'small', ...props }: CopyButtonProps) {
    const [copied, setCopied] = useState(false);
    const copy_reset_ref = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        return () => {
            if (copy_reset_ref.current) clearTimeout(copy_reset_ref.current);
        };
    }, []);

    const copy = async () => {
        if (!(await copy_to_clipboard(text))) return;
        setCopied(true);
        send_ui_notification({ message: t`Copied` });
        if (copy_reset_ref.current) clearTimeout(copy_reset_ref.current);
        copy_reset_ref.current = setTimeout(() => {
            copy_reset_ref.current = null;
            setCopied(false);
        }, 2000);
    };

    return (
        <Button
            variant={variant}
            size={size}
            className={clsx('copy-button', className)}
            startIcon={copied ? <Icon.Copied /> : <Icon.Copy />}
            onClick={copy}
            {...props}
        >
            {copied ? t`Copied` : t`Copy`}
        </Button>
    );
}
