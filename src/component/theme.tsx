import { CssBaseline, ThemeProvider, useColorScheme } from '@mui/material';
import type { ReactNode } from 'react';
import { useEffect, useMemo } from 'react';
import { locale_dir, useAppLang } from '../i18n';
import { useSetting } from '../settings-store';
import { create_app_theme } from '../themes';

type ThemeSection = 'Base' | 'Top' | 'Bottom' | 'Inverted';

const SECTION_CLASSES: Record<Exclude<ThemeSection, 'Base'>, string> = {
    Top: 'theme-top',
    Bottom: 'theme-bottom',
    Inverted: 'theme-inverted',
};

interface ThemeProps {
    children?: ReactNode;
    section?: ThemeSection;
}

// Theme sections only override CSS variables / component rules via a scoped
// class; they do not create nested ThemeProviders.
export const Theme = ({ children, section }: ThemeProps) => {
    if (!section || section === 'Base') return <>{children}</>;
    return <div className={SECTION_CLASSES[section]}>{children}</div>;
};

function ThemeSettingSync() {
    const [setting_theme] = useSetting('theme');
    const { mode, lightColorScheme, darkColorScheme, setMode, setColorScheme } = useColorScheme();

    // The stored setting is either '' (follow the device) or a specific
    // colour scheme. Light schemes are 'light' (+ 'paper', 'legacy') and dark
    // schemes are 'dark' (+ 'dusk').
    const desired_mode = setting_theme === '' ? 'system' : setting_theme === 'dark' || setting_theme === 'dusk' ? 'dark' : 'light';

    useEffect(() => {
        const splash_theme =
            setting_theme === 'light' || setting_theme === 'paper' || setting_theme === 'legacy' || setting_theme === 'dark' || setting_theme === 'dusk'
                ? setting_theme
                : 'auto';
        document.documentElement.setAttribute('data-splash-theme', splash_theme);
    }, [setting_theme]);

    useEffect(() => {
        if (mode !== desired_mode) setMode(desired_mode);

        if (setting_theme === 'light' || setting_theme === 'paper' || setting_theme === 'legacy') {
            if (lightColorScheme !== setting_theme) setColorScheme({ light: setting_theme });
        } else if (setting_theme === 'dark' || setting_theme === 'dusk') {
            if (darkColorScheme !== setting_theme) setColorScheme({ dark: setting_theme });
        } else if (lightColorScheme !== 'light' || darkColorScheme !== 'dark') {
            setColorScheme({ light: 'light', dark: 'dark' });
        }
    }, [mode, lightColorScheme, darkColorScheme, desired_mode, setting_theme, setMode, setColorScheme]);

    return null;
}

interface ThemeAppProps {
    children?: ReactNode;
}

export const ThemeApp = ({ children }: ThemeAppProps) => {
    const appLang = useAppLang((state) => state.appLang);
    const direction = locale_dir(appLang);
    const theme = useMemo(() => create_app_theme(direction), [direction]);

    return (
        <ThemeProvider theme={theme} defaultMode="system" storageManager={null}>
            <CssBaseline />
            <ThemeSettingSync />
            {children}
        </ThemeProvider>
    );
};
