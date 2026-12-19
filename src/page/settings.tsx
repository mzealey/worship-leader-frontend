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
import { useTranslation } from '../langpack';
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

const SettingCheckbox = ({ setting }: { setting: keyof Settings }) => {
    const { t } = useTranslation();
    const [isSet, setSetting] = useSetting(setting) as [boolean, (_isSet: boolean) => void];

    const toggle = () => setSetting(!isSet);

    return (
        <ListItem dense disablePadding>
            <ListItemButton onClick={toggle}>
                <ListItemIcon>
                    <Checkbox checked={isSet} edge="start" disableRipple readOnly />
                </ListItemIcon>
                <ListItemText primary={t(`setting-${setting}`)} />
            </ListItemButton>
        </ListItem>
    );
};

const ChordColorGroup = () => {
    const { t } = useTranslation();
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
                <ListItemText primary={t('setting-chord-color') + ': ' + color} />
            </ListItemButton>
        </ListItem>
    );
};

interface ReloadDBBtnProps {
    fullWidth?: boolean;
}

const ReloadDBBtn = (props: ReloadDBBtnProps) => {
    const { t } = useTranslation();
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
            {t('button-reloaddb')}
        </Button>
    );
};

export const PageSettings = () => {
    const { t } = useTranslation();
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
            <TopBar title={t('settings')}>
                <ImageButton component="a" href="mailto:contact@worshipleaderapp.com" icon={Icon.Mail}>
                    {t('contact')}
                </ImageButton>
            </TopBar>
            <Grid container spacing={2} sx={{ flexDirection: 'column' }}>
                <Grid>
                    <FormControlLabel
                        style={{ width: '100%' }}
                        label={t('setting-lang')}
                        labelPlacement="start"
                        control={<UILanguageChooser style={{ flexGrow: 1 }} />}
                    />
                </Grid>

                <Grid>
                    <FormControlLabel
                        style={{ width: '100%' }}
                        label={t('setting-theme')}
                        labelPlacement="start"
                        control={
                            <NativeSelect onChange={(e) => setTheme(e.target.value as Settings['theme'])} value={theme} style={{ flexGrow: 1 }}>
                                <option value="">{t('theme-default')}</option>
                                <option value="light">{t('theme-light')}</option>
                                <option value="dark">{t('theme-dark')}</option>
                            </NativeSelect>
                        }
                    />
                </Grid>

                <Grid>
                    <FormControlLabel
                        label={t('setting-zoom')}
                        labelPlacement="start"
                        style={{ width: '100%' }}
                        control={
                            <NativeSelect onChange={(e) => setZoom(e.target.value as Settings['song-zoom'])} value={zoom} style={{ flexGrow: 1 }}>
                                <option value="vsmall">{t('zoom-vsmall')}</option>
                                <option value="small">{t('zoom-small')}</option>
                                <option value="medium">{t('zoom-medium')}</option>
                                <option value="large">{t('zoom-large')}</option>
                                <option value="xlarge">{t('zoom-xlarge')}</option>
                                <option value="xxlarge">{t('zoom-xxlarge')}</option>
                            </NativeSelect>
                        }
                    />
                </Grid>

                {showDbLang ? <DialogDbLangs onClose={() => setShowDbLang(false)} /> : null}
                <Grid>
                    <Button color="primary" variant="contained" onClick={() => setShowDbLang(true)} fullWidth>
                        {t('button-choose-song-languages')}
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
                            label={t('setting-db')}
                            labelPlacement="start"
                            control={
                                <NativeSelect onChange={(e) => switch_db_type(e.target.value)} value={dbType} disabled={switchingDb} style={{ flexGrow: 1 }}>
                                    <option value="online">{t('db-type-online')}</option>
                                    <option value="offline">{t('db-type-offline')}</option>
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
                                        {t('retry')}
                                    </Button>
                                }
                            >
                                {t('dbreload_failed')}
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
                            {t('cast_scan')}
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
