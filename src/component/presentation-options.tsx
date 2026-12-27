import { t } from '@lingui/core/macro';
import { Button, FormControlLabel, IconButton, Slider, Switch, TextField, ToggleButton, ToggleButtonGroup } from '@mui/material';
import { useRef } from 'react';
import { read_background_image_file } from '../background-image';
import { get_presentation, useCast } from '../dual-present';
import { resetSettings, useSetting, type Settings } from '../settings-store';
import { ChordColorPicker } from './chord-color-picker';
import * as Icon from './icons';
import { send_ui_notification } from './notify';
import { PresentationPreview } from './presentation-preview';

const PresentationOptionSwitch = ({ setting, label }: { setting: keyof Settings; label: string }) => {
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

const MAX_LINES_OPTIONS = [0, 1, 2, 4, 6, 8];

const PresentationSlider = ({
    label,
    value,
    min,
    max,
    step,
    suffix,
    onChange,
}: {
    label: string;
    value: number;
    min: number;
    max: number;
    step: number;
    suffix: string;
    onChange: (value: number) => void;
}) => (
    <div className="settings-field presentation-slider-field">
        <div className="presentation-slider-header">
            <span className="settings-field-label">{label}</span>
            <span className="presentation-slider-value">
                {value}
                {suffix}
            </span>
        </div>
        <Slider
            size="small"
            value={value}
            min={min}
            max={max}
            step={step}
            onChange={(_e, newValue) => onChange(Array.isArray(newValue) ? newValue[0] : newValue)}
            aria-label={label}
        />
    </div>
);

export function PresentationOptions() {
    const show_cast_scan = useCast((state) => state.supported && !state.available);
    const [presentationChordColor, setPresentationChordColor] = useSetting('presentation-chord-color');
    const [presentationBackgroundColor, setPresentationBackgroundColor] = useSetting('presentation-background-color');
    const [presentationBackgroundImage, setPresentationBackgroundImage] = useSetting('presentation-background-image');
    const [presentationBackgroundImageBrightness, setPresentationBackgroundImageBrightness] = useSetting('presentation-background-image-brightness');
    const [presentationBackgroundImageBlur, setPresentationBackgroundImageBlur] = useSetting('presentation-background-image-blur');
    const [presentationBackgroundType, setPresentationBackgroundType] = useSetting('presentation-background-type');
    const [presentationMaxLines, setPresentationMaxLines] = useSetting('presentation-max-lines');
    const [presentationTextColor, setPresentationTextColor] = useSetting('presentation-text-color');
    const [presentationTextShadow, setPresentationTextShadow] = useSetting('presentation-text-shadow');
    const [presentationPosition, setPresentationPosition] = useSetting('presentation-position');
    const [showChordsInPresentation] = useSetting('show-chords-in-presentation');
    const [showVersesSeparately] = useSetting('show-verses-separately');
    const max_lines = Number.isFinite(presentationMaxLines) ? presentationMaxLines : 0;
    const brightness = Number.isFinite(presentationBackgroundImageBrightness) ? presentationBackgroundImageBrightness : 0;
    const blur = Number.isFinite(presentationBackgroundImageBlur) ? presentationBackgroundImageBlur : 0;
    const text_shadow = Number.isFinite(presentationTextShadow) ? presentationTextShadow : 0;
    const file_input_ref = useRef<HTMLInputElement>(null);
    const background_type = presentationBackgroundType === 'image' ? 'image' : 'color';
    const background_image = typeof presentationBackgroundImage === 'string' ? presentationBackgroundImage : '';
    const has_stored_image = background_image.trim().length > 0;
    const has_background_image = background_type === 'image' && has_stored_image;

    const open_background_image_picker = () => {
        file_input_ref.current?.click();
    };

    const clear_background_image = () => {
        setPresentationBackgroundImage('');
        open_background_image_picker();
    };

    const handle_background_image_change = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) return;
        try {
            const data_url = await read_background_image_file(file);
            setPresentationBackgroundImage(data_url);
        } catch {
            send_ui_notification({ message: t`Could not load image` });
        }
    };

    const resetPresentationOptions = () => {
        resetSettings([
            'presentation-chord-color',
            'presentation-background-color',
            'presentation-background-type',
            'presentation-background-image',
            'presentation-background-image-brightness',
            'presentation-background-image-blur',
            'presentation-max-lines',
            'presentation-position',
            'presentation-show-part-title',
            'presentation-text-color',
            'presentation-text-shadow',
            'show-chords-in-presentation',
            'show-verses-separately',
        ]);
    };

    return (
        <div className="presentation-options-content">
            <div className="settings-list">
                <div className="settings-field">
                    <ChordColorPicker color={presentationTextColor} onChange={setPresentationTextColor} label={t`Text colour`} />
                </div>
                <PresentationSlider label={t`Text shadow`} value={text_shadow} min={0} max={10} step={1} suffix="px" onChange={setPresentationTextShadow} />
                <PresentationOptionSwitch setting="show-chords-in-presentation" label={t`Show chords in presentation`} />
                {showChordsInPresentation ? (
                    <div className="settings-field">
                        <ChordColorPicker color={presentationChordColor} onChange={setPresentationChordColor} label={t`Presentation chord colour`} />
                    </div>
                ) : null}
                <PresentationOptionSwitch setting="show-verses-separately" label={t`Show verses on separate slides`} />
                {showVersesSeparately ? (
                    <>
                        <PresentationOptionSwitch setting="presentation-show-part-title" label={t`Show section headings`} />
                        <div className="settings-label presentation-inline-field">
                            <span className="presentation-inline-label">{t`Max lines per slide`}</span>
                            <TextField
                                select
                                size="small"
                                value={max_lines}
                                onChange={(e) => setPresentationMaxLines(Number(e.target.value))}
                                className="presentation-max-lines-select"
                                slotProps={{ select: { native: true, inputProps: { 'aria-label': t`Max lines per slide` } } }}
                            >
                                {MAX_LINES_OPTIONS.map((value) => (
                                    <option key={value} value={value}>
                                        {value === 0 ? t`No limit` : value}
                                    </option>
                                ))}
                            </TextField>
                        </div>
                    </>
                ) : null}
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
                        <ToggleButton value="top">
                            <Icon.VerticalAlignTop fontSize="small" />
                            {t`Top`}
                        </ToggleButton>
                        <ToggleButton value="middle">
                            <Icon.VerticalAlignCenter fontSize="small" />
                            {t`Middle`}
                        </ToggleButton>
                    </ToggleButtonGroup>
                </div>
            </div>
            <div className="presentation-options-subsection">
                <div className="presentation-options-subsection-title">{t`Background`}</div>
                <input
                    ref={file_input_ref}
                    type="file"
                    accept="image/*"
                    className="presentation-background-image-input"
                    aria-label={t`Background image`}
                    onChange={handle_background_image_change}
                />
                <div className="settings-list">
                    <div className="settings-field">
                        <ToggleButtonGroup
                            exclusive
                            size="small"
                            value={background_type}
                            onChange={(_e, value) => {
                                if (value === 'color') {
                                    setPresentationBackgroundType('color');
                                } else if (value === 'image') {
                                    setPresentationBackgroundType('image');
                                    if (!has_stored_image) open_background_image_picker();
                                } else if (background_type === 'image' && !has_stored_image) {
                                    open_background_image_picker();
                                }
                            }}
                            className="settings-control"
                            aria-label={t`Background`}
                        >
                            <ToggleButton value="color">
                                <Icon.Palette fontSize="small" />
                                {t`Colour`}
                            </ToggleButton>
                            <ToggleButton value="image">
                                <Icon.Image fontSize="small" />
                                {t`Image`}
                            </ToggleButton>
                        </ToggleButtonGroup>
                    </div>
                    {background_type === 'color' ? (
                        <div className="settings-field">
                            <ChordColorPicker color={presentationBackgroundColor} onChange={setPresentationBackgroundColor} label={t`Background colour`} />
                        </div>
                    ) : (
                        <>
                            <div className="settings-field presentation-background-image-field">
                                {has_background_image ? (
                                    <div className="presentation-background-image-preview">
                                        <img src={background_image} alt="" />
                                        <Button
                                            size="small"
                                            variant="contained"
                                            className="presentation-background-image-update"
                                            onClick={open_background_image_picker}
                                            startIcon={<Icon.Upload />}
                                        >
                                            {t`Update`}
                                        </Button>
                                        <IconButton
                                            size="small"
                                            className="presentation-background-image-clear"
                                            onClick={clear_background_image}
                                            aria-label={t`Remove`}
                                            title={t`Remove`}
                                        >
                                            <Icon.Close fontSize="small" />
                                        </IconButton>
                                    </div>
                                ) : null}
                            </div>
                            {has_background_image ? (
                                <>
                                    <PresentationSlider
                                        label={t`Image brightness`}
                                        value={brightness}
                                        min={-50}
                                        max={50}
                                        step={5}
                                        suffix="%"
                                        onChange={setPresentationBackgroundImageBrightness}
                                    />
                                    <PresentationSlider
                                        label={t`Image blur`}
                                        value={blur}
                                        min={0}
                                        max={20}
                                        step={1}
                                        suffix="px"
                                        onChange={setPresentationBackgroundImageBlur}
                                    />
                                </>
                            ) : null}
                        </>
                    )}
                </div>
            </div>
            <Button variant="outlined" color="primary" fullWidth startIcon={<Icon.ReloadSong />} onClick={resetPresentationOptions}>
                {t`Reset to defaults`}
            </Button>
            {show_cast_scan ? (
                <Button
                    color="primary"
                    variant="contained"
                    fullWidth
                    startIcon={<Icon.CastConnected />}
                    onClick={() => get_presentation().then((p) => p.enter_cast_mode())}
                >
                    {t`Rescan for wireless screens`}
                </Button>
            ) : null}
            <PresentationPreview />
        </div>
    );
}
