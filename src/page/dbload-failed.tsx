import { t } from '@lingui/core/macro';
import { Box, Button, Typography } from '@mui/material';
import { TopBar } from '../component/top-bar';

export const PageDbLoadFailed = () => {
    return (
        <Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
            <TopBar title={t`Connection Error`} noMenu />
            <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', p: 3 }}>
                <Typography variant="h5" gutterBottom>
                    {t`Connection Error`}
                </Typography>
                <Typography variant="body1" sx={{ mb: 3, textAlign: 'center', maxWidth: 500 }}>
                    {t`Error fetching initialization data. Please turn your internet connection on and click 'Retry' below.`}
                </Typography>
                <Button variant="contained" color="primary" size="large" onClick={() => window.location.reload()}>
                    {t`Retry`}
                </Button>
            </Box>
        </Box>
    );
};
