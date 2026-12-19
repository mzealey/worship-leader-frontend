import { t } from '@lingui/core/macro';
import { Button, Grid } from '@mui/material';
import { ThinPage } from '../component/basic';
import { TopBar } from '../component/top-bar';
import { UILanguageChooser } from '../component/uilanguagechooser';

export const PageFirsttimeWelcome = ({ onComplete }: { onComplete: () => void }) => {
    return (
        <ThinPage>
            <TopBar title={t`Welcome`} noMenu />
            <Grid container spacing={2} sx={{ alignItems: 'center', justifyContent: 'center', flexDirection: 'column', textAlign: 'center' }}>
                <Grid>
                    <p>{t`Welcome to Worship Leader. On each page there will be a short help message appearing at the bottom of your screen. To see the full help, touch the message. To turn these messages off, go to the settings page.`}</p>

                    <p>{t`Below, you can choose the language you would like to use the app in.`}</p>
                </Grid>

                <Grid>
                    <UILanguageChooser fullWidth />
                </Grid>

                <Grid>
                    <Button onClick={onComplete} size="large" variant="contained" color="primary" fullWidth>
                        {t`Continue`}
                    </Button>
                </Grid>
            </Grid>
        </ThinPage>
    );
};
