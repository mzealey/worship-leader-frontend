import { t } from '@lingui/core/macro';
import { Snackbar } from '@mui/material';
import { useEffect, useRef, useState } from 'react';

import type { UINotificationProps } from './notify';
import { _ui_notifications } from './notify';

interface NotificationProps {
    onClose: () => void;
    [key: string]: unknown;
}

function notification_message(code: string): string {
    switch (code) {
        case 'langpack-not-loaded':
            return t`Could not change the language - perhaps you are not connected to the internet?`;
        case 'download_file_finished':
            return t`File successfully downloaded`;
        case 'download_file_error':
            return t`There was an error downloading this file`;
        case 'edit_submit_success':
            return t`Thanks! Your song has been submitted, please wait a day or two for it to be added to the database.`;
        case 'copy-success':
            return t`Link copied`;
        case 'copy-error':
            return t`Link could not be copied - press Ctrl+C now to copy it`;
        case 'db-langs-update-succeeded':
            return t`Successfully downloaded and installed your song databases`;
        case 'dbreload_success':
            return t`Database updated`;
        case 'dbreload_failed':
            return t`Database update failed, please check your internet connection`;
        case 'already_in_set':
            return t`This song is already in this set. Can't add a second time.`;
        default:
            return code;
    }
}

const Notification = ({ onClose, ...props }: NotificationProps) => {
    const [open, setOpen] = useState(true);

    const close = () => {
        setOpen(false);
        onClose();
    };

    return <Snackbar {...props} open={open} onClose={close} />;
};

interface NotificationItem {
    autoHideDuration: number;
    message: string;
    _id: number;
    onClose: () => void;
}

export const NotificationWidget = () => {
    const [notifications, setNotifications] = useState<NotificationItem[]>([]);

    const counterRef = useRef(0);

    useEffect(() => {
        const subscription = _ui_notifications.subscribe(({ autoHideDuration, message_code }: UINotificationProps) => {
            const notification: NotificationItem = {
                autoHideDuration: autoHideDuration || 4000,
                message: notification_message(message_code),
                _id: counterRef.current++,
                onClose: () => setNotifications((prev) => prev.filter((e) => e !== notification)),
            };

            setNotifications((prev) => [...prev, notification]);
        });

        return () => {
            subscription.unsubscribe();
        };
    }, []);

    return (
        <>
            {notifications.map((not) => (
                <Notification key={not._id} {...not} />
            ))}
        </>
    );
};
