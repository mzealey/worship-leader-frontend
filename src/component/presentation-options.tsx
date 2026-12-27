import { t } from '@lingui/core/macro';
import { Button, FormControlLabel, Switch, ToggleButton, ToggleButtonGroup } from '@mui/material';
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

export function PresentationOptions() {
    const show_cast_scan = useCast((state) => state.supported && !state.available);
    const [presentationChordColor, setPresentationChordColor] = useSetting('presentation-chord-color');
    const [presentationBackgroundColor, setPresentationBackgroundColor] = useSetting('presentation-background-color');
    const [presentationTextColor, setPresentationTextColor] = useSetting('presentation-text-color');
    const [presentationPosition, setPresentationPosition] = useSetting('presentation-position');
    const [showChordsInPresentation] = useSetting('show-chords-in-presentation');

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
                <div className="settings-field">
                    <ChordColorPicker color={presentationBackgroundColor} onChange={setPresentationBackgroundColor} label={t`Background colour`} />
                </div>
                <div className="settings-field">
                    <ChordColorPicker color={presentationTextColor} onChange={setPresentationTextColor} label={t`Text colour`} />
                </div>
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
