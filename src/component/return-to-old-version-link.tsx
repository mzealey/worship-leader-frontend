import { t } from '@lingui/core/macro';
import clsx from 'clsx';

export const OLD_VERSION_PATH = '/';
export const NEW_VERSION_ORIGIN = 'https://songs.worshipleaderapp.com';
const NEW_VERSION_PATH_PREFIX = '/new';

export function is_under_new_version_url(location: Pick<Location, 'origin' | 'pathname'> = window.location): boolean {
    const { origin, pathname } = location;
    return origin === NEW_VERSION_ORIGIN && (pathname === NEW_VERSION_PATH_PREFIX || pathname.startsWith(`${NEW_VERSION_PATH_PREFIX}/`));
}

export function ReturnToOldVersionLink({ className }: { className?: string }) {
    if (!is_under_new_version_url()) return null;
    return (
        <a href={OLD_VERSION_PATH} className={clsx('return-to-old-version-link', className)}>
            {t`Return to old version`}
        </a>
    );
}
