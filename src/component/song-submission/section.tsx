import { Typography } from '@mui/material';
import type { FieldValidation } from '../../song-submission-validation';

export function ValidationMessages({ validation, showErrors = true }: { validation?: FieldValidation; showErrors?: boolean }) {
    const errors = showErrors ? (validation?.errors ?? []) : [];
    const warnings = validation?.warnings ?? [];
    if (!errors.length && !warnings.length) return null;

    return (
        <div className="submission-messages">
            {errors.map((message, index) => (
                <Typography key={`error-${index}`} component="p" variant="caption" color="error" className="submission-message submission-message-error">
                    {message}
                </Typography>
            ))}
            {warnings.map((message, index) => (
                <Typography key={`warning-${index}`} component="p" variant="caption" className="submission-message submission-message-warning">
                    {message}
                </Typography>
            ))}
        </div>
    );
}
