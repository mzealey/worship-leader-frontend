import { t } from '@lingui/core/macro';
import {
    Alert,
    Button,
    CircularProgress,
    FormControl,
    FormControlLabel,
    IconButton,
    InputLabel,
    MenuItem,
    Select,
    Switch,
    ToggleButton,
    ToggleButtonGroup,
    Typography,
} from '@mui/material';
import * as Comlink from 'comlink';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ImageButton } from '../component/basic';
import * as Icon from '../component/icons';
import { Link } from '../component/router-link';
import { TopBar } from '../component/top-bar';
import { DB } from '../db';
import type { CommonDB } from '../db/common';
import { get_db_chosen_langs } from '../db/common';
import { lang_name, LOCALES, sorted_language_codes, useAppLang } from '../i18n';
import { persistentStorage } from '../persistent-storage.es5';
import { on_set_db_update, SET_DB } from '../set-db';
import type { Song, SongShortData } from '../song';
import type { Columns, PaperSize, SongbookConfig, SongbookViewerApi } from '../songbook-config';
import {
    SONGBOOK_CHORD_SIZE_DEFAULT,
    SONGBOOK_CHORD_SIZE_MAX,
    SONGBOOK_CHORD_SIZE_MIN,
    SONGBOOK_CHORD_SIZE_STEP,
    SONGBOOK_FONT_SIZE_DEFAULT,
    SONGBOOK_FONT_SIZE_MAX,
    SONGBOOK_FONT_SIZE_MIN,
    SONGBOOK_FONT_SIZE_STEP,
} from '../songbook-config';
import { timeout } from '../util';

const SONGBOOK_CONFIG_STORAGE_KEY = 'print-songbook-config';

const defaultConfig = (appLang: string): SongbookConfig => ({
    paperSize: 'a4',
    fontSize: SONGBOOK_FONT_SIZE_DEFAULT,
    chordFontSize: SONGBOOK_CHORD_SIZE_DEFAULT,
    columns: 2,
    twoside: false,
    wantChords: true,
    doubleSpace: false,
    includeFrontPage: true,
    includeCapo: false,
    includeTranslationSource: false,
    includeSources: false,
    includeTranslationSourceIndex: false,
    includeKeyIndex: false,
    includeAlbums: false,
    includeSrefs: false,
    includeAuthors: false,
    includeId: false,
    songbookLanguage: appLang || 'en',
    songbookSideBySide: '',
});

const boolConfigKeys = [
    'twoside',
    'wantChords',
    'doubleSpace',
    'includeFrontPage',
    'includeCapo',
    'includeTranslationSource',
    'includeSources',
    'includeTranslationSourceIndex',
    'includeKeyIndex',
    'includeAlbums',
    'includeSrefs',
    'includeAuthors',
    'includeId',
] as const satisfies readonly (keyof SongbookConfig)[];

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
    if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
    return Math.min(max, Math.max(min, Math.round(value)));
}

function loadStoredConfig(appLang: string): SongbookConfig {
    const defaults = defaultConfig(appLang);
    let stored: Partial<SongbookConfig> | undefined;
    try {
        stored = persistentStorage.getObj<Partial<SongbookConfig>>(SONGBOOK_CONFIG_STORAGE_KEY, undefined);
    } catch {
        stored = undefined;
    }
    if (!stored || typeof stored !== 'object') return defaults;

    const config: SongbookConfig = { ...defaults };
    if (stored.paperSize === 'a4' || stored.paperSize === 'a5') config.paperSize = stored.paperSize;
    config.fontSize = clampNumber(stored.fontSize, SONGBOOK_FONT_SIZE_MIN, SONGBOOK_FONT_SIZE_MAX, defaults.fontSize);
    config.chordFontSize = clampNumber(stored.chordFontSize, SONGBOOK_CHORD_SIZE_MIN, SONGBOOK_CHORD_SIZE_MAX, defaults.chordFontSize);
    if (stored.columns === 1 || stored.columns === 2 || stored.columns === 3 || stored.columns === 4) config.columns = stored.columns;
    for (const key of boolConfigKeys) {
        if (typeof stored[key] === 'boolean') config[key] = stored[key];
    }
    if (typeof stored.songbookLanguage === 'string' && stored.songbookLanguage) config.songbookLanguage = stored.songbookLanguage;
    if (typeof stored.songbookSideBySide === 'string') config.songbookSideBySide = stored.songbookSideBySide;
    return config;
}

interface BaseSongbookData {
    songs: Song[];
    setName: string;
    otherSongs: SongShortData[];
}

async function loadBaseSongbookData(setId: number, db: CommonDB<unknown>): Promise<BaseSongbookData | null> {
    const setSongs = SET_DB.get_songs(setId);
    if (!setSongs.length) return null;

    const setName = await SET_DB.get_set_title(setId);
    const songIds = setSongs.map((s) => s.song_id);
    // Fetch the full song detail individually; the short get_songs() doesn't carry the songxml/etc data.
    // Use the ajax fallback so songs outside the downloaded offline languages are still included.
    const songs = (await Promise.all(songIds.map((id) => db.get_song(id, true)))).filter((s): s is Song => !!s);

    // Related songs flagged as "pri" (original-source) need a short fetch so the viewer can render original-titles etc
    const otherSongIds = songs.flatMap((song) => song.related_songs.filter((s) => s.type === 'pri').map((s) => s.id));
    const otherSongs = (await db.get_songs(otherSongIds, false, true)).filter((s): s is SongShortData => !('not_loaded' in s));

    return { songs, setName, otherSongs };
}

async function computeTranslationMap(base: BaseSongbookData, targetLang: string, db: CommonDB<unknown>): Promise<Record<number, Song>> {
    if (!targetLang) return {};

    // Need to fetch all related songs so we can pick the first one matching the target language
    const translationSongIds = base.songs.flatMap((song) => song.related_songs.map((s) => s.id));
    const translationShorts = (await db.get_songs(translationSongIds, false)).filter((s): s is SongShortData => !('not_loaded' in s) && s.lang === targetLang);
    const shortMap: Record<number, SongShortData> = {};
    for (const tsong of translationShorts) shortMap[tsong.id] = tsong;

    // Now load the full song xml for each matched translation
    const newMap: Record<number, Song> = {};
    await Promise.all(
        base.songs.map(async (song) => {
            // First match wins - might be multiple but assume the first is the best.
            const tsong = song.related_songs.map((s) => shortMap[s.id]).filter((s): s is SongShortData => !!s)[0];
            if (!tsong) return;
            if (song.lang == tsong.lang) return;

            const full = await db.get_song(tsong.id);
            if (full && full.songxml) newMap[song.id] = full;
        }),
    );
    return newMap;
}

export interface PagePrintSongbookProps {
    set_id: number;
}

export const PagePrintSongbook = ({ set_id }: PagePrintSongbookProps) => {
    const { appLang } = useAppLang();

    const iframeRef = useRef<HTMLIFrameElement | null>(null);
    const viewerApiRef = useRef<Comlink.Remote<SongbookViewerApi> | null>(null);

    const [baseData, setBaseData] = useState<BaseSongbookData | null>(null);
    const [loadState, setLoadState] = useState<'loading' | 'ready' | 'empty' | 'error'>('loading');
    const [loadAttempt, setLoadAttempt] = useState(0);
    const [translationMap, setTranslationMap] = useState<Record<number, Song>>({});
    const [iframeReady, setIframeReady] = useState(false);
    const [viewerReady, setViewerReady] = useState(false);
    const [iframeKey, setIframeKey] = useState(0);
    const [iframeError, setIframeError] = useState(false);
    const [config, setConfig] = useState<SongbookConfig>(() => loadStoredConfig(appLang || 'en'));

    const baseDataRef = useRef(baseData);
    const translationMapRef = useRef(translationMap);
    const configRef = useRef(config);
    useEffect(() => {
        baseDataRef.current = baseData;
    }, [baseData]);
    useEffect(() => {
        translationMapRef.current = translationMap;
    }, [translationMap]);
    useEffect(() => {
        configRef.current = config;
    }, [config]);
    useEffect(() => {
        persistentStorage.setObj(SONGBOOK_CONFIG_STORAGE_KEY, config);
    }, [config]);

    const sideBySideLanguages = sorted_language_codes(get_db_chosen_langs([]));
    const songbookLanguages = sorted_language_codes([...LOCALES]);

    // Load songs for the set whenever the set db updates (or set_id changes)
    useEffect(() => {
        let cancelled = false;
        const load = async (initial: boolean) => {
            if (initial) {
                setBaseData(null);
                setLoadState('loading');
            }
            try {
                const db = await DB;
                const base = await loadBaseSongbookData(set_id, db);
                if (cancelled) return;
                setBaseData(base);
                setLoadState(base ? 'ready' : 'empty');
            } catch (e) {
                console.error('Failed to load songbook data:', e);
                if (!cancelled) {
                    setBaseData(null);
                    setLoadState('error');
                }
            }
        };
        load(true);
        const sub = on_set_db_update.subscribe(() => load(false));
        return () => {
            cancelled = true;
            sub.unsubscribe();
        };
    }, [set_id, loadAttempt]);

    // Connect to the viewer iframe once it has loaded
    useEffect(() => {
        if (!iframeReady) return;
        let cancelled = false;
        setIframeError(false);
        setViewerReady(false);

        (async () => {
            // Tiny delay to ensure the script inside the iframe has registered its Comlink endpoint
            await new Promise((r) => setTimeout(r, 100));

            try {
                const iframe = iframeRef.current!;
                const api = Comlink.wrap<SongbookViewerApi>(Comlink.windowEndpoint(iframe.contentWindow!));
                await timeout(api.ping(), 5000);
                if (cancelled) return;
                viewerApiRef.current = api;

                const data = baseDataRef.current;
                if (data) {
                    await api.setSongbookData({ ...data, translationMap: translationMapRef.current, config: configRef.current });
                }
                if (!cancelled) setViewerReady(true);
            } catch (e) {
                console.error('Failed to connect to songbook viewer:', e);
                if (!cancelled) {
                    setIframeError(true);
                    setViewerReady(false);
                }
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [iframeReady]);

    // Push full data to viewer whenever the underlying song data or translation map changes
    useEffect(() => {
        if (!viewerApiRef.current || !baseData) return;
        viewerApiRef.current.setSongbookData({ ...baseData, translationMap, config });
    }, [baseData, translationMap, config]);

    // Push the new config to the viewer whenever any form field changes
    useEffect(() => {
        if (!viewerApiRef.current) return;
        viewerApiRef.current.updateConfig(config);
    }, [config]);

    // When the side-by-side language changes, reload translation songs for the new language
    useEffect(() => {
        if (!baseData) return;
        let cancelled = false;
        (async () => {
            const db = await DB;
            const newMap = await computeTranslationMap(baseData, config.songbookSideBySide, db);
            if (!cancelled) setTranslationMap(newMap);
        })();
        return () => {
            cancelled = true;
        };
    }, [config.songbookSideBySide, baseData]);

    const updateConfig = useCallback((changes: Partial<SongbookConfig>) => {
        setConfig((prev) => ({ ...prev, ...changes }));
    }, []);

    const printSongbook = useCallback(() => {
        viewerApiRef.current?.print();
    }, []);

    useEffect(() => {
        const handle_keydown = (event: KeyboardEvent) => {
            if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'p') {
                event.preventDefault();
                event.stopPropagation();
                printSongbook();
            }
        };
        window.addEventListener('keydown', handle_keydown, { capture: true });
        return () => window.removeEventListener('keydown', handle_keydown, { capture: true });
    }, [printSongbook]);

    return (
        <div className="print-songbook-page settings-page" data-help-target="print-songbook">
            <TopBar
                before={
                    <IconButton
                        nativeButton={false}
                        color="inherit"
                        title={t`Back`}
                        aria-label={t`Back`}
                        component={Link}
                        to={`/set-view/${set_id}`}
                        size="large"
                    >
                        <Icon.Back />
                    </IconButton>
                }
                title={t`Print Songbook`}
            >
                <ImageButton icon={Icon.Print} onClick={printSongbook} disabled={!viewerReady}>
                    {t`Print`}
                </ImageButton>
            </TopBar>

            <div className="print-songbook-layout">
                <div className="print-songbook-settings">
                    <div className="settings-content print-songbook-content">
                        <section className="settings-section">
                            <Typography component="h2" variant="subtitle1" className="settings-section-heading">
                                <Icon.Tune className="settings-section-icon" />
                                <span>{t`Layout`}</span>
                            </Typography>
                            <div className="settings-section-content">
                                <div className="settings-field">
                                    <span className="settings-field-label">{t`Paper Size`}</span>
                                    <ToggleButtonGroup
                                        exclusive
                                        size="small"
                                        value={config.paperSize}
                                        onChange={(_e, value) => {
                                            if (value) updateConfig({ paperSize: value as PaperSize });
                                        }}
                                        aria-label={t`Paper Size`}
                                        className="settings-control"
                                    >
                                        <ToggleButton value="a4">A4</ToggleButton>
                                        <ToggleButton value="a5">A5</ToggleButton>
                                    </ToggleButtonGroup>
                                </div>

                                <StepperSetting
                                    label={t`Font size`}
                                    value={config.fontSize}
                                    min={SONGBOOK_FONT_SIZE_MIN}
                                    max={SONGBOOK_FONT_SIZE_MAX}
                                    step={SONGBOOK_FONT_SIZE_STEP}
                                    format={(value) => `${value}pt`}
                                    decreaseLabel={t`Decrease font size`}
                                    increaseLabel={t`Increase font size`}
                                    onChange={(value) => updateConfig({ fontSize: value })}
                                />

                                <StepperSetting
                                    label={t`Chord font size`}
                                    value={config.chordFontSize}
                                    min={SONGBOOK_CHORD_SIZE_MIN}
                                    max={SONGBOOK_CHORD_SIZE_MAX}
                                    step={SONGBOOK_CHORD_SIZE_STEP}
                                    format={(value) => `${value}%`}
                                    decreaseLabel={t`Decrease chord font size`}
                                    increaseLabel={t`Increase chord font size`}
                                    onChange={(value) => updateConfig({ chordFontSize: value })}
                                />

                                <div className="settings-field">
                                    <span className="settings-field-label">{t`Columns`}</span>
                                    <ToggleButtonGroup
                                        exclusive
                                        size="small"
                                        value={String(config.columns)}
                                        onChange={(_e, value) => {
                                            if (value) updateConfig({ columns: parseInt(value, 10) as Columns });
                                        }}
                                        aria-label={t`Columns`}
                                        className="settings-control"
                                    >
                                        <ToggleButton value="1">1</ToggleButton>
                                        <ToggleButton value="2">2</ToggleButton>
                                        <ToggleButton value="3">3</ToggleButton>
                                        <ToggleButton value="4">4</ToggleButton>
                                    </ToggleButtonGroup>
                                </div>

                                <div className="settings-field">
                                    <FormControl fullWidth size="small">
                                        <InputLabel id="songbook-language-label">{t`Language to use for text in the songbook`}</InputLabel>
                                        <Select
                                            labelId="songbook-language-label"
                                            id="songbook-language"
                                            value={config.songbookLanguage}
                                            label={t`Language to use for text in the songbook`}
                                            onChange={(e) => updateConfig({ songbookLanguage: e.target.value })}
                                        >
                                            {songbookLanguages.map((lang) => (
                                                <MenuItem key={lang} value={lang}>
                                                    {lang_name(lang)}
                                                </MenuItem>
                                            ))}
                                        </Select>
                                    </FormControl>
                                </div>

                                <div className="settings-field">
                                    <FormControl fullWidth size="small">
                                        <InputLabel id="songbook-sidebyside-label">{t`Add in song translations?`}</InputLabel>
                                        <Select
                                            labelId="songbook-sidebyside-label"
                                            id="songbook-sidebyside"
                                            value={config.songbookSideBySide}
                                            label={t`Add in song translations?`}
                                            onChange={(e) => updateConfig({ songbookSideBySide: e.target.value })}
                                        >
                                            <MenuItem value="">{t`None`}</MenuItem>
                                            {sideBySideLanguages.map((lang) => (
                                                <MenuItem key={lang} value={lang}>
                                                    {lang_name(lang)}
                                                </MenuItem>
                                            ))}
                                        </Select>
                                    </FormControl>
                                </div>
                            </div>
                        </section>

                        <section className="settings-section">
                            <Typography component="h2" variant="subtitle1" className="settings-section-heading">
                                <Icon.Set className="settings-section-icon" />
                                <span>{t`Include`}</span>
                            </Typography>
                            <div className="settings-section-content">
                                <div className="settings-list print-songbook-checkboxes">
                                    <BoolSetting label={t`Include Chords?`} checked={config.wantChords} onChange={(v) => updateConfig({ wantChords: v })} />
                                    <BoolSetting
                                        label={t`Include Front Page`}
                                        checked={config.includeFrontPage}
                                        onChange={(v) => updateConfig({ includeFrontPage: v })}
                                    />
                                    <BoolSetting
                                        label={t`Include Capo and Key`}
                                        checked={config.includeCapo}
                                        onChange={(v) => updateConfig({ includeCapo: v })}
                                    />
                                    <BoolSetting
                                        label={t`Include Translation Source Title`}
                                        checked={config.includeTranslationSource}
                                        onChange={(v) => updateConfig({ includeTranslationSource: v })}
                                    />
                                    <BoolSetting
                                        label={t`Include Song Sources and Numbers`}
                                        checked={config.includeSources}
                                        onChange={(v) => updateConfig({ includeSources: v })}
                                    />
                                    <BoolSetting
                                        label={t`Include Index of Translation Source Songs`}
                                        checked={config.includeTranslationSourceIndex}
                                        onChange={(v) => updateConfig({ includeTranslationSourceIndex: v })}
                                    />
                                    <BoolSetting
                                        label={t`Include Index of Song Keys`}
                                        checked={config.includeKeyIndex}
                                        onChange={(v) => updateConfig({ includeKeyIndex: v })}
                                    />
                                    <BoolSetting
                                        label={t`Include Albums`}
                                        checked={config.includeAlbums}
                                        onChange={(v) => updateConfig({ includeAlbums: v })}
                                    />
                                    <BoolSetting
                                        label={t`Include Scripture References`}
                                        checked={config.includeSrefs}
                                        onChange={(v) => updateConfig({ includeSrefs: v })}
                                    />
                                    <BoolSetting
                                        label={t`Include Authors`}
                                        checked={config.includeAuthors}
                                        onChange={(v) => updateConfig({ includeAuthors: v })}
                                    />
                                    <BoolSetting label={t`Include song IDs`} checked={config.includeId} onChange={(v) => updateConfig({ includeId: v })} />
                                </div>
                            </div>
                        </section>

                        <section className="settings-section">
                            <Typography component="h2" variant="subtitle1" className="settings-section-heading">
                                <Icon.Print className="settings-section-icon" />
                                <span>{t`Print`}</span>
                            </Typography>
                            <div className="settings-section-content">
                                <Button
                                    variant="contained"
                                    color="primary"
                                    fullWidth
                                    startIcon={<Icon.Print />}
                                    onClick={printSongbook}
                                    disabled={!viewerReady}
                                >
                                    {t`Print`}
                                </Button>
                                <Button
                                    variant="outlined"
                                    color="primary"
                                    fullWidth
                                    startIcon={<Icon.ReloadSong />}
                                    onClick={() => setConfig(defaultConfig(appLang || 'en'))}
                                >
                                    {t`Reset to defaults`}
                                </Button>
                            </div>
                        </section>
                    </div>
                </div>

                <div className="print-songbook-viewer-column">
                    <div className="print-songbook-viewer-wrap">
                        <iframe
                            key={iframeKey}
                            ref={iframeRef}
                            id="songbook-viewer-iframe"
                            src="songbook-viewer.html"
                            title={t`Print Songbook`}
                            className="print-songbook-iframe"
                            onLoad={() => setIframeReady(true)}
                        />
                        {loadState === 'loading' && (
                            <div className="print-songbook-overlay">
                                <CircularProgress />
                            </div>
                        )}
                        {loadState === 'empty' && (
                            <div className="print-songbook-overlay">
                                <Typography component="p" variant="inherit" sx={{ margin: '1em 0' }}>
                                    {t`No songs currently in book. Please drag a song from the list into this area to add.`}
                                </Typography>
                            </div>
                        )}
                        {loadState === 'error' && (
                            <div className="print-songbook-overlay column">
                                <Alert severity="error">{t`Database update failed, please check your internet connection`}</Alert>
                                <Button variant="contained" onClick={() => setLoadAttempt((a) => a + 1)}>
                                    {t`Retry`}
                                </Button>
                            </div>
                        )}
                        {iframeError && loadState !== 'loading' ? (
                            <div className="print-songbook-overlay column error-overlay">
                                <Alert severity="error">{t`Database update failed, please check your internet connection`}</Alert>
                                <Button
                                    variant="contained"
                                    onClick={() => {
                                        viewerApiRef.current = null;
                                        setViewerReady(false);
                                        setIframeError(false);
                                        setIframeReady(false);
                                        setIframeKey((k) => k + 1);
                                    }}
                                >
                                    {t`Retry`}
                                </Button>
                            </div>
                        ) : null}
                    </div>
                </div>
            </div>
        </div>
    );
};

interface StepperSettingProps {
    label: string;
    value: number;
    min: number;
    max: number;
    step: number;
    format: (value: number) => string;
    decreaseLabel: string;
    increaseLabel: string;
    onChange: (value: number) => void;
}

const StepperSetting = ({ label, value, min, max, step, format, decreaseLabel, increaseLabel, onChange }: StepperSettingProps) => (
    <div className="settings-field">
        <span className="settings-field-label">{label}</span>
        <div className="settings-control print-songbook-stepper">
            <IconButton onClick={() => onChange(Math.max(min, value - step))} title={decreaseLabel} aria-label={decreaseLabel} disabled={value <= min}>
                <Icon.Remove />
            </IconButton>
            <span className="print-songbook-stepper-value" aria-live="polite">
                {format(value)}
            </span>
            <IconButton onClick={() => onChange(Math.min(max, value + step))} title={increaseLabel} aria-label={increaseLabel} disabled={value >= max}>
                <Icon.Add />
            </IconButton>
        </div>
    </div>
);

// Simple boolean toggle for the include-* options
const BoolSetting = ({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) => (
    <div className="settings-row">
        <FormControlLabel
            className="settings-label"
            label={label}
            labelPlacement="start"
            control={<Switch checked={checked} onChange={(e) => onChange(e.target.checked)} />}
        />
    </div>
);
