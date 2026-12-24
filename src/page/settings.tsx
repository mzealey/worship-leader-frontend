import { t } from '@lingui/core/macro';
import { Alert, Button, FormControlLabel, LinearProgress, Switch, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useAppMode } from '../app-mode';
import { copy_to_clipboard } from '../clipboard';
import { ImageButton, ThinPage } from '../component/basic';
import { ChordColorPicker } from '../component/chord-color-picker';
import * as Icon from '../component/icons';
import { send_ui_notification } from '../component/notify';
import { PresentationPreview } from '../component/presentation-preview';
import { SongViewOptionsContent } from '../component/song-view-options';
import { TopBar } from '../component/top-bar';
import { UILanguageChooser } from '../component/uilanguagechooser';
import * as dbModule from '../db';
import { may_support_offline, switch_db_api } from '../db-init';
import { get_presentation, useCast } from '../dual-present';
import { eventSocket } from '../event-socket';
import { APP_VERSION, BUILD_DATE, BUILD_TYPE, get_client_type, get_uuid, GIT_SHA } from '../globals';

import { get_meta_db_update_ts } from '../meta-db';
import { persistentStorage } from '../persistent-storage.es5';
import type { Settings } from '../settings-store';
import { useSetting } from '../settings-store';
import { capitalize_first, date_as_utc, is_cordova } from '../util';
import { DialogDbLangs } from './db-langs';
import { PageSetImportExport } from './dialog-set-import-export';

interface VersionOptions {
    db?: string;
    db_load_errors?: string;
}

// Uses local state; could be lifted to Zustand store for sharing across components
const SettingsPageVersion = () => {
    const [options, setOptions] = useState<VersionOptions>({});

    useEffect(() => {
        const updateDbInfo = () => {
            dbModule.DB_AVAILABLE.then((db) => {
                setOptions((prev) => {
                    const newOptions = { ...prev };
                    newOptions.db = db.get_version_string();
                    if (db.db_load_errs) {
                        newOptions.db_load_errors = Array.isArray(db.db_load_errs) ? db.db_load_errs.join(',') : db.db_load_errs;
                    }
                    return newOptions;
                });
            });
        };

        updateDbInfo();

        const subscription = dbModule.on_db_change.subscribe(() => {
            updateDbInfo();
        });

        return () => subscription.unsubscribe();
    }, []);

    const lines: Record<string, string> = {
        persistent_storage: persistentStorage.type(),
        code: get_uuid(),
        client: get_client_type(),
        version: APP_VERSION,
        build_date: BUILD_DATE,
        git_sha: GIT_SHA,
        build: BUILD_TYPE,
        current_ts: date_as_utc(new Date()),
        meta_ts: date_as_utc(new Date(get_meta_db_update_ts() ?? 0)),
        offline_status: navigator.onLine ? 'online' : 'offline',
        event_socket: eventSocket.type(),
        ...(options.db ? { db: options.db } : {}),
        ...(options.db_load_errors ? { db_load_errors: options.db_load_errors } : {}),
    };

    const [copied, setCopied] = useState(false);
    const copy_reset_ref = useRef<ReturnType<typeof setTimeout> | null>(null);
    const version_text = Object.keys(lines)
        .map((line) => `${line}: ${lines[line].replace(/,/g, ', ')}`)
        .join('\n');

    useEffect(() => {
        return () => {
            if (copy_reset_ref.current) clearTimeout(copy_reset_ref.current);
        };
    }, []);

    const copy_version = async () => {
        if (!(await copy_to_clipboard(version_text))) return;
        setCopied(true);
        send_ui_notification({ message: t`Copied` });
        if (copy_reset_ref.current) clearTimeout(copy_reset_ref.current);
        copy_reset_ref.current = setTimeout(() => {
            copy_reset_ref.current = null;
            setCopied(false);
        }, 2000);
    };

    return (
        <div className="settings-version-wrap">
            <pre className="settings-version">{version_text}</pre>
            <Button
                variant="outlined"
                size="small"
                className="settings-version-copy"
                startIcon={copied ? <Icon.Copied /> : <Icon.Copy />}
                onClick={copy_version}
            >
                {copied ? t`Copied` : t`Copy`}
            </Button>
        </div>
    );
};

const SettingSwitch = ({ setting, label }: { setting: keyof Settings; label: string }) => {
    const [isSet, setSetting] = useSetting(setting) as [boolean, (_isSet: boolean) => void];

    return (
        <FormControlLabel
            className="settings-label"
            label={label}
            labelPlacement="start"
            control={<Switch checked={isSet} onChange={(_e, checked) => setSetting(checked)} />}
        />
    );
};

const HideLyricsSwitch = () => {
    const [displayLyrics, setDisplayLyrics] = useSetting('display-lyrics');

    return (
        <FormControlLabel
            className="settings-label"
            label={t`Hide lyrics`}
            labelPlacement="start"
            control={<Switch checked={!displayLyrics} onChange={(_e, checked) => setDisplayLyrics(!checked)} />}
        />
    );
};

interface ReloadDBBtnProps {
    fullWidth?: boolean;
}

const ReloadDBBtn = (props: ReloadDBBtnProps) => {
    const [inProgress, setInProgress] = useState<boolean>(false);
    const [progressPerc, setProgressPerc] = useState<number>(0);

    const reloaddb = async () => {
        setInProgress(true);
        setProgressPerc(0);

        const finished = (message: string) => {
            setInProgress(false);
            send_ui_notification({ message });
        };

        try {
            const db = await dbModule.DB;
            await db.refresh_languages(false, true, (perc: number) => setProgressPerc(perc));
            finished(t`Database updated`);
        } catch (e) {
            finished(t`Database update failed, please check your internet connection`);
        }
    };

    if (inProgress) {
        return (
            <div className="settings-reload">
                <div className="settings-reload-label">{t`Updating the database...`}</div>
                <LinearProgress variant="determinate" value={(progressPerc || 0) * 100} />
                <div>{Math.floor((progressPerc || 0) * 100)}%</div>
            </div>
        );
    }

    return (
        <Button color="primary" variant="contained" onClick={reloaddb} {...props}>
            {t`Update Songs`}
        </Button>
    );
};

const DAY_MS = 24 * 60 * 60 * 1000;

export function days_until(ts: number, now = Date.now()): number {
    const start_of_day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    return Math.max(0, Math.round((start_of_day(new Date(ts)) - start_of_day(new Date(now))) / DAY_MS));
}

const SettingsSection = ({ title, children }: { title: string; children: ReactNode }) => (
    <section className="settings-section">
        <Typography component="h2" variant="subtitle1" className="settings-section-heading">
            {title}
        </Typography>
        <div className="settings-section-content">{children}</div>
    </section>
);

function DatabaseAutoUpdateInfo({ next_update_ts }: { next_update_ts: number | null }) {
    if (next_update_ts === null) return null;
    const days = days_until(next_update_ts);
    let text: string;
    if (days <= 0) text = t`The database automatically updates every 7 days when you open the app. The next update will be due today`;
    else if (days === 1) text = t`The database automatically updates every 7 days when you open the app. The next update will be due tomorrow`;
    else text = t`The database automatically updates every 7 days when you open the app. The next automatic update will be in ${days} days`;
    return (
        <Typography component="p" variant="body2" color="text.secondary" className="settings-db-update-info">
            {text}
        </Typography>
    );
}

const DbOptionLabel = ({ text }: { text: string }) => {
    const separator = text.search(/[:：՝]/);
    if (separator === -1) return <>{text}</>;

    const title = capitalize_first(text.slice(0, separator).trim());
    const detail = capitalize_first(text.slice(separator + 1).trim());
    return (
        <span className="settings-db-option">
            <Typography component="span" variant="body1" className="settings-db-option-title">
                {title}
            </Typography>
            <Typography component="span" variant="body2" color="text.secondary" className="settings-db-option-detail">
                {detail}
            </Typography>
        </span>
    );
};

export const PageSettings = () => {
    const show_cast_scan = useCast((state) => state.supported && !state.available);
    const appMode = useAppMode();
    const isPlayer = appMode === 'player';
    const [, setModeSetting] = useSetting('app-mode');
    const [theme, setTheme] = useSetting('theme');
    const [presentationChordColor, setPresentationChordColor] = useSetting('presentation-chord-color');
    const [presentationPosition, setPresentationPosition] = useSetting('presentation-position');
    const [showChordsInPresentation] = useSetting('show-chords-in-presentation');
    const [dbType, setDbType] = useState<string>('');
    const [nextUpdateTs, setNextUpdateTs] = useState<number | null>(null);
    const [showDbLang, setShowDbLang] = useState<boolean>(false);
    const [showImportExport, setShowImportExport] = useState<boolean>(false);
    const [switchingDb, setSwitchingDb] = useState<boolean>(false);
    const [switchProgress, setSwitchProgress] = useState<number>(0);
    const [failedDbSwitch, setFailedDbSwitch] = useState<string | undefined>(undefined);

    useEffect(() => {
        const updateDbInfo = () => {
            dbModule.DB_AVAILABLE.then((db) => {
                setDbType(db.type());
                setNextUpdateTs(db.get_next_db_update_ts());
            });
        };

        updateDbInfo();
        const dbChangeSubscription = dbModule.on_db_change.subscribe(updateDbInfo);
        const dbLangsSubscription = dbModule.on_db_languages_update.subscribe(updateDbInfo);

        return () => {
            dbChangeSubscription.unsubscribe();
            dbLangsSubscription.unsubscribe();
        };
    }, []);

    const switch_db_type = useCallback(async (newDbType: string) => {
        setSwitchingDb(true);
        setSwitchProgress(0);
        setFailedDbSwitch(undefined);
        try {
            await switch_db_api(newDbType === 'offline', true, (progress) => setSwitchProgress(progress));
        } catch (e) {
            console.error('Failed to switch database:', e);
            setFailedDbSwitch(newDbType);
        } finally {
            setSwitchingDb(false);
        }
    }, []);

    return (
        <ThinPage>
            <div className="settings-page">
                <TopBar title={t`Settings`}>
                    <ImageButton component="a" href="mailto:contact@worshipleaderapp.com" icon={Icon.Mail}>
                        {t`Contact`}
                    </ImageButton>
                </TopBar>
                <div className="settings-content">
                    <SettingsSection title={t`App`}>
                        <div className="settings-field">
                            <span className="settings-field-label">{t`App mode`}</span>
                            <ToggleButtonGroup
                                exclusive
                                size="small"
                                value={appMode}
                                onChange={(_e, value) => {
                                    if (value !== null) setModeSetting(value);
                                }}
                                className="settings-control"
                                aria-label={t`App mode`}
                            >
                                <ToggleButton value="worship">
                                    <Icon.CoPresent className="settings-mode-icon" />
                                    {t`Worship Leader`}
                                </ToggleButton>
                                <ToggleButton value="player">
                                    <Icon.Headphones className="settings-mode-icon" />
                                    {t`Player`}
                                </ToggleButton>
                            </ToggleButtonGroup>
                        </div>

                        <FormControlLabel
                            className="settings-label settings-language-label"
                            label={t`App language`}
                            labelPlacement="start"
                            control={<UILanguageChooser className="settings-control" />}
                        />

                        <div className="settings-field">
                            <span className="settings-field-label">{t`Theme`}</span>
                            <ToggleButtonGroup
                                exclusive
                                size="small"
                                value={theme}
                                onChange={(_e, value) => {
                                    if (value !== null) setTheme(value as Settings['theme']);
                                }}
                                className="settings-control settings-theme-group"
                                aria-label={t`Theme`}
                            >
                                <ToggleButton value="">
                                    <span className="theme-swatch theme-swatch-auto" aria-hidden="true" />
                                    {t`Default on device mode`}
                                </ToggleButton>
                                <ToggleButton value="light">
                                    <span className="theme-swatch theme-swatch-light" aria-hidden="true" />
                                    {t`Light mode`}
                                </ToggleButton>
                                <ToggleButton value="paper">
                                    <span className="theme-swatch theme-swatch-paper" aria-hidden="true" />
                                    Hymnal
                                </ToggleButton>
                                <ToggleButton value="dark">
                                    <span className="theme-swatch theme-swatch-dark" aria-hidden="true" />
                                    {t`Dark mode`}
                                </ToggleButton>
                                <ToggleButton value="dusk">
                                    <span className="theme-swatch theme-swatch-dusk" aria-hidden="true" />
                                    Vesper
                                </ToggleButton>
                            </ToggleButtonGroup>
                        </div>

                        {isPlayer ? (
                            <div className="settings-list">
                                <HideLyricsSwitch />
                            </div>
                        ) : (
                            <>
                                <div className="settings-list">
                                    <SettingSwitch setting="show-key-in-list" label={t`Show key, time signature and tempo in song list`} />
                                    <SettingSwitch setting="hide-toolbar-btn" label={t`Hide top button text to make titles wider`} />
                                </div>

                                <Button
                                    color="primary"
                                    variant="contained"
                                    fullWidth
                                    startIcon={<Icon.ImportExport />}
                                    onClick={() => setShowImportExport(true)}
                                >
                                    {t`Import/Export`}
                                </Button>
                            </>
                        )}
                    </SettingsSection>

                    <SettingsSection title={t`Languages`}>
                        {showDbLang ? <DialogDbLangs onClose={() => setShowDbLang(false)} /> : null}
                        <Button color="primary" variant="contained" onClick={() => setShowDbLang(true)} fullWidth>
                            {t`Choose Song Languages`}
                        </Button>
                    </SettingsSection>

                    {!isPlayer && is_cordova() && window.plugins && window.plugins.insomnia ? (
                        <SettingsSection title={t`Display`}>
                            <div className="settings-list">
                                <SettingSwitch setting="poweron" label={t`Don't allow screen to turn off while using program`} />
                            </div>
                        </SettingsSection>
                    ) : null}

                    {!isPlayer ? (
                        <>
                            <SettingsSection title={t`View options`}>
                                <SongViewOptionsContent />
                            </SettingsSection>

                            <SettingsSection title={t`Presentation`}>
                                <div className="settings-list">
                                    <SettingSwitch setting="show-chords-in-presentation" label={t`Show chords in presentation`} />
                                    {showChordsInPresentation ? (
                                        <div className="settings-field">
                                            <ChordColorPicker
                                                color={presentationChordColor}
                                                onChange={setPresentationChordColor}
                                                label={t`Presentation chord colour`}
                                            />
                                        </div>
                                    ) : null}
                                    <SettingSwitch setting="show-verses-separately" label={t`Show verses separately`} />
                                    <div className="settings-field">
                                        <span className="settings-field-label">{t`Position`}</span>
                                        <ToggleButtonGroup
                                            exclusive
                                            size="small"
                                            value={presentationPosition}
                                            onChange={(_e, value) => {
                                                if (value !== null) setPresentationPosition(value as Settings['presentation-position']);
                                            }}
                                            className="settings-control"
                                            aria-label={t`Position`}
                                        >
                                            <ToggleButton value="top">{t`Top`}</ToggleButton>
                                            <ToggleButton value="middle">{t`Middle`}</ToggleButton>
                                        </ToggleButtonGroup>
                                    </div>
                                </div>
                                {show_cast_scan ? (
                                    <Button color="primary" variant="contained" fullWidth onClick={() => get_presentation().then((p) => p.enter_cast_mode())}>
                                        {t`Rescan for wireless screens`}
                                    </Button>
                                ) : null}
                                <PresentationPreview />
                            </SettingsSection>
                        </>
                    ) : null}

                    {may_support_offline() && (
                        <SettingsSection title={t`Database`}>
                            <div className="settings-field">
                                <span className="settings-field-label">{t`Song Database`}</span>
                                <ToggleButtonGroup
                                    exclusive
                                    size="small"
                                    value={dbType}
                                    disabled={switchingDb}
                                    onChange={(_e, value) => {
                                        if (value && value !== dbType) switch_db_type(value);
                                    }}
                                    className="settings-control"
                                    aria-label={t`Song Database`}
                                >
                                    <ToggleButton value="online">
                                        <DbOptionLabel text={t`Online: All languages, but requires internet connection and is slower`} />
                                    </ToggleButton>
                                    <ToggleButton value="offline">
                                        <DbOptionLabel text={t`Offline: Download language packs for offline usage`} />
                                    </ToggleButton>
                                </ToggleButtonGroup>
                                {switchingDb ? (
                                    <LinearProgress className="settings-progress" variant="determinate" value={Math.round(switchProgress * 100)} />
                                ) : null}
                                {failedDbSwitch ? (
                                    <Alert
                                        severity="error"
                                        className="settings-alert"
                                        action={
                                            <Button color="inherit" size="small" disabled={switchingDb} onClick={() => switch_db_type(failedDbSwitch)}>
                                                {t`Retry`}
                                            </Button>
                                        }
                                    >
                                        {t`Database update failed, please check your internet connection`}
                                    </Alert>
                                ) : null}
                            </div>

                            {dbType === 'offline' ? <DatabaseAutoUpdateInfo next_update_ts={nextUpdateTs} /> : null}

                            {dbType === 'offline' && <ReloadDBBtn fullWidth />}
                        </SettingsSection>
                    )}

                    <SettingsSection title={t`App information`}>
                        <SettingsPageVersion />
                    </SettingsSection>
                </div>

                {showImportExport ? <PageSetImportExport onClose={() => setShowImportExport(false)} /> : null}
            </div>
        </ThinPage>
    );
};
