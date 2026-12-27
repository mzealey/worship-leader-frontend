import { t } from '@lingui/core/macro';
import { Button, List, ListItem, ListItemButton, ListItemText, ListSubheader, TextField, Typography } from '@mui/material';
import clsx from 'clsx';
import { Fragment, useMemo, useState } from 'react';
import { BIBLE_VERSIONS, DEFAULT_BIBLE_VERSION, grouped_bible_versions } from '../bible-versions';
import { parse_scripture_references, scripture_reference_url } from '../scripture-util';
import { useSetting } from '../settings-store';
import { AppDialog } from './app-dialog';
import * as Icon from './icons';

function useBibleVersion(): [string, (version: string) => void] {
    const [raw_version, set_version] = useSetting('bible-version');
    const version = typeof raw_version === 'string' && raw_version ? raw_version : DEFAULT_BIBLE_VERSION;
    return [version, set_version];
}

export function BibleVersionPicker({ showLabel = false, className }: { showLabel?: boolean; className?: string }) {
    const [version, set_version] = useBibleVersion();
    const [open, set_open] = useState(false);
    const [search, set_search] = useState('');
    const [expanded_language, set_expanded_language] = useState('');
    const query = search.trim();
    const groups = useMemo(() => grouped_bible_versions(query), [query]);
    const searching = query.length > 0;
    const selected_language = useMemo(() => BIBLE_VERSIONS.find((item) => item.code === version)?.language ?? BIBLE_VERSIONS[0].language, [version]);

    const open_dialog = () => {
        set_search('');
        set_expanded_language(selected_language);
        set_open(true);
    };

    const select_version = (code: string) => {
        set_version(code);
        set_open(false);
    };

    const toggle_language = (language: string) => {
        set_expanded_language((current) => (current === language ? '' : language));
    };

    return (
        <span className={clsx('bible-version-picker', className)}>
            {showLabel ? <span className="bible-version-label">{t`Bible version`}</span> : null}
            <Button
                size="small"
                variant="outlined"
                className="bible-version-button"
                onClick={open_dialog}
                aria-label={t`Bible version`}
                title={t`Bible version`}
            >
                {version}
            </Button>
            {open ? (
                <AppDialog
                    open
                    onClose={() => set_open(false)}
                    title={t`Bible version`}
                    fullWidth
                    maxWidth="sm"
                    contentDividers
                    actions={<Button onClick={() => set_open(false)}>{t`Cancel`}</Button>}
                >
                    <TextField
                        autoFocus
                        fullWidth
                        size="small"
                        label={t`Search`}
                        value={search}
                        onChange={(e) => set_search(e.target.value)}
                        className="bible-version-search"
                    />
                    {groups.length > 0 ? (
                        <List dense disablePadding className="bible-version-list">
                            {groups.map((group) => {
                                const expanded = searching || expanded_language === group.language;
                                return (
                                    <Fragment key={group.language}>
                                        {searching ? (
                                            <ListSubheader disableSticky className="bible-version-language-header">
                                                <span>{group.language}</span>
                                                <span className="bible-version-language-count">{group.versions.length}</span>
                                            </ListSubheader>
                                        ) : (
                                            <ListItem disablePadding>
                                                <ListItemButton
                                                    className="bible-version-language-toggle"
                                                    onClick={() => toggle_language(group.language)}
                                                    aria-expanded={expanded}
                                                    aria-label={`${group.language} (${group.versions.length})`}
                                                >
                                                    <span className="bible-version-language-name">{group.language}</span>
                                                    <span className="bible-version-language-count">{group.versions.length}</span>
                                                    {expanded ? <Icon.ExpandLess fontSize="small" /> : <Icon.ExpandMore fontSize="small" />}
                                                </ListItemButton>
                                            </ListItem>
                                        )}
                                        {expanded
                                            ? group.versions.map((item) => (
                                                  <ListItem key={item.code} disablePadding>
                                                      <ListItemButton
                                                          className="bible-version-item"
                                                          selected={item.code === version}
                                                          onClick={() => select_version(item.code)}
                                                      >
                                                          <ListItemText primary={item.name} secondary={item.code} />
                                                      </ListItemButton>
                                                  </ListItem>
                                              ))
                                            : null}
                                    </Fragment>
                                );
                            })}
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
