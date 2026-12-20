import { t } from '@lingui/core/macro';
import { Button, Typography } from '@mui/material';
import { TopBar } from '../component/top-bar';

export const PageDbLoadFailed = () => {
    return (
        <div className="db-load-failed">
            <TopBar title={t`Connection Error`} noMenu />
            <div className="db-load-failed-content">
                <Typography component="h5" variant="inherit">
                    {t`Connection Error`}
                </Typography>
                <Typography component="p" variant="inherit">
                    {t`Error fetching initialization data. Please turn your internet connection on and click 'Retry' below.`}
                </Typography>
                <Button variant="contained" color="primary" size="large" onClick={() => window.location.reload()}>
                    {t`Retry`}
                </Button>
            </div>
        </div>
    );
};
