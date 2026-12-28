import { t } from '@lingui/core/macro';
import { Button, Drawer, IconButton, Typography, useMediaQuery } from '@mui/material';
import type { ReactNode } from 'react';
import { locale_dir, useAppLang } from '../i18n';
import { usePagePadding } from '../page-padding';
import {
    CHORD_FONT_SIZE_MAX,
    CHORD_FONT_SIZE_MIN,
    CHORD_FONT_SIZE_STEP,
    normalize_chord_font_size,
    normalize_song_zoom,
    resetSettings,
    SONG_ZOOM_MAX,
    SONG_ZOOM_MIN,
    SONG_ZOOM_STEP,
    useSetting,
} from '../settings-store';
import { capitalize_first } from '../util';
import { ChordColorPicker } from './chord-color-picker';
import * as Icon from './icons';
import { AutoScrollSpeedControl, SettingSwitch, type BooleanSettingKey } from './setting-controls';

const parse_switch_label = (label: string): { title: string; detail?: string } => {
    const match = label.match(/^(.*?)\s*\(([^()]+)\)\s*(.*)$/);
    if (!match) return { title: label };

    return {
        title: capitalize_first(`${match[1].trimEnd()}${match[3].trim()}`),
        detail: capitalize_first(match[2].trim()),
    };
};

export const ViewOptionSwitch = ({ setting, label, help }: { setting: BooleanSettingKey; label: ReactNode; help?: string }) => {
    const parsed: { title: ReactNode; detail?: string } = typeof label === 'string' ? parse_switch_label(label) : { title: label };
    return (
        <SettingSwitch
            setting={setting}
            label={parsed.title}
            detail={parsed.detail}
            help={help}
            rowClassName="view-options-row"
            labelClassName="view-options-label"
        />
    );
};

export function SongViewOptionsContent() {
    const [displayLyrics] = useSetting('display-lyrics');
    const [zoom, setZoom] = useSetting('song-zoom');
    const [chordFontSize, setChordFontSize] = useSetting('chord-font-size');
    const [color, setColor] = useSetting('chord-color');
    const [displayChords] = useSetting('display-chords');
    const changeZoom = (delta: number) => {
        setZoom(normalize_song_zoom(zoom + delta));
    };

    const changeChordFontSize = (delta: number) => {
        setChordFontSize(normalize_chord_font_size(chordFontSize + delta));
    };

    const resetViewOptions = () => {
        resetSettings([
            'song-zoom',
            'chord-font-size',
            'chord-color',
            'display-chords',
            'sidebyside',
            'show-fingering',
            'show-chord-sheet',
            'show-chords-once',
            'simplify-chords',
            'show-chord-boxes',
            'use-h-notation',
            'use-solfege',
            'auto-scroll-speed',
        ]);
    };

    return (
        <div className="view-options-content">
            <ViewOptionSwitch setting="display-lyrics" label={t`Display Lyrics? (security measure for people in countries where phones may be searched)`} />

            {displayLyrics ? (
                <>
                    <ViewOptionSwitch
                        setting="sidebyside"
                        label={t`Side-by-side translations`}
                        help={t`Show a second translation beside the main song in two equal-width columns. The secondary column is lyrics only, without chords or chord fingerings.`}
                    />

                    <div className="view-options-field" data-help-target="setting-song-font-size">
                        <span className="view-options-field-label">{t`Song font size`}</span>
                        <div className="view-options-zoom">
                            <IconButton
                                onClick={() => changeZoom(-SONG_ZOOM_STEP)}
                                title={t`Decrease font size`}
                                aria-label={t`Decrease font size`}
                                disabled={zoom <= SONG_ZOOM_MIN}
                            >
                                <Icon.Remove />
                            </IconButton>
                            <span className="view-options-zoom-value" aria-live="polite">
                                {zoom}%
                            </span>
                            <IconButton
                                onClick={() => changeZoom(SONG_ZOOM_STEP)}
                                title={t`Increase font size`}
                                aria-label={t`Increase font size`}
                                disabled={zoom >= SONG_ZOOM_MAX}
                            >
                                <Icon.Add />
                            </IconButton>
                        </div>
                    </div>

                    <hr className="view-options-divider" />

                    <ViewOptionSwitch setting="display-chords" label={t`Display Chords?`} />

                    {displayChords ? (
                        <>
                            <div className="view-options-field" data-help-target="setting-chord-font-size">
                                <span className="view-options-field-label">{t`Chord font size`}</span>
                                <div className="view-options-zoom">
                                    <IconButton
                                        onClick={() => changeChordFontSize(-CHORD_FONT_SIZE_STEP)}
                                        title={t`Decrease chord font size`}
                                        aria-label={t`Decrease chord font size`}
                                        disabled={chordFontSize <= CHORD_FONT_SIZE_MIN}
                                    >
                                        <Icon.Remove />
                                    </IconButton>
                                    <span className="view-options-zoom-value" aria-live="polite">
                                        {chordFontSize}%
                                    </span>
                                    <IconButton
                                        onClick={() => changeChordFontSize(CHORD_FONT_SIZE_STEP)}
                                        title={t`Increase chord font size`}
                                        aria-label={t`Increase chord font size`}
                                        disabled={chordFontSize >= CHORD_FONT_SIZE_MAX}
                                    >
                                        <Icon.Add />
                                    </IconButton>
                                </div>
                            </div>

                            <div className="view-options-field" data-help-target="setting-chord-color">
                                <ChordColorPicker color={color} onChange={setColor} />
                            </div>

                            <ViewOptionSwitch setting="show-chord-boxes" label={t`Show chord boxes`} />
                            <ViewOptionSwitch setting="show-chords-once" label={t`Show chords once per progression (hide repeated chord labels)`} />
                            <ViewOptionSwitch
                                setting="show-fingering"
                                label={t`Show chord fingering for guitar?`}
                                help={t`Show the guitar chord diagram beside each chord in the lyrics, with alternate fingerings and audio playback.`}
                            />
                            <ViewOptionSwitch setting="show-chord-sheet" label={t`Show all chord fingerings at the top?`} />
                            <ViewOptionSwitch setting="use-h-notation" label={t`Chords in German/Russian notation (H instead of B)?`} />
                            <ViewOptionSwitch setting="use-solfege" label={t`Chords in Solfège (do re mi)?`} />
                            <SettingSwitch
                                setting="simplify-chords"
                                label={t`Simplify chords`}
                                detail="E7/G -> E"
                                rowClassName="view-options-row"
                                labelClassName="view-options-label"
                            />
                        </>
                    ) : null}

                    <hr className="view-options-divider" />

                    <AutoScrollSpeedControl />
                </>
            ) : null}

            <Button variant="outlined" color="primary" fullWidth startIcon={<Icon.ReloadSong />} onClick={resetViewOptions}>
                {t`Reset to defaults`}
            </Button>
        </div>
    );
}

interface SongViewOptionsProps {
    open: boolean;
    onClose: () => void;
}

export function SongViewOptions({ open, onClose }: SongViewOptionsProps) {
    const { appLang } = useAppLang();
    const pagePaddingTop = usePagePadding((state) => state.top);
    const pagePaddingBottom = usePagePadding((state) => state.bottom);
    const isMobile = useMediaQuery('(max-width: 599.95px)');
    const isRtl = locale_dir(appLang) === 'rtl';

    const paperStyle = isMobile ? { maxHeight: `calc(70vh - ${pagePaddingBottom}px)` } : { top: pagePaddingTop, bottom: pagePaddingBottom, height: 'auto' };

    return (
        <Drawer
            anchor={isMobile ? 'bottom' : isRtl ? 'left' : 'right'}
            open={open}
            onClose={onClose}
            slotProps={{
                root: { sx: (theme) => ({ zIndex: theme.zIndex.modal + 2 }) },
                backdrop: { className: 'song-view-options-backdrop' },
                transition: { direction: isMobile ? 'up' : isRtl ? 'right' : 'left' },
                paper: {
                    id: 'song-view-options',
                    className: 'song-view-options-drawer',
                    role: 'complementary',
                    'aria-label': t`View options`,
                    style: paperStyle,
                },
            }}
        >
            <div className="song-view-options-header">
                <Typography component="h6" variant="inherit">
                    {t`View options`}
                </Typography>
                <IconButton onClick={onClose} title={t`Close`} aria-label={t`Close view options`} size="small">
                    <Icon.Close />
                </IconButton>
            </div>

            <div className="song-view-options-content">
                <SongViewOptionsContent />
            </div>
        </Drawer>
    );
}
