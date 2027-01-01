import { t } from '@lingui/core/macro';
import { TextField } from '@mui/material';

interface OtherInfoSectionProps {
    value: string;
    onChange: (value: string) => void;
}

export function OtherInfoSection({ value, onChange }: OtherInfoSectionProps) {
    return (
        <TextField
            label={t`Other information (optional)`}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            fullWidth
            multiline
            minRows={3}
            maxRows={6}
        />
    );
}
