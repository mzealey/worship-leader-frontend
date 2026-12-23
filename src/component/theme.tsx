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
    const color_scheme = useColorScheme();

    const desired = setting_theme === 'dark' || setting_theme === 'light' ? setting_theme : 'system';

    useEffect(() => {
        if (color_scheme.mode !== desired) color_scheme.setMode(desired);
    }, [color_scheme, desired]);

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
