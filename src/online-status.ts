import { useEffect, useState } from 'react';

export function is_online(): boolean {
    return typeof navigator === 'undefined' || navigator.onLine !== false;
}

export function useOnlineStatus(): boolean {
    const [online, setOnline] = useState(is_online);

    useEffect(() => {
        const update = () => setOnline(is_online());
        window.addEventListener('online', update);
        window.addEventListener('offline', update);
        update();
        return () => {
            window.removeEventListener('online', update);
            window.removeEventListener('offline', update);
        };
    }, []);

    return online;
}
