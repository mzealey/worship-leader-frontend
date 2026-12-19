import { t } from '@lingui/core/macro';
import {
    Alert,
    Box,
    Button,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    Grid,
    LinearProgress,
    List,
    ListItem,
    ListItemButton,
    ListItemIcon,
    ListItemText,
    ListSubheader,
    TextField,
    Typography,
} from '@mui/material';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { DialogTitleWithClose, ListCheckbox, ThinPage } from '../component/basic';
import { send_ui_notification } from '../component/notify';
import { TopBar } from '../component/top-bar';
import { DB_AVAILABLE } from '../db';
import type { DbLangEntry } from '../db-language-utils';
import { getDbLangs } from '../db-language-utils';
import { save_db_chosen_langs } from '../db/common';
import { lang_name, useAppLang } from '../i18n';
import type { DBLangCode } from '../lang-types';

import { LOCALE_SORT } from '../sort-helpers';
import { unidecode } from '../unidecode';
import { useDialog } from '../use-dialog';

interface LangSelectorProps {
    code: DBLangCode;
    content: string;
    count: number;
    defaultValue: boolean;
    onChange: (code: DBLangCode, selected: boolean) => void;
}

const LangSelector = ({ code, content, count, defaultValue, onChange }: LangSelectorProps) => {
    const [selected, setSelected] = useState(false);

    useEffect(() => {
        setSelected(defaultValue);
    }, [defaultValue]);

    const toggleLang = () => {
        const newSelected = !selected;
        setSelected(newSelected);
        onChange(code, newSelected);
    };

    return (
        <ListItem disablePadding secondaryAction={count}>
            <ListItemButton onClick={toggleLang}>
                <ListItemIcon>
                    <ListCheckbox checked={!!selected} />
                </ListItemIcon>
                <ListItemText primary={content} />
            </ListItemButton>
        </ListItem>
    );
};

function LanguageSelectorGroup({
    entries,
    selectedLangs,
    onChange,
}: {
    entries: DbLangEntry[];
    selectedLangs: Set<DBLangCode>;
    onChange: (code: DBLangCode, selected: boolean) => void;
}) {
    return (
        <>
            {entries.map((l) => (
                <LangSelector
                    key={l.code}
                    code={l.code}
                    content={lang_name(l.code)}
                    count={l.count}
                    defaultValue={selectedLangs.has(l.code)}
                    onChange={onChange}
                />
            ))}
        </>
    );
}

const DbLanguageSelectorInner = ({
    all_langs,
    selectedLangs,
    setSelectedLangs,
}: {
    all_langs: DbLangEntry[];
    selectedLangs: Set<DBLangCode>;
    setSelectedLangs: (selectedLangs: Set<DBLangCode>) => void;
}) => {
    const [filterText, setFilterText] = useState('');
    // Use deferred value to debounce the filter and avoid blocking typing
    const deferredFilterText = useDeferredValue(filterText);

    useEffect(() => {
        if (all_langs?.length) {
            setSelectedLangs(new Set(all_langs.filter((e) => e.selected).map((e) => e.code)));
        }
    }, [all_langs, setSelectedLangs]);

    const updateSelectedLangs = (code: DBLangCode, val: boolean) => {
        const newSelectedLangs = new Set(selectedLangs);
        if (val) newSelectedLangs.add(code);
        else newSelectedLangs.delete(code);
        setSelectedLangs(newSelectedLangs);
    };

    const sortedLangs = useMemo(() => {
        if (!all_langs?.length) return [];
        const sorted = [...all_langs];
        sorted.sort((a, b) => LOCALE_SORT(lang_name(a.code), lang_name(b.code)));
        return sorted;
    }, [all_langs]);

    const { topLangs, bottomLangs } = useMemo(() => {
        if (!sortedLangs.length) return { topLangs: [], bottomLangs: [] };
        const top = sortedLangs.filter((e) => e.position === 'top');
        const bottom = sortedLangs.filter((e) => e.position === 'bottom');
        return { topLangs: top, bottomLangs: bottom };
    }, [sortedLangs]);

    const filteredBottomLangs = useMemo(() => {
        if (!deferredFilterText) return bottomLangs;
        return bottomLangs.filter((e) => e.unidecoded.includes(deferredFilterText) || selectedLangs.has(e.code));
    }, [bottomLangs, deferredFilterText, selectedLangs]);

    return (
        <Box sx={{ width: '100%' }}>
            <p>{t`Please select one or more song databases that you wish to download`}</p>

            <List dense>
                <ListSubheader disableSticky>{t`Top languages in your area`}</ListSubheader>
                <LanguageSelectorGroup entries={topLangs} selectedLangs={selectedLangs} onChange={updateSelectedLangs} />
            </List>

            <List dense>
                <ListSubheader disableSticky>{t`Other languages`}</ListSubheader>
                <ListItem disablePadding>
                    <TextField
                        label={t`Choose Language`}
                        fullWidth
                        type="search"
                        onChange={(e) => {
                            const value = e.target.value.toLowerCase();
                            // Call unidecode but don't await it - just update when it resolves
                            unidecode(value).then(setFilterText);
                        }}
                    />
                </ListItem>
                <LanguageSelectorGroup entries={filteredBottomLangs} selectedLangs={selectedLangs} onChange={updateSelectedLangs} />
            </List>
        </Box>
    );
};

function DbLanguageSelector({
    alreadySetup,
    selectedLangs,
    setSelectedLangs,
}: {
    alreadySetup: boolean;
    selectedLangs: Set<DBLangCode>;
    setSelectedLangs: (selectedLangs: Set<DBLangCode>) => void;
}) {
    const { appLang } = useAppLang();
    const [attempt, setAttempt] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const [all_langs, setAllLangs] = useState<DbLangEntry[] | undefined>(undefined);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setError(false);

        getDbLangs({ alreadySetup, lang_name })
            .then((langs) => {
                if (cancelled) return;
                if (!langs || !langs.length) {
                    setAllLangs(undefined);
                    setError(true);
                } else {
                    setAllLangs(langs);
                }
            })
            .catch((e) => {
                console.error('Failed to load database languages', e);
                if (!cancelled) {
                    setAllLangs(undefined);
                    setError(true);
                }
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [alreadySetup, attempt, appLang]);

    if (loading) {
        return (
            <Grid
                container
                spacing={0}
                sx={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}
                style={{ minHeight: '50vh', flexGrow: 1 }}
            >
                <CircularProgress />
            </Grid>
        );
    }

    if (error || !all_langs?.length) {
        return (
            <Box sx={{ p: 2, textAlign: 'center' }}>
                <Alert severity="error" sx={{ mb: 2, textAlign: 'left' }}>
                    {t`There was an error downloading or installing the song databases. Either your device has run out of space or you have a problem with your internet connection. Please check and try again.`}
                </Alert>
                <Button variant="contained" color="primary" onClick={() => setAttempt((a) => a + 1)}>
                    {t`Retry`}
                </Button>
            </Box>
        );
    }

    return <DbLanguageSelectorInner all_langs={all_langs} selectedLangs={selectedLangs} setSelectedLangs={setSelectedLangs} />;
}

function DbUpdateButton({ onClose, selectedLangs }: { onClose?: () => void; selectedLangs: Set<DBLangCode> }) {
    const [inProgress, setInProgress] = useState(false);
    const [progressPerc, setProgressPerc] = useState(0);
    const [downloadError, setDownloadError] = useState(false);

    const updateDbLangs = async () => {
        if (!selectedLangs.size) return;

        setInProgress(true);
        setDownloadError(false);
        setProgressPerc(0);
        save_db_chosen_langs(Array.from(selectedLangs));

        try {
            const db = await DB_AVAILABLE;
            await db.refresh_languages(false, false, (progress_perc) => setProgressPerc(progress_perc));
            await db.populate_db();

            if (onClose) onClose();

            send_ui_notification({ message: t`Successfully downloaded and installed your song databases` });
        } catch (e) {
            console.error('Failed to download song databases', e);
            setDownloadError(true);
            setInProgress(false);
        }
    };

    if (inProgress) {
        return (
            <div style={{ flexGrow: 1, backgroundColor: 'white', padding: '20px 20px' }}>
                <LinearProgress variant="determinate" value={progressPerc * 100} />
                <Typography align="center">{Math.floor(progressPerc * 100)}%</Typography>
            </div>
        );
    }

    if (downloadError) {
        return (
            <Box sx={{ width: '100%' }}>
                <Alert severity="error" sx={{ mb: 1, textAlign: 'left' }}>
                    {t`There was an error downloading or installing the song databases. Either your device has run out of space or you have a problem with your internet connection. Please check and try again.`}
                </Alert>
                <Button color="primary" variant="contained" fullWidth size="large" disabled={selectedLangs.size == 0} onClick={updateDbLangs}>
                    {t`Retry`}
                </Button>
            </Box>
        );
    }

    return (
        <Button color="primary" variant="contained" fullWidth size="large" disabled={selectedLangs.size == 0} onClick={updateDbLangs}>
            {t`Update Song Languages`}
        </Button>
    );
}

interface DialogDbLangsProps {
    onClose?: () => void;
}

export const DialogDbLangs = ({ onClose }: DialogDbLangsProps) => {
    const { closed, handleClose } = useDialog(onClose);

    const [selectedLangs, setSelectedLangs] = useState<Set<DBLangCode>>(new Set());

    return (
        <Dialog open={!closed} onClose={handleClose} fullWidth maxWidth="sm">
            <DialogTitleWithClose handleClose={handleClose}>{t`Choose Song Languages`}</DialogTitleWithClose>

            <DialogContent dividers>
                <DbLanguageSelector alreadySetup={true} selectedLangs={selectedLangs} setSelectedLangs={setSelectedLangs} />
            </DialogContent>

            <DialogActions>
                <DbUpdateButton onClose={handleClose} selectedLangs={selectedLangs} />
            </DialogActions>
        </Dialog>
    );
};

export const PageDbLangs = ({ onClose }: { onClose?: () => void }) => {
    const [selectedLangs, setSelectedLangs] = useState<Set<DBLangCode>>(new Set());

    return (
        <Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <TopBar title={t`Choose Song Languages`} noMenu />
            <ThinPage>
                <Box sx={{ flexGrow: 1, display: 'flex', width: '100%' }}>
                    <DbLanguageSelector alreadySetup={false} selectedLangs={selectedLangs} setSelectedLangs={setSelectedLangs} />
                </Box>
            </ThinPage>
            <Box sx={{ height: 60 }} /> {/* TODO: set height according to the button size */}
            <Box sx={{ position: 'fixed', left: 0, right: 0, bottom: 0 }}>
                <DbUpdateButton selectedLangs={selectedLangs} onClose={onClose} />
            </Box>
        </Box>
    );
};
