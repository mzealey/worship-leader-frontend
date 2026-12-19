import { t } from '@lingui/core/macro';
import {
    Alert,
    Button,
    FormControlLabel,
    LinearProgress,
    List,
    ListItem,
    ListItemButton,
    ListItemIcon,
    ListItemText,
    Switch,
    ToggleButton,
    ToggleButtonGroup,
} from '@mui/material';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ImageButton, ThinPage } from '../component/basic';
import { ChordColorPicker } from '../component/chord-color-picker';
import * as Icon from '../component/icons';
import { send_ui_notification } from '../component/notify';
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
import { date_as_utc, is_cordova } from '../util';
import { DialogDbLangs } from './db-langs';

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

    return (
        <div className="settings-version">
            {Object.keys(lines).map((line) => (
                <div key={line}>
                    {line}: {lines[line].replace(/,/g, ', ')}
                </div>
            ))}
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

const ChordColorGroup = () => {
    const [color, setColor] = useSetting('chord-color');
    const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
    const swatchRef = useRef<HTMLDivElement>(null);

    const handleOpen = useCallback((el: HTMLElement) => {
        setAnchorEl(el);
    }, []);

    const handleClose = useCallback(() => {
        setAnchorEl(null);
    }, []);

    const handleClick = () => {
        if (anchorEl) {
            setAnchorEl(null);
        } else {
            swatchRef.current?.click();
        }
    };

    const open = Boolean(anchorEl);

    return (
        <ListItem disablePadding>
            <ListItemButton onClick={handleClick}>
                <ListItemIcon>
                    <ChordColorPicker
                        ref={swatchRef}
                        color={color}
                        onChange={setColor}
                        open={open}
                        anchorEl={anchorEl}
                        onOpen={handleOpen}
                        onClose={handleClose}
                    />
                </ListItemIcon>
                <ListItemText primary={t`Chord colour` + ': ' + color} />
            </ListItemButton>
        </ListItem>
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

export const PageSettings = () => {
    const show_cast_scan = useCast((state) => state.supported && !state.available);
    const [display_lyrics] = useSetting('display-lyrics');
    const [_display_chords] = useSetting('display-chords');
    const display_chords = display_lyrics && _display_chords;
    const [theme, setTheme] = useSetting('theme');
    const [zoom, setZoom] = useSetting('song-zoom');
    const [dbType, setDbType] = useState<string>('');
    const [showDbLang, setShowDbLang] = useState<boolean>(false);
    const [switchingDb, setSwitchingDb] = useState<boolean>(false);
    const [switchProgress, setSwitchProgress] = useState<number>(0);
    const [failedDbSwitch, setFailedDbSwitch] = useState<string | undefined>(undefined);

    useEffect(() => {
        dbModule.DB_AVAILABLE.then((db) => setDbType(db.type()));

        const subscription = dbModule.on_db_change.subscribe(() => {
            dbModule.DB_AVAILABLE.then((db) => setDbType(db.type()));
        });

        return () => subscription.unsubscribe();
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
                    <FormControlLabel
                        className="settings-label"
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
                            className="settings-control"
                            aria-label={t`Theme`}
                        >
                            <ToggleButton value="">{t`Default on device mode`}</ToggleButton>
                            <ToggleButton value="light">{t`Light mode`}</ToggleButton>
                            <ToggleButton value="dark">{t`Dark mode`}</ToggleButton>
                        </ToggleButtonGroup>
                    </div>

                    <div className="settings-field">
                        <span className="settings-field-label">{t`Song font size`}</span>
                        <ToggleButtonGroup
                            exclusive
                            size="small"
                            value={zoom}
                            onChange={(_e, value) => {
                                if (value !== null) setZoom(value as Settings['song-zoom']);
                            }}
                            className="settings-control"
                            aria-label={t`Song font size`}
                        >
                            <ToggleButton value="vsmall">{t`Very Small`}</ToggleButton>
                            <ToggleButton value="small">{t`Small`}</ToggleButton>
                            <ToggleButton value="medium">{t`Medium`}</ToggleButton>
                            <ToggleButton value="large">{t`Large`}</ToggleButton>
                            <ToggleButton value="xlarge">{t`XLarge`}</ToggleButton>
                            <ToggleButton value="xxlarge">{t`XXLarge`}</ToggleButton>
                        </ToggleButtonGroup>
                    </div>

                    {showDbLang ? <DialogDbLangs onClose={() => setShowDbLang(false)} /> : null}
                    <Button color="primary" variant="contained" onClick={() => setShowDbLang(true)} fullWidth>
                        {t`Choose Song Languages`}
                    </Button>

                    <div className="settings-list">
                        <SettingSwitch
                            setting="display-lyrics"
                            label={t`Display Lyrics? (security measure for people in countries where phones may be searched)`}
                        />

                        {display_lyrics ? <SettingSwitch setting="display-chords" label={t`Display Chords?`} /> : null}

                        {display_chords ? <SettingSwitch setting="show-fingering" label={t`Show chord fingering for guitar?`} /> : null}
                        {display_chords ? <SettingSwitch setting="use-solfege" label={t`Chords in Solfège (do re mi)?`} /> : null}
                        {display_chords ? (
                            <List>
                                <ChordColorGroup />
                            </List>
                        ) : null}

                        <SettingSwitch setting="show-key-in-list" label={t`Show key, time signature and tempo in song list`} />
                        <SettingSwitch setting="hide-toolbar-btn" label={t`Hide top button text to make titles wider`} />

                        {display_lyrics ? <SettingSwitch setting="sidebyside" label={t`Do side-by-side display of translated songs`} /> : null}

                        {is_cordova() && window.plugins && window.plugins.insomnia ? (
                            <SettingSwitch setting="poweron" label={t`Don't allow screen to turn off while using program`} />
                        ) : null}
                    </div>

                    {may_support_offline() && (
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
                                <ToggleButton value="online">{t`Online: All languages, but requires internet connection and is slower`}</ToggleButton>
                                <ToggleButton value="offline">{t`Offline: Download language packs for offline usage`}</ToggleButton>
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
                    )}

                    {dbType === 'offline' && <ReloadDBBtn fullWidth />}

                    {show_cast_scan ? (
                        <Button color="primary" variant="contained" fullWidth onClick={() => get_presentation().then((p) => p.enter_cast_mode())}>
                            {t`Rescan for wireless screens`}
                        </Button>
                    ) : null}

                    <SettingsPageVersion />
                </div>
            </div>
        </ThinPage>
    );
};
