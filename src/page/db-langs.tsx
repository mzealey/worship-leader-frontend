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
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { DialogTitleWithClose, ListCheckbox, ThinPage } from '../component/basic';
import { send_ui_notification } from '../component/notify';
import { TopBar } from '../component/top-bar';
import { DB_AVAILABLE } from '../db';
import type { DbLangEntry } from '../db-language-utils';
import { getDbLangs } from '../db-language-utils';
import { save_db_chosen_langs } from '../db/common';
import type { DBLangCode } from '../lang-types';
import { useAppLang, useTranslation } from '../langpack';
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
    const { lang_name } = useTranslation();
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
    const { t, lang_name } = useTranslation();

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
    }, [all_langs, lang_name]);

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
            <p>{t('db-langs-intro')}</p>

            <List dense>
                <ListSubheader disableSticky>{t('db-langs-top-languages')}</ListSubheader>
                <LanguageSelectorGroup entries={topLangs} selectedLangs={selectedLangs} onChange={updateSelectedLangs} />
            </List>

            <List dense>
                <ListSubheader disableSticky>{t('db-langs-other-languages')}</ListSubheader>
                <ListItem disablePadding>
                    <TextField
                        label={t('choose_language')}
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
    const { t, lang_name } = useTranslation();
    const { appLang } = useAppLang();
    const lang_name_ref = useRef(lang_name);
    const [attempt, setAttempt] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const [all_langs, setAllLangs] = useState<DbLangEntry[] | undefined>(undefined);

    useEffect(() => {
        lang_name_ref.current = lang_name;
    }, [lang_name]);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setError(false);

        getDbLangs({ alreadySetup, lang_name: (code) => lang_name_ref.current(code) })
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
                    {t('db-langs-download-error')}
                </Alert>
                <Button variant="contained" color="primary" onClick={() => setAttempt((a) => a + 1)}>
                    {t('retry')}
                </Button>
            </Box>
        );
    }

    return <DbLanguageSelectorInner all_langs={all_langs} selectedLangs={selectedLangs} setSelectedLangs={setSelectedLangs} />;
}

function DbUpdateButton({ onClose, selectedLangs }: { onClose?: () => void; selectedLangs: Set<DBLangCode> }) {
    const { t } = useTranslation();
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

            send_ui_notification({ message_code: 'db-langs-update-succeeded' });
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
                    {t('db-langs-download-error')}
                </Alert>
                <Button color="primary" variant="contained" fullWidth size="large" disabled={selectedLangs.size == 0} onClick={updateDbLangs}>
                    {t('retry')}
                </Button>
            </Box>
        );
    }

    return (
        <Button color="primary" variant="contained" fullWidth size="large" disabled={selectedLangs.size == 0} onClick={updateDbLangs}>
            {t('button-update-db-langs')}
        </Button>
    );
}

interface DialogDbLangsProps {
    onClose?: () => void;
}

export const DialogDbLangs = ({ onClose }: DialogDbLangsProps) => {
    const { t } = useTranslation();
    const { closed, handleClose } = useDialog(onClose);

    const [selectedLangs, setSelectedLangs] = useState<Set<DBLangCode>>(new Set());

    return (
        <Dialog open={!closed} onClose={handleClose} fullWidth maxWidth="sm">
            <DialogTitleWithClose handleClose={handleClose}>{t('db_langs_title')}</DialogTitleWithClose>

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
    const { t } = useTranslation();
    const [selectedLangs, setSelectedLangs] = useState<Set<DBLangCode>>(new Set());

    return (
        <Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <TopBar title={t('db_langs_title')} noMenu />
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
