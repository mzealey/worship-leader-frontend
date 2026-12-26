import { t } from '@lingui/core/macro';
import { ToggleButton, ToggleButtonGroup } from '@mui/material';
import { useAppMode } from '../app-mode';
import { useSetting } from '../settings-store';

const WorshipLeaderIllustration = () => (
    <svg className="app-mode-chooser-illustration" data-testid="worship-mode-illustration" viewBox="0 0 160 104" fill="none" aria-hidden="true">
        <g fill="currentColor">
            <text x="14" y="17" fontSize="12" fontWeight="700">
                G
            </text>
            <text x="43" y="17" fontSize="12" fontWeight="700">
                D
            </text>
            <text x="72" y="17" fontSize="12" fontWeight="700">
                Em
            </text>
            <text x="104" y="17" fontSize="12" fontWeight="700">
                C
            </text>
            <rect x="14" y="26" width="30" height="5" rx="2.5" opacity="0.75" />
            <rect x="48" y="26" width="20" height="5" rx="2.5" opacity="0.75" />
            <rect x="72" y="26" width="36" height="5" rx="2.5" opacity="0.75" />
            <rect x="112" y="26" width="22" height="5" rx="2.5" opacity="0.75" />
            <rect x="138" y="26" width="8" height="5" rx="2.5" opacity="0.75" />
        </g>
        <g stroke="currentColor" strokeWidth="1.2" opacity="0.4">
            <line x1="12" y1="56" x2="148" y2="56" />
            <line x1="12" y1="62" x2="148" y2="62" />
            <line x1="12" y1="68" x2="148" y2="68" />
            <line x1="12" y1="74" x2="148" y2="74" />
            <line x1="12" y1="80" x2="148" y2="80" />
        </g>
        <g stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <ellipse cx="32" cy="74" rx="5" ry="3.5" fill="currentColor" stroke="none" />
            <line x1="37" y1="74" x2="37" y2="58" />
            <ellipse cx="58" cy="62" rx="5" ry="3.5" fill="currentColor" stroke="none" />
            <line x1="63" y1="62" x2="63" y2="50" />
            <line x1="37" y1="58" x2="63" y2="50" />
            <ellipse cx="92" cy="80" rx="5" ry="3.5" fill="currentColor" stroke="none" />
            <line x1="97" y1="80" x2="97" y2="62" />
            <ellipse cx="118" cy="68" rx="5" ry="3.5" fill="currentColor" stroke="none" />
            <line x1="123" y1="68" x2="123" y2="50" />
            <ellipse cx="138" cy="74" rx="5" ry="3.5" fill="currentColor" stroke="none" />
            <line x1="143" y1="74" x2="143" y2="56" />
        </g>
    </svg>
);

const PlayerIllustration = () => (
    <svg className="app-mode-chooser-illustration" data-testid="player-mode-illustration" viewBox="0 0 160 104" fill="none" aria-hidden="true">
        <g fill="currentColor" opacity="0.75">
            <rect x="14" y="8" width="104" height="7" rx="3.5" />
            <rect x="14" y="20" width="62" height="4" rx="2" opacity="0.65" />
            <rect x="14" y="32" width="82" height="7" rx="3.5" />
            <rect x="14" y="44" width="48" height="4" rx="2" opacity="0.65" />
        </g>
        <rect x="10" y="60" width="140" height="36" rx="10" stroke="currentColor" strokeWidth="2" fill="currentColor" fillOpacity="0.06" />
        <rect x="20" y="68" width="20" height="20" rx="5" stroke="currentColor" strokeWidth="1.5" fill="currentColor" fillOpacity="0.12" />
        <g fill="currentColor" opacity="0.85">
            <rect x="48" y="71" width="44" height="5" rx="2.5" />
            <rect x="48" y="81" width="28" height="4" rx="2" opacity="0.65" />
        </g>
        <line x1="48" y1="90" x2="118" y2="90" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.45" />
        <line x1="48" y1="90" x2="82" y2="90" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <circle cx="130" cy="78" r="10" stroke="currentColor" strokeWidth="2" />
        <path d="M127 73.5L135 78L127 82.5V73.5Z" fill="currentColor" />
    </svg>
);

export const AppModeChooser = () => {
    const appMode = useAppMode();
    const [, setModeSetting] = useSetting('app-mode');

    return (
        <ToggleButtonGroup
            exclusive
            value={appMode}
            onChange={(_e, value) => {
                if (value !== null) setModeSetting(value);
            }}
            className="app-mode-chooser"
            aria-label={t`App mode`}
        >
            <ToggleButton value="worship" aria-label={t`Worship Leader`}>
                <span className="app-mode-chooser-option">
                    <span className="app-mode-chooser-title">{t`Worship Leader`}</span>
                    <span className="app-mode-chooser-detail">{t`Show everything: advanced search, chords and sheet music`}</span>
                    <span className="app-mode-chooser-example">
                        <WorshipLeaderIllustration />
                    </span>
                </span>
            </ToggleButton>
            <ToggleButton value="player" aria-label={t`Player`}>
                <span className="app-mode-chooser-option">
                    <span className="app-mode-chooser-title">{t`Player`}</span>
                    <span className="app-mode-chooser-detail">{t`Just listen to worship and see the lyrics`}</span>
                    <span className="app-mode-chooser-example">
                        <PlayerIllustration />
                    </span>
                </span>
            </ToggleButton>
        </ToggleButtonGroup>
    );
};
