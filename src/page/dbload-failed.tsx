import { t } from '@lingui/core/macro';
import { Button } from '@mui/material';
import { TopBar } from '../component/top-bar';

export const PageDbLoadFailed = () => {
    return (
        <div className="db-load-failed">
            <TopBar title={t`Connection Error`} noMenu />
            <div className="db-load-failed-content">
                <h5>{t`Connection Error`}</h5>
                <p>{t`Error fetching initialization data. Please turn your internet connection on and click 'Retry' below.`}</p>
                <Button variant="contained" color="primary" size="large" onClick={() => window.location.reload()}>
                    {t`Retry`}
                </Button>
            </div>
        </div>
    );
};
