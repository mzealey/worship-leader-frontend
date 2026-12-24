import { t } from '@lingui/core/macro';
import { CircularProgress, LinearProgress } from '@mui/material';

export interface SpinnerProps {
    message_code?: string;
    /** Progress between 0 and 1. When omitted an indeterminate spinner is shown. */
    progress?: number;
}

function spinner_message(code: string): string {
    switch (code) {
        case 'initializing':
            return t`Initializing...`;
        case 'updating':
            return t`Updating the database...`;
        default:
            return code;
    }
}

export function Spinner({ message_code, progress }: SpinnerProps) {
    const show_progress = message_code === 'updating' || progress !== undefined;
    return (
        <div className="full-height-center">
            <div className="spinner">
                {message_code ? <h3>{spinner_message(message_code)}</h3> : null}
                {show_progress ? (
                    <LinearProgress
                        className="spinner-progress"
                        variant={progress !== undefined ? 'determinate' : 'indeterminate'}
                        value={progress !== undefined ? Math.max(0, Math.min(100, Math.round(progress * 100))) : undefined}
                    />
                ) : (
                    <CircularProgress />
                )}
                {progress !== undefined ? <div className="spinner-progress-label">{Math.round(progress * 100)}%</div> : null}
            </div>
        </div>
    );
}
