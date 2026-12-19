import { t } from '@lingui/core/macro';
import {
    Alert,
    Box,
    Button,
    Checkbox,
    FormControlLabel,
    Grid,
    LinearProgress,
    List,
    ListItem,
    ListItemButton,
    ListItemIcon,
    ListItemText,
    NativeSelect,
    Typography,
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
        <Box sx={{ maxWidth: '100%' }}>
            {Object.keys(lines).map((line) => (
                <div key={line}>
                    {line}: {lines[line].replace(/,/g, ', ')}
                </div>
            ))}
        </Box>
    );
};

function setting_label(setting: string): string {
    switch (setting) {
        case 'display-lyrics':
            return t`Display Lyrics? (security measure for people in countries where phones may be searched)`;
        case 'display-chords':
            return t`Display Chords?`;
        case 'show-fingering':
            return t`Show chord fingering for guitar?`;
        case 'use-solfege':
            return t`Chords in Solfège (do re mi)?`;
        case 'chord-color':
            return t`Chord colour`;
        case 'show-key-in-list':
            return t`Show key, time signature and tempo in song list`;
        case 'hide-toolbar-btn':
            return t`Hide top button text to make titles wider`;
        case 'sidebyside':
            return t`Do side-by-side display of translated songs`;
        case 'poweron':
            return t`Don't allow screen to turn off while using program`;
        default:
            return setting;
    }
}

const SettingCheckbox = ({ setting }: { setting: keyof Settings }) => {
    const [isSet, setSetting] = useSetting(setting) as [boolean, (_isSet: boolean) => void];

    const toggle = () => setSetting(!isSet);

    return (
        <ListItem dense disablePadding>
            <ListItemButton onClick={toggle}>
                <ListItemIcon>
                    <Checkbox checked={isSet} edge="start" disableRipple readOnly />
                </ListItemIcon>
                <ListItemText primary={setting_label(setting)} />
            </ListItemButton>
        </ListItem>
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

        const finished = (message_code: string) => {
            setInProgress(false);
            send_ui_notification({ message_code });
        };

        try {
            const db = await dbModule.DB;
            await db.refresh_languages(false, true, (perc: number) => setProgressPerc(perc));
            finished('dbreload_success');
        } catch (e) {
            finished('dbreload_failed');
        }
    };

    if (inProgress) {
        return (
            <Box sx={{ width: '100%' }}>
                <LinearProgress variant="determinate" value={(progressPerc || 0) * 100} />
                <Typography align="center">{Math.floor((progressPerc || 0) * 100)}%</Typography>
            </Box>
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
        setFailedDbSwitch(undefined);
        try {
            await switch_db_api(newDbType === 'offline', true);
        } catch (e) {
            console.error('Failed to switch database:', e);
            setFailedDbSwitch(newDbType);
        } finally {
            setSwitchingDb(false);
        }
    }, []);

    return (
        <ThinPage>
            <TopBar title={t`Settings`}>
                <ImageButton component="a" href="mailto:contact@worshipleaderapp.com" icon={Icon.Mail}>
                    {t`Contact`}
                </ImageButton>
            </TopBar>
            <Grid container spacing={2} sx={{ flexDirection: 'column' }}>
                <Grid>
                    <FormControlLabel
                        style={{ width: '100%' }}
                        label={t`App language`}
                        labelPlacement="start"
                        control={<UILanguageChooser style={{ flexGrow: 1 }} />}
                    />
                </Grid>

                <Grid>
                    <FormControlLabel
                        style={{ width: '100%' }}
                        label={t`Theme`}
                        labelPlacement="start"
                        control={
                            <NativeSelect onChange={(e) => setTheme(e.target.value as Settings['theme'])} value={theme} style={{ flexGrow: 1 }}>
                                <option value="">{t`Default on device mode`}</option>
                                <option value="light">{t`Light mode`}</option>
                                <option value="dark">{t`Dark mode`}</option>
                            </NativeSelect>
                        }
                    />
                </Grid>

                <Grid>
                    <FormControlLabel
                        label={t`Song font size`}
                        labelPlacement="start"
                        style={{ width: '100%' }}
                        control={
                            <NativeSelect onChange={(e) => setZoom(e.target.value as Settings['song-zoom'])} value={zoom} style={{ flexGrow: 1 }}>
                                <option value="vsmall">{t`Very Small`}</option>
                                <option value="small">{t`Small`}</option>
                                <option value="medium">{t`Medium`}</option>
                                <option value="large">{t`Large`}</option>
                                <option value="xlarge">{t`XLarge`}</option>
                                <option value="xxlarge">{t`XXLarge`}</option>
                            </NativeSelect>
                        }
                    />
                </Grid>

                {showDbLang ? <DialogDbLangs onClose={() => setShowDbLang(false)} /> : null}
                <Grid>
                    <Button color="primary" variant="contained" onClick={() => setShowDbLang(true)} fullWidth>
                        {t`Choose Song Languages`}
                    </Button>
                </Grid>

                <Grid>
                    <List>
                        <SettingCheckbox setting="display-lyrics" />

                        {display_lyrics ? <SettingCheckbox setting="display-chords" /> : null}

                        {display_chords ? <SettingCheckbox setting="show-fingering" /> : null}
                        {display_chords ? <SettingCheckbox setting="use-solfege" /> : null}
                        {display_chords ? <ChordColorGroup /> : null}

                        <SettingCheckbox setting="show-key-in-list" />
                        <SettingCheckbox setting="hide-toolbar-btn" />

                        {display_lyrics ? <SettingCheckbox setting="sidebyside" /> : null}

                        {is_cordova() && window.plugins && window.plugins.insomnia ? <SettingCheckbox setting="poweron" /> : null}
                    </List>
                </Grid>

                {may_support_offline() && (
                    <Grid>
                        <FormControlLabel
                            style={{ width: '100%' }}
                            label={t`Song Database`}
                            labelPlacement="start"
                            control={
                                <NativeSelect onChange={(e) => switch_db_type(e.target.value)} value={dbType} disabled={switchingDb} style={{ flexGrow: 1 }}>
                                    <option value="online">{t`Online: All languages, but requires internet connection and is slower`}</option>
                                    <option value="offline">{t`Offline: Download language packs for offline usage`}</option>
                                </NativeSelect>
                            }
                        />
                        {switchingDb ? <LinearProgress sx={{ mt: 1 }} /> : null}
                        {failedDbSwitch ? (
                            <Alert
                                severity="error"
                                sx={{ mt: 1 }}
                                action={
                                    <Button color="inherit" size="small" disabled={switchingDb} onClick={() => switch_db_type(failedDbSwitch)}>
                                        {t`Retry`}
                                    </Button>
                                }
                            >
                                {t`Database update failed, please check your internet connection`}
                            </Alert>
                        ) : null}
                    </Grid>
                )}

                {dbType === 'offline' && (
                    <Grid>
                        <ReloadDBBtn fullWidth />
                    </Grid>
                )}

                {show_cast_scan ? (
                    <Grid>
                        <Button color="primary" variant="contained" fullWidth onClick={() => get_presentation().then((p) => p.enter_cast_mode())}>
                            {t`Rescan for wireless screens`}
                        </Button>
                    </Grid>
                ) : null}

                <Grid>
                    <SettingsPageVersion />
                </Grid>
            </Grid>
        </ThinPage>
    );
};
