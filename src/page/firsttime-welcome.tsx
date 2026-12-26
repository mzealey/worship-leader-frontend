import { t } from '@lingui/core/macro';
import { Button } from '@mui/material';
import { AppModeChooser } from '../component/app-mode-chooser';
import { ThinPage } from '../component/basic';
import { TopBar } from '../component/top-bar';
import { UILanguageChooser } from '../component/uilanguagechooser';

export const PageFirsttimeWelcome = ({ onComplete }: { onComplete: () => void }) => {
    return (
        <ThinPage>
            <TopBar title={t`Welcome to Worship Leader`} noMenu />
            <div className="firsttime-welcome-page">
                <div className="firsttime-welcome-field">
                    <span className="firsttime-welcome-label">{t`App language`}</span>
                    <UILanguageChooser fullWidth />
                </div>

                <div className="firsttime-welcome-field">
                    <span className="firsttime-welcome-label">{t`App mode`}</span>
                    <AppModeChooser />
                </div>

                <Button onClick={onComplete} size="large" variant="contained" color="primary" fullWidth>
                    {t`Continue`}
                </Button>
            </div>
        </ThinPage>
    );
};
