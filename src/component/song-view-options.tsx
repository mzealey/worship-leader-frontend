import { t } from '@lingui/core/macro';
import { Button, Drawer, FormControlLabel, IconButton, Slider, Switch, Typography, useMediaQuery } from '@mui/material';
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
    type Settings,
} from '../settings-store';
import { capitalize_first } from '../util';
import { ChordColorPicker } from './chord-color-picker';
import * as Icon from './icons';

const format_switch_label = (label: string) => {
    const match = label.match(/^(.*?)\s*\(([^()]+)\)\s*(.*)$/);
    if (!match) return label;

    const title = capitalize_first(`${match[1].trimEnd()}${match[3].trim()}`);
    const detail = capitalize_first(match[2].trim());
    return (
        <span className="view-options-label-text">
            <Typography component="span" variant="body1" className="view-options-label-title">
                {title}
            </Typography>
            <Typography component="span" variant="body2" color="text.secondary" className="view-options-label-detail">
                {detail}
            </Typography>
        </span>
    );
};

const ViewOptionSwitch = ({ setting, label }: { setting: keyof Settings; label: string }) => {
    const [isSet, setSetting] = useSetting(setting) as [boolean, (_isSet: boolean) => void];

    return (
        <FormControlLabel
            className="view-options-label"
            label={format_switch_label(label)}
            labelPlacement="start"
            control={<Switch checked={isSet} onChange={(_e, checked) => setSetting(checked)} />}
        />
    );
};

export function SongViewOptionsContent() {
    const [displayLyrics] = useSetting('display-lyrics');
    const [zoom, setZoom] = useSetting('song-zoom');
    const [chordFontSize, setChordFontSize] = useSetting('chord-font-size');
    const [color, setColor] = useSetting('chord-color');
    const [displayChords] = useSetting('display-chords');
    const [autoScrollSpeed, setAutoScrollSpeed] = useSetting('auto-scroll-speed');
    const [autoAdvanceInterval, setAutoAdvanceInterval] = useSetting('auto-advance-interval');
    const scroll_speed = typeof autoScrollSpeed === 'number' && Number.isFinite(autoScrollSpeed) ? autoScrollSpeed : 40;
    const advance_interval = typeof autoAdvanceInterval === 'number' && Number.isFinite(autoAdvanceInterval) ? autoAdvanceInterval : 30;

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
            'simplify-chords',
            'show-chord-boxes',
            'use-h-notation',
            'use-solfege',
            'auto-scroll-speed',
            'auto-advance-interval',
        ]);
    };

    return (
        <div className="view-options-content">
            <ViewOptionSwitch setting="display-lyrics" label={t`Display Lyrics? (security measure for people in countries where phones may be searched)`} />

            {displayLyrics ? (
                <>
                    <ViewOptionSwitch setting="sidebyside" label={t`Do side-by-side display of translated songs`} />

                    <div className="view-options-field">
                        <div className="view-options-slider-header">
                            <span className="view-options-field-label">{t`Auto-scroll speed`}</span>
                            <span className="view-options-slider-value">{scroll_speed} px/s</span>
                        </div>
                        <Slider
                            size="small"
                            min={10}
                            max={120}
                            step={5}
                            value={scroll_speed}
                            onChange={(_e, value) => setAutoScrollSpeed(Array.isArray(value) ? value[0] : value)}
                            aria-label={t`Auto-scroll speed`}
                        />
                    </div>

                    <div className="view-options-field">
                        <div className="view-options-slider-header">
                            <span className="view-options-field-label">{t`Auto-advance interval`}</span>
                            <span className="view-options-slider-value">{advance_interval} s</span>
                        </div>
                        <Slider
                            size="small"
                            min={5}
                            max={120}
                            step={5}
                            value={advance_interval}
                            onChange={(_e, value) => setAutoAdvanceInterval(Array.isArray(value) ? value[0] : value)}
                            aria-label={t`Auto-advance interval`}
                        />
                    </div>

                    <div className="view-options-field">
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

                    <ViewOptionSwitch setting="display-chords" label={t`Display Chords?`} />

                    {displayChords ? (
                        <>
                            <div className="view-options-field">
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

                            <div className="view-options-field">
                                <ChordColorPicker color={color} onChange={setColor} />
                            </div>

                            <ViewOptionSwitch setting="simplify-chords" label={t`Simplify chords`} />
                            <ViewOptionSwitch setting="show-chord-boxes" label={t`Show chord boxes`} />
                            <ViewOptionSwitch setting="show-fingering" label={t`Show chord fingering for guitar?`} />
                            <ViewOptionSwitch setting="show-chord-sheet" label={t`Show all chord fingerings at the top?`} />
                            <ViewOptionSwitch setting="use-h-notation" label={t`Chords in German/Russian notation (H instead of B)?`} />
                            <ViewOptionSwitch setting="use-solfege" label={t`Chords in Solfège (do re mi)?`} />
                        </>
                    ) : null}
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
    const pagePaddingTop = usePagePadding((state) => state.top);
    const pagePaddingBottom = usePagePadding((state) => state.bottom);
    const isMobile = useMediaQuery('(max-width: 599.95px)');

    const paperStyle = isMobile ? { maxHeight: `calc(70vh - ${pagePaddingBottom}px)` } : { top: pagePaddingTop, bottom: pagePaddingBottom, height: 'auto' };

    return (
        <Drawer
            anchor={isMobile ? 'bottom' : 'right'}
            open={open}
            onClose={onClose}
            slotProps={{
                root: { sx: (theme) => ({ zIndex: theme.zIndex.modal + 2 }) },
                backdrop: { className: 'song-view-options-backdrop' },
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
