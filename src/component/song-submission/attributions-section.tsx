import { t } from '@lingui/core/macro';
import { Button, IconButton, NativeSelect, TextField } from '@mui/material';
import { song_info_label } from '../../i18n';
import { ATTRIBUTION_TYPES, type FieldValidation, type SongSubmissionAttribution } from '../../song-submission-validation';
import * as Icon from '../icons';
import { ValidationMessages } from './section';

interface AttributionsSectionProps {
    attributions: SongSubmissionAttribution[];
    onAttributionChange: (index: number, attribution: SongSubmissionAttribution) => void;
    onAddAttribution: () => void;
    onRemoveAttribution: (index: number) => void;
    validation: FieldValidation;
    showErrors: boolean;
}

export function AttributionsSection({
    attributions,
    onAttributionChange,
    onAddAttribution,
    onRemoveAttribution,
    validation,
    showErrors,
}: AttributionsSectionProps) {
    return (
        <div className="submission-section">
            <span className="edit-field-label">{t`Attributions`}</span>
            {attributions.map((attribution, index) => (
                <div className="submission-row submission-attribution-row" key={index}>
                    <NativeSelect
                        value={attribution.type}
                        onChange={(event) => onAttributionChange(index, { ...attribution, type: event.target.value })}
                        inputProps={{ 'aria-label': t`Attribution type` }}
                        className="submission-attribution-type"
                    >
                        {ATTRIBUTION_TYPES.map((type) => (
                            <option key={type} value={type}>
                                {song_info_label(type)}
                            </option>
                        ))}
                    </NativeSelect>
                    <TextField
                        label={t`Name`}
                        value={attribution.value}
                        onChange={(event) => onAttributionChange(index, { ...attribution, value: event.target.value })}
                        fullWidth
                        size="small"
                    />
                    <IconButton aria-label={t`Remove attribution`} title={t`Remove attribution`} onClick={() => onRemoveAttribution(index)} color="error">
                        <Icon.Delete />
                    </IconButton>
                </div>
            ))}
            <div>
                <Button variant="text" size="small" startIcon={<Icon.Add />} onClick={onAddAttribution}>
                    {t`Add attribution`}
                </Button>
            </div>
            <ValidationMessages validation={validation} showErrors={showErrors} />
        </div>
    );
}
