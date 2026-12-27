import { t } from '@lingui/core/macro';
import { Button, FormControlLabel, NativeSelect, Slider, Switch, TextField, ToggleButton, ToggleButtonGroup } from '@mui/material';
import { get_presentation, useCast } from '../dual-present';
import { useSetting, type Settings } from '../settings-store';
import { ChordColorPicker } from './chord-color-picker';
import * as Icon from './icons';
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
    const [presentationMaxLines, setPresentationMaxLines] = useSetting('presentation-max-lines');
    const [presentationTextColor, setPresentationTextColor] = useSetting('presentation-text-color');
    const [presentationTextShadow, setPresentationTextShadow] = useSetting('presentation-text-shadow');
    const [presentationPosition, setPresentationPosition] = useSetting('presentation-position');
    const [showChordsInPresentation] = useSetting('show-chords-in-presentation');
    const max_lines = Number.isFinite(presentationMaxLines) ? presentationMaxLines : 0;
    const brightness = Number.isFinite(presentationBackgroundImageBrightness) ? presentationBackgroundImageBrightness : 0;
    const blur = Number.isFinite(presentationBackgroundImageBlur) ? presentationBackgroundImageBlur : 0;
    const text_shadow = Number.isFinite(presentationTextShadow) ? presentationTextShadow : 0;

    return (
        <div className="presentation-options-content">
            <div className="settings-list">
                <PresentationOptionSwitch setting="show-chords-in-presentation" label={t`Show chords in presentation`} />
                {showChordsInPresentation ? (
                    <div className="settings-field">
                        <ChordColorPicker color={presentationChordColor} onChange={setPresentationChordColor} label={t`Presentation chord colour`} />
                    </div>
                ) : null}
                <PresentationOptionSwitch setting="show-verses-separately" label={t`Show verses separately`} />
                <PresentationOptionSwitch setting="presentation-show-part-title" label={t`Show section headings`} />
                <div className="settings-field">
                    <span className="settings-field-label">{t`Max lines per slide`}</span>
                    <NativeSelect
                        value={max_lines}
                        onChange={(e) => setPresentationMaxLines(Number(e.target.value))}
                        className="settings-control"
                        inputProps={{ 'aria-label': t`Max lines per slide` }}
                    >
                        {MAX_LINES_OPTIONS.map((value) => (
                            <option key={value} value={value}>
                                {value === 0 ? t`No limit` : value}
                            </option>
                        ))}
                    </NativeSelect>
                </div>
                <div className="settings-field">
                    <ChordColorPicker color={presentationBackgroundColor} onChange={setPresentationBackgroundColor} label={t`Background colour`} />
                </div>
                <div className="settings-field">
                    <TextField
                        label={t`Background image`}
                        value={typeof presentationBackgroundImage === 'string' ? presentationBackgroundImage : ''}
                        onChange={(e) => setPresentationBackgroundImage(e.target.value)}
                        placeholder="https://..."
                        size="small"
                        fullWidth
                        className="presentation-image-field"
                    />
                </div>
                <PresentationSlider
                    label={t`Image brightness`}
                    value={brightness}
                    min={-50}
                    max={50}
                    step={5}
                    suffix="%"
                    onChange={setPresentationBackgroundImageBrightness}
                />
                <PresentationSlider label={t`Image blur`} value={blur} min={0} max={20} step={1} suffix="px" onChange={setPresentationBackgroundImageBlur} />
                <div className="settings-field">
                    <ChordColorPicker color={presentationTextColor} onChange={setPresentationTextColor} label={t`Text colour`} />
                </div>
                <PresentationSlider label={t`Text shadow`} value={text_shadow} min={0} max={10} step={1} suffix="px" onChange={setPresentationTextShadow} />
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
