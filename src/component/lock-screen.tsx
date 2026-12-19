import { Box, CircularProgress, Grid, Modal } from '@mui/material';
import { spinner_message } from '../i18n';

interface SpinnerProps {
    message_code?: string;
}

export function Spinner({ message_code }: SpinnerProps) {
    return (
        <Grid container spacing={0} sx={{ flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
            <Box style={{ textAlign: 'center' }}>
                {message_code ? <h3>{spinner_message(message_code)}</h3> : null}
                <CircularProgress />
            </Box>
        </Grid>
    );
}

export function LockScreen(props: SpinnerProps) {
    return (
        <Modal open={true}>
            <Spinner {...props} />
        </Modal>
    );
}
