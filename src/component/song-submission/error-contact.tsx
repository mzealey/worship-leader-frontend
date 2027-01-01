import { t } from '@lingui/core/macro';
import { Typography } from '@mui/material';

export const SUPPORT_EMAIL = 'info@worshipleaderapp.com';

export function SubmissionErrorContact() {
    return (
        <Typography component="p" variant="caption" className="submission-error-contact">
            {t`If you have any problems, you can email us directly at`} <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
        </Typography>
    );
}
