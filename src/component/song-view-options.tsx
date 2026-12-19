import { t } from '@lingui/core/macro';
import { FormControlLabel, IconButton, Switch } from '@mui/material';
import clsx from 'clsx';
import { useCallback, useRef, useState, type CSSProperties } from 'react';
import { usePagePadding } from '../page-padding';
import { normalize_song_zoom, SONG_ZOOM_MAX, SONG_ZOOM_MIN, SONG_ZOOM_STEP, useSetting, type Settings } from '../settings-store';
import { ChordColorPicker } from './chord-color-picker';
import * as Icon from './icons';

const ViewOptionSwitch = ({ setting, label }: { setting: keyof Settings; label: string }) => {
    const [isSet, setSetting] = useSetting(setting) as [boolean, (_isSet: boolean) => void];

    return (
        <FormControlLabel
            className="view-options-label"
            label={label}
            labelPlacement="start"
            control={<Switch checked={isSet} onChange={(_e, checked) => setSetting(checked)} />}
        />
    );
};

interface SongViewOptionsProps {
    open: boolean;
    onClose: () => void;
}

export function SongViewOptions({ open, onClose }: SongViewOptionsProps) {
    const [zoom, setZoom] = useSetting('song-zoom');
    const [color, setColor] = useSetting('chord-color');
    const [displayChords] = useSetting('display-chords');
    const pagePaddingTop = usePagePadding((state) => state.top);
    const pagePaddingBottom = usePagePadding((state) => state.bottom);
    const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
    const swatchRef = useRef<HTMLDivElement>(null);

    const handleOpen = useCallback((el: HTMLElement) => {
        setAnchorEl(el);
    }, []);

    const handleClose = useCallback(() => {
        setAnchorEl(null);
    }, []);

    const handleColorClick = () => {
        if (anchorEl) setAnchorEl(null);
        else swatchRef.current?.click();
    };

    const changeZoom = (delta: number) => {
        setZoom(normalize_song_zoom(zoom + delta));
    };

    if (!open) return null;

    const openColorPicker = Boolean(anchorEl);
    const style = {
        '--view-options-top': `${pagePaddingTop}px`,
        '--view-options-bottom': `${pagePaddingBottom}px`,
    } as CSSProperties;

    return (
        <aside id="song-view-options" className={clsx('song-view-options', open && 'open')} style={style} aria-label={t`View options`}>
            <div className="song-view-options-header">
                <h6>{t`View options`}</h6>
                <IconButton onClick={onClose} title={t`Close`} aria-label={t`Close view options`} size="small">
                    <Icon.Close />
                </IconButton>
            </div>

            <div className="song-view-options-content">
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
                        <ViewOptionSwitch setting="show-fingering" label={t`Show chord fingering for guitar?`} />
                        <ViewOptionSwitch setting="use-solfege" label={t`Chords in Solfège (do re mi)?`} />

                        <div className="view-options-field">
                            <div
                                className="view-options-color-row"
                                role="button"
                                tabIndex={0}
                                onClick={handleColorClick}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        handleColorClick();
                                    }
                                }}
                            >
                                <ChordColorPicker
                                    ref={swatchRef}
                                    color={color}
                                    onChange={setColor}
                                    open={openColorPicker}
                                    anchorEl={anchorEl}
                                    onOpen={handleOpen}
                                    onClose={handleClose}
                                />
                                <span>
                                    {t`Chord colour`}: {color}
                                </span>
                            </div>
                        </div>
                    </>
                ) : null}

                <ViewOptionSwitch setting="sidebyside" label={t`Do side-by-side display of translated songs`} />
            </div>
        </aside>
    );
}
