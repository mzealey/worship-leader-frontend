import { t } from '@lingui/core/macro';
import { Button, List, ListItem, ListItemButton, ListItemText, TextField, Typography } from '@mui/material';
import clsx from 'clsx';
import { Fragment, useMemo, useState } from 'react';
import { BIBLE_VERSIONS, DEFAULT_BIBLE_VERSION } from '../bible-versions';
import { parse_scripture_references, scripture_reference_url } from '../scripture-util';
import { useSetting } from '../settings-store';
import { AppDialog } from './app-dialog';

function useBibleVersion(): [string, (version: string) => void] {
    const [raw_version, set_version] = useSetting('bible-version');
    const version = typeof raw_version === 'string' && raw_version ? raw_version : DEFAULT_BIBLE_VERSION;
    return [version, set_version];
}

export function BibleVersionPicker({ showLabel = false, className }: { showLabel?: boolean; className?: string }) {
    const [version, set_version] = useBibleVersion();
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState('');
    const query = search.trim().toLocaleLowerCase();
    const filtered_versions = useMemo(
        () => BIBLE_VERSIONS.filter((item) => !query || item.code.toLocaleLowerCase().includes(query) || item.name.toLocaleLowerCase().includes(query)),
        [query],
    );

    const select_version = (code: string) => {
        set_version(code);
        setOpen(false);
    };

    return (
        <span className={clsx('bible-version-picker', className)}>
            {showLabel ? <span className="bible-version-label">{t`Bible version`}</span> : null}
            <Button
                size="small"
                variant="outlined"
                className="bible-version-button"
                onClick={() => {
                    setSearch('');
                    setOpen(true);
                }}
                aria-label={t`Bible version`}
                title={t`Bible version`}
            >
                {version}
            </Button>
            {open ? (
                <AppDialog
                    open
                    onClose={() => setOpen(false)}
                    title={t`Bible version`}
                    fullWidth
                    maxWidth="sm"
                    contentDividers
                    actions={<Button onClick={() => setOpen(false)}>{t`Cancel`}</Button>}
                >
                    <TextField
                        autoFocus
                        fullWidth
                        size="small"
                        label={t`Search`}
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="bible-version-search"
                    />
                    {filtered_versions.length > 0 ? (
                        <List dense disablePadding className="bible-version-list">
                            {filtered_versions.map((item) => (
                                <ListItem key={item.code} disablePadding>
                                    <ListItemButton selected={item.code === version} onClick={() => select_version(item.code)}>
                                        <ListItemText primary={item.name} secondary={item.code} />
                                    </ListItemButton>
                                </ListItem>
                            ))}
                        </List>
                    ) : (
                        <Typography component="p" variant="body2" className="bible-version-empty">
                            {t`No results found`}
                        </Typography>
                    )}
                </AppDialog>
            ) : null}
        </span>
    );
}

export function ScriptureReferences({ value, className }: { value: string; className?: string }) {
    const [version] = useBibleVersion();
    const references = useMemo(() => parse_scripture_references(value), [value]);

    if (!references.length) return <span className={className}>{value}</span>;

    return (
        <span className={clsx('scripture-references', className)}>
            {references.map((reference, index) => (
                <Fragment key={`${reference}-${index}`}>
                    {index > 0 ? <span className="scripture-separator">; </span> : null}
                    <a
                        href={scripture_reference_url(reference, version)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="scripture-reference-link"
                        title={version}
                    >
                        {reference}
                    </a>
                </Fragment>
            ))}
            <BibleVersionPicker className="scripture-version-picker" />
        </span>
    );
}
