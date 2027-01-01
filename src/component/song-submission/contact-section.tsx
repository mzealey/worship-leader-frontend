import { t } from '@lingui/core/macro';
import { TextField } from '@mui/material';
import type { FieldValidation } from '../../song-submission-validation';
import { ValidationMessages } from './section';

interface ContactSectionProps {
    email: string;
    onEmailChange: (email: string) => void;
    onEmailBlur: () => void;
    validation: FieldValidation;
    showErrors: boolean;
}

export function ContactSection({ email, onEmailChange, onEmailBlur, validation, showErrors }: ContactSectionProps) {
    const has_error = showErrors && validation.errors.length > 0;

    return (
        <div className="submission-field">
            <TextField
                label={t`Your email address`}
                type="email"
                value={email}
                onChange={(event) => onEmailChange(event.target.value)}
                onBlur={onEmailBlur}
                required
                fullWidth
                autoComplete="email"
                error={has_error}
                aria-invalid={has_error}
            />
            <ValidationMessages validation={validation} showErrors={showErrors} />
        </div>
    );
}
