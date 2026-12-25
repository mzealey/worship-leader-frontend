import { t } from '@lingui/core/macro';
import { Button, ToggleButton, ToggleButtonGroup } from '@mui/material';
import { useAppMode } from '../app-mode';
import { ThinPage } from '../component/basic';
import * as Icon from '../component/icons';
import { TopBar } from '../component/top-bar';
import { UILanguageChooser } from '../component/uilanguagechooser';
import { useSetting } from '../settings-store';

const AppModeChooser = () => {
    const appMode = useAppMode();
    const [, setModeSetting] = useSetting('app-mode');

    return (
        <ToggleButtonGroup
            exclusive
            size="small"
            value={appMode}
            onChange={(_e, value) => {
                if (value !== null) setModeSetting(value);
            }}
            className="firsttime-welcome-mode"
            aria-label={t`App mode`}
        >
            <ToggleButton value="worship">
                <span className="firsttime-welcome-mode-option">
                    <span className="firsttime-welcome-mode-title">
                        <Icon.SymbolHasChord className="firsttime-welcome-mode-icon" />
                        {t`Worship Leader`}
                    </span>
                    <span className="firsttime-welcome-mode-detail">{t`Show everything: advanced search, chords and sheet music`}</span>
                </span>
            </ToggleButton>
            <ToggleButton value="player">
                <span className="firsttime-welcome-mode-option">
                    <span className="firsttime-welcome-mode-title">
                        <Icon.Headphones className="firsttime-welcome-mode-icon" />
                        {t`Player`}
                    </span>
                    <span className="firsttime-welcome-mode-detail">{t`Just listen to worship and see the lyrics`}</span>
                </span>
            </ToggleButton>
        </ToggleButtonGroup>
    );
};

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
