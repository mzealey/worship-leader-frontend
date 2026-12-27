import { t } from '@lingui/core/macro';
import { Button, List, ListItem, ListItemButton, ListItemText, TextField, Typography } from '@mui/material';
import { useMemo, useState } from 'react';
import { AppDialog } from '../component/app-dialog';
import { lang_name } from '../i18n';
import { useDialog } from '../use-dialog';

export interface PageLanguageSelectProps {
    value?: string;
    languages: string[];
    onSelect: (lang: string) => void;
    onEnableMoreLanguages?: () => void;
    onClose?: () => void;
}

export const PageLanguageSelect = ({ value, languages, onSelect, onEnableMoreLanguages, onClose }: PageLanguageSelectProps) => {
    const { closed, handleClose } = useDialog(onClose);
    const [search, setSearch] = useState('');
    const selected = value || 'all';
    const query = search.trim().toLocaleLowerCase();

    const all_label = t`All Languages`;
    const more_label = t`Enable More Languages`;

    const filtered_languages = useMemo(
        () => languages.filter((code) => !query || lang_name(code).toLocaleLowerCase().includes(query) || code.toLocaleLowerCase().includes(query)),
        [languages, query],
    );

    const show_all = !query || all_label.toLocaleLowerCase().includes(query) || 'all'.includes(query);
    const show_more = !!onEnableMoreLanguages && (!query || more_label.toLocaleLowerCase().includes(query));
    const has_results = show_all || show_more || filtered_languages.length > 0;

    const select_language = (lang: string) => {
        onSelect(lang);
        handleClose();
    };

    return (
        <AppDialog
            open={!closed}
            onClose={handleClose}
            fullWidth
            maxWidth="sm"
            title={t`Choose Song Languages`}
            contentClassName="dialog-input-content"
            contentDividers
            actions={<Button onClick={handleClose}>{t`Cancel`}</Button>}
        >
            <TextField
                autoFocus
                fullWidth
                size="small"
                label={t`Search`}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="language-select-search"
            />
            {has_results ? (
                <List dense disablePadding className="language-select-list">
                    {show_all ? (
                        <ListItem disablePadding>
                            <ListItemButton selected={selected === 'all'} onClick={() => select_language('all')}>
                                <ListItemText primary={all_label} />
                            </ListItemButton>
                        </ListItem>
                    ) : null}
                    {show_more ? (
                        <ListItem disablePadding>
                            <ListItemButton
                                onClick={() => {
                                    onEnableMoreLanguages?.();
                                    handleClose();
                                }}
                            >
                                <ListItemText primary={more_label} />
                            </ListItemButton>
                        </ListItem>
                    ) : null}
                    {filtered_languages.map((code) => (
                        <ListItem key={code} disablePadding>
                            <ListItemButton selected={selected === code} onClick={() => select_language(code)}>
                                <ListItemText primary={lang_name(code)} />
                            </ListItemButton>
                        </ListItem>
                    ))}
                </List>
            ) : (
                <Typography component="p" variant="body2" className="language-select-empty">
                    {t`No results found`}
                </Typography>
            )}
        </AppDialog>
    );
};
