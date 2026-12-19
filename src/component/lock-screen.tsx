import { t } from '@lingui/core/macro';
import { CircularProgress, Modal } from '@mui/material';

interface SpinnerProps {
    message_code?: string;
}

function spinner_message(code: string): string {
    switch (code) {
        case 'initializing':
            return t`Initializing...`;
        default:
            return code;
    }
}

export function Spinner({ message_code }: SpinnerProps) {
    return (
        <div className="full-height-center">
            <div className="spinner">
                {message_code ? <h3>{spinner_message(message_code)}</h3> : null}
                <CircularProgress />
            </div>
        </div>
    );
}

export function LockScreen(props: SpinnerProps) {
    return (
        <Modal open={true}>
            <div>
                <Spinner {...props} />
            </div>
        </Modal>
    );
}
