import { Modal } from '@mui/material';
import { Spinner, type SpinnerProps } from './spinner';

export { Spinner };

export function LockScreen(props: SpinnerProps) {
    return (
        <Modal open={true}>
            <div>
                <Spinner {...props} />
            </div>
        </Modal>
    );
}
