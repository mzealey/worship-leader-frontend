import { t } from '@lingui/core/macro';
import { Alert, Button, FormControlLabel, LinearProgress, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { open_feedback_dialog } from '../app-feedback';
import { useAppMode } from '../app-mode';
import { AppModeChooser } from '../component/app-mode-chooser';
import { ImageButton, ThinPage } from '../component/basic';
import { CopyButton } from '../component/copy-button';
import * as Icon from '../component/icons';
import { InfoTip } from '../component/info-tip';
import { send_ui_notification } from '../component/notify';
import { PresentationOptions } from '../component/presentation-options';
import { BibleVersionPicker } from '../component/scripture-references';
import { SettingSwitch } from '../component/setting-controls';
import { SongLanguagesControl } from '../component/song-languages-control';
import { SongViewOptionsContent, ViewOptionSwitch } from '../component/song-view-options';
import { TopBar } from '../component/top-bar';
import { UILanguageChooser } from '../component/uilanguagechooser';
import * as dbModule from '../db';
import { may_support_offline, switch_db_api } from '../db-init';
import { eventSocket } from '../event-socket';
import { APP_VERSION, BUILD_DATE, BUILD_TYPE, get_client_type, get_uuid, GIT_SHA } from '../globals';

import { get_meta_db_update_ts } from '../meta-db';
import { persistentStorage } from '../persistent-storage.es5';
import type { Settings } from '../settings-store';
import { useSetting } from '../settings-store';
import { capitalize_first, date_as_utc, is_cordova } from '../util';
import { AboutDialog } from './about';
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

    const version_text = Object.keys(lines)
        .map((line) => `${line}: ${lines[line].replace(/,/g, ', ')}`)
        .join('\n');

    return (
        <div className="settings-version-wrap" dir="ltr">
            <pre className="settings-version">{version_text}</pre>
            <CopyButton text={version_text} className="settings-version-copy" />
        </div>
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
        <Button color="primary" variant="contained" startIcon={<Icon.ReloadSong />} onClick={reloaddb} {...props}>
            {t`Update Songs`}
        </Button>
    );
};

const DAY_MS = 24 * 60 * 60 * 1000;

export function days_until(ts: number, now = Date.now()): number {
    const start_of_day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    return Math.max(0, Math.round((start_of_day(new Date(ts)) - start_of_day(new Date(now))) / DAY_MS));
}

const SettingsSection = ({
    title,
    icon: IconComponent,
    target,
    children,
}: {
    title: string;
    icon?: React.ComponentType<{ className?: string }>;
    target?: string;
    children: ReactNode;
}) => (
    <section className="settings-section" data-help-target={target}>
        <Typography component="h2" variant="subtitle1" className="settings-section-heading">
            {IconComponent ? <IconComponent className="settings-section-icon" /> : null}
            <span>{title}</span>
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
    const appMode = useAppMode();
    const isPlayer = appMode === 'player';
    const [theme, setTheme] = useSetting('theme');
    const [dbType, setDbType] = useState<string>('');
    const [nextUpdateTs, setNextUpdateTs] = useState<number | null>(null);
    const [showImportExport, setShowImportExport] = useState<boolean>(false);
    const [showAbout, setShowAbout] = useState<boolean>(false);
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
                    <ImageButton onClick={open_feedback_dialog} icon={Icon.Feedback} data-help-target="settings-feedback">
                        {t`Send Feedback`}
                    </ImageButton>
                </TopBar>
                <div className="settings-content">
                    <SettingsSection title={t`App`} icon={Icon.Settings} target="settings-app">
                        <FormControlLabel
                            className="settings-label settings-language-label"
                            label={t`App language`}
                            labelPlacement="start"
                            control={<UILanguageChooser className="settings-control" />}
                            data-help-target="settings-app-language"
                        />

                        <div className="settings-field" data-help-target="settings-app-mode">
                            <span className="settings-field-label">{t`App mode`}</span>
                            <AppModeChooser />
                        </div>

                        <div className="settings-field" data-help-target="settings-song-languages">
                            <span className="settings-field-label">{t`Song Languages`}</span>
                            <SongLanguagesControl />
                        </div>

                        <div className="settings-field" data-help-target="settings-theme">
                            <span className="settings-field-label">
                                {t`Theme`}
                                <InfoTip text={t`Choose the app colour scheme. Printing always stays black on white.`} />
                            </span>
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
                                <ToggleButton value="dark">
                                    <span className="theme-swatch theme-swatch-dark" aria-hidden="true" />
                                    {t`Dark mode`}
                                </ToggleButton>
                                <ToggleButton value="paper">
                                    <span className="theme-swatch theme-swatch-paper" aria-hidden="true" />
                                    {t`Hymnal`}
                                </ToggleButton>
                                <ToggleButton value="legacy">
                                    <span className="theme-swatch theme-swatch-legacy" aria-hidden="true" />
                                    {t`Legacy`}
                                </ToggleButton>
                                <ToggleButton value="dusk">
                                    <span className="theme-swatch theme-swatch-dusk" aria-hidden="true" />
                                    {t`Vesper`}
                                </ToggleButton>
                            </ToggleButtonGroup>
                        </div>

                        <hr className="settings-divider" />

                        {isPlayer ? (
                            <div className="settings-list">
                                <ViewOptionSwitch
                                    setting="display-lyrics"
                                    label={t`Display Lyrics? (security measure for people in countries where phones may be searched)`}
                                />
                            </div>
                        ) : (
                            <>
                                <div className="settings-list">
                                    <SettingSwitch setting="show-key-in-list" label={t`Show key, time signature and tempo in song list`} />
                                </div>

                                <div className="settings-row" data-help-target="settings-bible-version">
                                    <BibleVersionPicker showLabel help={t`The Bible version used when you open a scripture reference.`} />
                                </div>

                                <Button
                                    color="primary"
                                    variant="contained"
                                    fullWidth
                                    startIcon={<Icon.ImportExport />}
                                    onClick={() => setShowImportExport(true)}
                                    data-help-target="settings-import-export"
                                >
                                    {t`Import/Export`}
                                </Button>
                            </>
                        )}
                    </SettingsSection>

                    {!isPlayer && is_cordova() && window.plugins && window.plugins.insomnia ? (
                        <SettingsSection title={t`Display`} icon={Icon.Present}>
                            <div className="settings-list">
                                <SettingSwitch setting="poweron" label={t`Don't allow screen to turn off while using program`} />
                            </div>
                        </SettingsSection>
                    ) : null}

                    {!isPlayer ? (
                        <>
                            <SettingsSection title={t`View options`} icon={Icon.Tune} target="settings-view-options">
                                <SongViewOptionsContent />
                            </SettingsSection>

                            <SettingsSection title={t`Presentation`} icon={Icon.PresentCast} target="settings-presentation">
                                <PresentationOptions />
                            </SettingsSection>
                        </>
                    ) : null}

                    {may_support_offline() && (
                        <SettingsSection title={t`Database`} icon={Icon.Storage} target="settings-database">
                            <div className="settings-field" data-help-target="song-database">
                                <span className="settings-field-label">{t`Song Database`}</span>
                                <ToggleButtonGroup
                                    exclusive
                                    value={dbType}
                                    disabled={switchingDb}
                                    onChange={(_e, value) => {
                                        if (value && value !== dbType) switch_db_type(value);
                                    }}
                                    className="settings-control settings-db-chooser"
                                    aria-label={t`Song Database`}
                                >
                                    <ToggleButton value="online">
                                        <DbOptionLabel
                                            text={t`Online: All languages, always the latest songs and uses less storage, but needs internet and is slower`}
                                        />
                                    </ToggleButton>
                                    <ToggleButton value="offline">
                                        <DbOptionLabel
                                            text={t`Offline: Works without internet and is quicker with downloaded language packs. The default wherever possible`}
                                        />
                                    </ToggleButton>
                                </ToggleButtonGroup>
                                {switchingDb ? (
                                    <>
                                        <LinearProgress className="settings-progress" variant="determinate" value={Math.round(switchProgress * 100)} />
                                        <div className="settings-progress-value">{Math.round(switchProgress * 100)}%</div>
                                    </>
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

                    <SettingsSection title={t`App information`} icon={Icon.Details} target="settings-app-information">
                        <Button
                            variant="outlined"
                            color="primary"
                            fullWidth
                            startIcon={<Icon.Help />}
                            onClick={() => setShowAbout(true)}
                            className="settings-about-button"
                        >
                            {t`Help`}
                        </Button>
                        <SettingsPageVersion />
                    </SettingsSection>
                </div>

                {showImportExport ? <PageSetImportExport onClose={() => setShowImportExport(false)} /> : null}
                {showAbout ? <AboutDialog onClose={() => setShowAbout(false)} /> : null}
            </div>
        </ThinPage>
    );
};
