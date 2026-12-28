import { t } from '@lingui/core/macro';
import { Alert, Button, CircularProgress, LinearProgress, List, ListItem, ListSubheader, TextField } from '@mui/material';
import { memo, useCallback, useDeferredValue, useEffect, useMemo, useState, type Dispatch, type SetStateAction } from 'react';
import { useIsPlayerMode } from '../app-mode';
import { AppDialog } from '../component/app-dialog';
import { ThinPage } from '../component/basic';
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
    selected: boolean;
    onChange: (code: DBLangCode, selected: boolean) => void;
}

const CHECKBOX_CHECKED_PATH =
    'M19 3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.11 0 2-.89 2-2V5c0-1.1-.89-2-2-2zm-9 14l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z';
const CHECKBOX_UNCHECKED_PATH = 'M19 5v14H5V5h14m0-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2z';

// Lightweight row: this list can contain ~100 languages and MUI's ListItem/
// Checkbox components made the initial render slow enough to block scrolling.
const LangSelector = memo(function LangSelector({ code, content, count, selected, onChange }: LangSelectorProps) {
    const toggleLang = () => onChange(code, !selected);

    return (
        <li className="lang-selector-item">
            <button type="button" role="checkbox" aria-checked={selected} className="lang-selector-button" onClick={toggleLang}>
                <span className="lang-selector-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" className="lang-selector-checkbox" focusable="false">
                        <path d={selected ? CHECKBOX_CHECKED_PATH : CHECKBOX_UNCHECKED_PATH} />
                    </svg>
                </span>
                <span className="lang-selector-label">{content}</span>
            </button>
            <span className="lang-selector-count">{count}</span>
        </li>
    );
});

function LanguageSelectorGroup({
    entries,
    selectedLangs,
    onChange,
}: {
    entries: DbLangEntry[];
    selectedLangs: Set<DBLangCode>;
    onChange: (code: DBLangCode, selected: boolean) => void;
}) {
    const is_player = useIsPlayerMode();
    return (
        <>
            {entries.map((l) => (
                <LangSelector
                    key={l.code}
                    code={l.code}
                    content={lang_name(l.code)}
                    count={is_player ? l.quality_mp3_count : l.count}
                    selected={selectedLangs.has(l.code)}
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
    setSelectedLangs: Dispatch<SetStateAction<Set<DBLangCode>>>;
}) => {
    const [filterText, setFilterText] = useState('');
    // Use deferred value to debounce the filter and avoid blocking typing
    const deferredFilterText = useDeferredValue(filterText);
    const is_player = useIsPlayerMode();
    const visibleLangs = useMemo(() => (all_langs ?? []).filter((entry) => (is_player ? entry.quality_mp3_count : entry.count) > 0), [all_langs, is_player]);

    useEffect(() => {
        if (!visibleLangs.length) return;
        setSelectedLangs((prev) => {
            const visibleCodes = new Set(visibleLangs.map((entry) => entry.code));
            const next = new Set<DBLangCode>();
            // Preserve selections that are hidden in this mode (for example
            // languages without quality MP3s in Player mode).
            for (const code of prev) {
                if (!visibleCodes.has(code)) next.add(code);
            }
            for (const entry of all_langs ?? []) {
                if (entry.selected && !visibleCodes.has(entry.code)) next.add(entry.code);
            }
            for (const entry of visibleLangs) {
                if (entry.selected) next.add(entry.code);
            }
            return next;
        });
    }, [visibleLangs, all_langs, setSelectedLangs]);

    const updateSelectedLangs = useCallback(
        (code: DBLangCode, val: boolean) => {
            setSelectedLangs((prev) => {
                if (prev.has(code) === val) return prev;
                const newSelectedLangs = new Set(prev);
                if (val) newSelectedLangs.add(code);
                else newSelectedLangs.delete(code);
                return newSelectedLangs;
            });
        },
        [setSelectedLangs],
    );

    const sortedLangs = useMemo(() => {
        if (!visibleLangs.length) return [];
        const sorted = [...visibleLangs];
        sorted.sort((a, b) => LOCALE_SORT(lang_name(a.code), lang_name(b.code)));
        return sorted;
    }, [visibleLangs]);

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
        <div className="db-langs-selector">
            <List dense>
                <ListSubheader disableSticky>{t`Top languages in your area`}</ListSubheader>
                <LanguageSelectorGroup entries={topLangs} selectedLangs={selectedLangs} onChange={updateSelectedLangs} />
            </List>

            <List dense>
                <ListSubheader disableSticky>{t`Other languages`}</ListSubheader>
                <ListItem disablePadding>
                    <TextField
                        label={t`Filter`}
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
        </div>
    );
};

function DbLanguageSelector({
    alreadySetup,
    selectedLangs,
    setSelectedLangs,
}: {
    alreadySetup: boolean;
    selectedLangs: Set<DBLangCode>;
    setSelectedLangs: Dispatch<SetStateAction<Set<DBLangCode>>>;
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

        getDbLangs({ alreadySetup, lang_name, ui_lang: appLang })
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
            <div className="db-langs-loading">
                <CircularProgress />
            </div>
        );
    }

    if (error || !all_langs?.length) {
        return (
            <div className="db-langs-error">
                <Alert severity="error">
                    {t`There was an error downloading or installing the song databases. Either your device has run out of space or you have a problem with your internet connection. Please check and try again.`}
                </Alert>
                <Button variant="contained" color="primary" onClick={() => setAttempt((a) => a + 1)}>
                    {t`Retry`}
                </Button>
            </div>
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
            // Pass a progress callback so populate_db also removes languages
            // that were deselected rather than skipping because songs already
            // exist in the database.
            await db.populate_db(false, () => {});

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
            <div className="db-langs-progress">
                <div className="db-langs-progress-label">{t`Updating the database...`}</div>
                <LinearProgress variant="determinate" value={progressPerc * 100} />
                <div>{Math.floor(progressPerc * 100)}%</div>
            </div>
        );
    }

    if (downloadError) {
        return (
            <div className="db-langs-selector">
                <Alert severity="error">
                    {t`There was an error downloading or installing the song databases. Either your device has run out of space or you have a problem with your internet connection. Please check and try again.`}
                </Alert>
                <Button color="primary" variant="contained" fullWidth size="large" disabled={selectedLangs.size == 0} onClick={updateDbLangs}>
                    {t`Retry`}
                </Button>
            </div>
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
        <AppDialog
            open={!closed}
            onClose={handleClose}
            fullWidth
            maxWidth="sm"
            title={t`Choose Song Languages`}
            contentClassName="dialog-input-content"
            contentDividers
            actions={<DbUpdateButton onClose={handleClose} selectedLangs={selectedLangs} />}
        >
            <DbLanguageSelector alreadySetup={true} selectedLangs={selectedLangs} setSelectedLangs={setSelectedLangs} />
        </AppDialog>
    );
};

export const PageDbLangs = ({ onClose }: { onClose?: () => void }) => {
    const [selectedLangs, setSelectedLangs] = useState<Set<DBLangCode>>(new Set());

    return (
        <div className="db-langs-page">
            <TopBar title={t`Choose Song Languages`} noMenu />
            <ThinPage>
                <div className="db-langs-page-content">
                    <DbLanguageSelector alreadySetup={false} selectedLangs={selectedLangs} setSelectedLangs={setSelectedLangs} />
                </div>
            </ThinPage>
            <div className="db-langs-page-spacer" /> {/* TODO: set height according to the button size */}
            <div className="db-langs-page-footer">
                <DbUpdateButton selectedLangs={selectedLangs} onClose={onClose} />
            </div>
        </div>
    );
};
