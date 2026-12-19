import { t } from '@lingui/core/macro';
import { Alert, Box, Button, CircularProgress, Grid, NativeSelect, Typography, useTheme } from '@mui/material';
import * as Comlink from 'comlink';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { ImageButton } from '../component/basic';
import * as Icon from '../component/icons';
import { Link } from '../component/router-link';
import { TopBar } from '../component/top-bar';
import { DB } from '../db';
import type { CommonDB } from '../db/common';
import { get_db_chosen_langs } from '../db/common';
import { lang_name, LOCALES, sorted_language_codes, useAppLang } from '../i18n';

import { on_set_db_update, SET_DB } from '../set-db';
import type { Song, SongShortData } from '../song';
import type { Columns, FontSize, PaperSize, SongbookConfig, SongbookViewerApi } from '../songbook-viewer';
import { timeout } from '../util';

const defaultConfig = (appLang: string): SongbookConfig => ({
    paperSize: 'a4',
    fontSize: 10,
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
    // Fetch the full song detail individually; the short get_songs() doesn't carry the songxml/etc data
    const songs = (await Promise.all(songIds.map((id) => db.get_song(id)))).filter((s): s is Song => !!s);

    // Related songs flagged as "pri" (original-source) need a short fetch so the viewer can render original-titles etc
    const otherSongIds = songs.flatMap((song) => song.related_songs.filter((s) => s.type === 'pri').map((s) => s.id));
    const otherSongs = (await db.get_songs(otherSongIds, false)).filter((s): s is SongShortData => !('not_loaded' in s));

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
    const theme = useTheme();

    const { appLang } = useAppLang();
    const navigate = useNavigate();

    const iframeRef = useRef<HTMLIFrameElement | null>(null);
    const viewerApiRef = useRef<Comlink.Remote<SongbookViewerApi> | null>(null);

    const [baseData, setBaseData] = useState<BaseSongbookData | null>(null);
    const [loadState, setLoadState] = useState<'loading' | 'ready' | 'empty' | 'error'>('loading');
    const [loadAttempt, setLoadAttempt] = useState(0);
    const [translationMap, setTranslationMap] = useState<Record<number, Song>>({});
    const [iframeReady, setIframeReady] = useState(false);
    const [iframeKey, setIframeKey] = useState(0);
    const [iframeError, setIframeError] = useState(false);
    const [config, setConfig] = useState<SongbookConfig>(() => defaultConfig(appLang || 'en'));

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
            } catch (e) {
                console.error('Failed to connect to songbook viewer:', e);
                if (!cancelled) setIframeError(true);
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

    return (
        <Box sx={{ maxWidth: '100vw', width: '100%', px: 1 }}>
            <TopBar
                before={
                    <ImageButton component={Link} to={`/set-view/${set_id}`} icon={Icon.Back}>
                        {t`Back`}
                    </ImageButton>
                }
                title={t`Print Songbook`}
            >
                <ImageButton icon={Icon.Set} onClick={() => navigate(`/set-view/${set_id}`)}>
                    {t`Set`}
                </ImageButton>
            </TopBar>

            <Grid container spacing={2} sx={{ flexDirection: { xs: 'column', md: 'row' } }}>
                <Grid size={{ xs: 12, md: 5 }}>
                    <Grid container spacing={2} sx={{ flexDirection: 'column' }}>
                        <Grid>
                            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: 1 }}>
                                <label htmlFor="songbook-paper-size">{t`Paper Size`}</label>
                                <NativeSelect
                                    id="songbook-paper-size"
                                    value={config.paperSize}
                                    onChange={(e) => updateConfig({ paperSize: e.target.value as PaperSize })}
                                    sx={{ minWidth: 180 }}
                                >
                                    <option value="a4">A4</option>
                                    <option value="a5">A5</option>
                                </NativeSelect>
                            </Box>
                        </Grid>

                        <Grid>
                            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: 1 }}>
                                <label htmlFor="songbook-font-size">{t`Font size`}</label>
                                <NativeSelect
                                    id="songbook-font-size"
                                    value={config.fontSize}
                                    onChange={(e) => updateConfig({ fontSize: parseInt(e.target.value, 10) as FontSize })}
                                    sx={{ minWidth: 180 }}
                                >
                                    <option value="10">{t`Small`}</option>
                                    <option value="11">{t`Medium`}</option>
                                    <option value="12">{t`Large`}</option>
                                </NativeSelect>
                            </Box>
                        </Grid>

                        <Grid>
                            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: 1 }}>
                                <label htmlFor="songbook-columns">{t`Columns`}</label>
                                <NativeSelect
                                    id="songbook-columns"
                                    value={config.columns}
                                    onChange={(e) => updateConfig({ columns: parseInt(e.target.value, 10) as Columns })}
                                    sx={{ minWidth: 180 }}
                                >
                                    <option value="1">1</option>
                                    <option value="2">2</option>
                                    <option value="3">3</option>
                                    <option value="4">4</option>
                                </NativeSelect>
                            </Box>
                        </Grid>

                        <Grid>
                            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: 1 }}>
                                <label htmlFor="songbook-language">{t`Language to use for text in the songbook`}</label>
                                <NativeSelect
                                    id="songbook-language"
                                    value={config.songbookLanguage}
                                    onChange={(e) => updateConfig({ songbookLanguage: e.target.value })}
                                    sx={{ minWidth: 180 }}
                                >
                                    {songbookLanguages.map((lang) => (
                                        <option key={lang} value={lang}>
                                            {lang_name(lang)}
                                        </option>
                                    ))}
                                </NativeSelect>
                            </Box>
                        </Grid>

                        <Grid>
                            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: 1 }}>
                                <label htmlFor="songbook-sidebyside">{t`Add in song translations?`}</label>
                                <NativeSelect
                                    id="songbook-sidebyside"
                                    value={config.songbookSideBySide}
                                    onChange={(e) => updateConfig({ songbookSideBySide: e.target.value })}
                                    sx={{ minWidth: 180 }}
                                >
                                    <option value="">{t`None`}</option>
                                    {sideBySideLanguages.map((lang) => (
                                        <option key={lang} value={lang}>
                                            {lang_name(lang)}
                                        </option>
                                    ))}
                                </NativeSelect>
                            </Box>
                        </Grid>

                        <Grid>
                            <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                                <BoolSetting label={t`Include Chords?`} checked={config.wantChords} onChange={(v) => updateConfig({ wantChords: v })} />
                                <BoolSetting
                                    label={t`Include Front Page`}
                                    checked={config.includeFrontPage}
                                    onChange={(v) => updateConfig({ includeFrontPage: v })}
                                />
                                <BoolSetting label={t`Include Capo and Key`} checked={config.includeCapo} onChange={(v) => updateConfig({ includeCapo: v })} />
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
                                <BoolSetting label={t`Include Albums`} checked={config.includeAlbums} onChange={(v) => updateConfig({ includeAlbums: v })} />
                                <BoolSetting
                                    label={t`Include Scripture References`}
                                    checked={config.includeSrefs}
                                    onChange={(v) => updateConfig({ includeSrefs: v })}
                                />
                                <BoolSetting label={t`Include Authors`} checked={config.includeAuthors} onChange={(v) => updateConfig({ includeAuthors: v })} />
                                <BoolSetting label={t`Include song IDs`} checked={config.includeId} onChange={(v) => updateConfig({ includeId: v })} />
                            </Box>
                        </Grid>
                    </Grid>
                </Grid>

                <Grid size={{ xs: 12, md: 7 }}>
                    <Box
                        sx={{
                            position: 'relative',
                            height: { xs: 'auto', md: 'calc(100dvh - 130px)' },
                        }}
                    >
                        <iframe
                            key={iframeKey}
                            ref={iframeRef}
                            id="songbook-viewer-iframe"
                            src="songbook-viewer.html"
                            title={t`Print Songbook`}
                            style={{
                                width: '100%',
                                height: '100%',
                                minHeight: '70vh',
                                border: `1px solid ${theme.palette.border.main}`,
                            }}
                            onLoad={() => setIframeReady(true)}
                        />
                        {loadState === 'loading' && (
                            <Box
                                sx={{
                                    position: 'absolute',
                                    top: 0,
                                    left: 0,
                                    right: 0,
                                    bottom: 0,
                                    display: 'flex',
                                    justifyContent: 'center',
                                    alignItems: 'center',
                                }}
                            >
                                <CircularProgress />
                            </Box>
                        )}
                        {loadState === 'empty' && (
                            <Box
                                sx={{
                                    position: 'absolute',
                                    top: 0,
                                    left: 0,
                                    right: 0,
                                    bottom: 0,
                                    display: 'flex',
                                    justifyContent: 'center',
                                    alignItems: 'center',
                                    p: 2,
                                }}
                            >
                                <Typography>{t`No songs currently in book. Please drag a song from the list into this area to add.`}</Typography>
                            </Box>
                        )}
                        {loadState === 'error' && (
                            <Box
                                sx={{
                                    position: 'absolute',
                                    top: 0,
                                    left: 0,
                                    right: 0,
                                    bottom: 0,
                                    display: 'flex',
                                    flexDirection: 'column',
                                    justifyContent: 'center',
                                    alignItems: 'center',
                                    p: 2,
                                    gap: 2,
                                }}
                            >
                                <Alert severity="error">{t`Database update failed, please check your internet connection`}</Alert>
                                <Button variant="contained" onClick={() => setLoadAttempt((a) => a + 1)}>
                                    {t`Retry`}
                                </Button>
                            </Box>
                        )}
                        {iframeError && loadState !== 'loading' ? (
                            <Box
                                sx={{
                                    position: 'absolute',
                                    top: 0,
                                    left: 0,
                                    right: 0,
                                    bottom: 0,
                                    display: 'flex',
                                    flexDirection: 'column',
                                    justifyContent: 'center',
                                    alignItems: 'center',
                                    p: 2,
                                    gap: 2,
                                    backgroundColor: 'background.default',
                                }}
                            >
                                <Alert severity="error">{t`Database update failed, please check your internet connection`}</Alert>
                                <Button
                                    variant="contained"
                                    onClick={() => {
                                        viewerApiRef.current = null;
                                        setIframeError(false);
                                        setIframeReady(false);
                                        setIframeKey((k) => k + 1);
                                    }}
                                >
                                    {t`Retry`}
                                </Button>
                            </Box>
                        ) : null}
                    </Box>
                </Grid>
            </Grid>
        </Box>
    );
};

// Simple boolean toggle for the include-* checkboxes
const BoolSetting = ({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) => (
    <label>
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} /> {label}
    </label>
);
