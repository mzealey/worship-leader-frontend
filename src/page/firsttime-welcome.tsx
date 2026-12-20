import { t } from '@lingui/core/macro';
import { Button, Typography } from '@mui/material';
import { ThinPage } from '../component/basic';
import { TopBar } from '../component/top-bar';
import { UILanguageChooser } from '../component/uilanguagechooser';

export const PageFirsttimeWelcome = ({ onComplete }: { onComplete: () => void }) => {
    return (
        <ThinPage>
            <TopBar title={t`Welcome`} noMenu />
            <div className="centered-column-page">
                <div>
                    <Typography component="p" variant="inherit" sx={{ margin: '1em 0' }}>
                        {t`Welcome to Worship Leader. On each page there will be a short help message appearing at the bottom of your screen. To see the full help, touch the message. To turn these messages off, go to the settings page.`}
                    </Typography>

                    <Typography component="p" variant="inherit" sx={{ margin: '1em 0' }}>
                        {t`Below, you can choose the language you would like to use the app in.`}
                    </Typography>
                </div>

                <div className="centered-column-control">
                    <UILanguageChooser fullWidth />
                </div>

                <div>
                    <Button onClick={onComplete} size="large" variant="contained" color="primary" fullWidth>
                        {t`Continue`}
                    </Button>
                </div>
            </div>
        </ThinPage>
    );
};
