import { createTheme, type PaletteOptions, type Shadows } from '@mui/material/styles';
import '@mui/material/themeCssVarsAugmentation';

function make_shadows(): Shadows {
    const shadows: string[] = ['none'];
    for (let i = 1; i < 25; i++) {
        const y = Math.max(1, Math.round(i * 0.7 + 1));
        const blur = Math.round(i * 1.6 + 4);
        const spread = Math.round(-i * 0.15);
        const alpha = Math.min(0.2, 0.045 + i * 0.005).toFixed(3);
        shadows.push(`0 ${y}px ${blur}px ${spread}px rgba(15, 23, 42, ${alpha})`);
    }
    return shadows as Shadows;
}

const shadows = make_shadows();

/**
 * Each colour scheme is a complete named palette. MUI maps `light`/`paper`
 * to light mode and `dark`/`dusk` to dark mode; the user picks a scheme in
 * Settings (or lets the device decide between the primary light and dark
 * schemes).
 */
type SchemeTokens = {
    mode: 'light' | 'dark';
    background: {
        default: string;
        paper: string;
        topbar: string;
        grey: string;
        stripe: string;
        stripe_active: string;
        gradient: string;
    };
    primary: { main: string; light: string; dark: string; contrastText: string };
    secondary: { main: string; light: string; dark: string; contrastText: string };
    success: { main: string; contrastText: string };
    warning: { main: string; contrastText: string };
    error: { main: string; contrastText: string };
    info: { main: string; contrastText: string };
    text: { primary: string; highlight: string; secondary: string; link: string };
    border: { main: string };
    divider: string;
    audio: { track: string; trackBg: string; trackBuffered: string; trackBuffering: string };
    searchChip: {
        album: { background: string; border: string; hover: string };
        source: { background: string; border: string; hover: string };
    };
};

function palette(tokens: SchemeTokens): PaletteOptions {
    return {
        mode: tokens.mode,
        background: tokens.background,
        primary: tokens.primary,
        secondary: tokens.secondary,
        success: tokens.success,
        warning: tokens.warning,
        error: tokens.error,
        info: tokens.info,
        text: tokens.text,
        divider: tokens.divider,
        border: tokens.border,
        audio: tokens.audio,
        searchChip: tokens.searchChip,
    };
}

// MUI only normalises the built-in light/dark schemes itself. Custom schemes
// (paper/dusk) need a complete Palette object, so generate one through the
// public createTheme API.
function full_palette(tokens: SchemeTokens) {
    return createTheme({ palette: palette(tokens) }).palette;
}

// Daylight: a crisp, cool-neutral canvas with a confident cobalt accent.
const daylight: SchemeTokens = {
    mode: 'light',
    background: {
        default: '#F2F4FA',
        paper: '#FFFFFF',
        topbar: 'rgba(255, 255, 255, 0.78)',
        grey: '#E8ECF6',
        stripe: 'rgba(59, 87, 225, 0.025)',
        stripe_active: 'rgba(59, 87, 225, 0.07)',
        gradient: 'linear-gradient(135deg, #3B57E1 0%, #6A80FF 100%)',
    },
    primary: { main: '#3B57E1', light: '#EDF1FF', dark: '#2942BC', contrastText: '#FFFFFF' },
    secondary: { main: '#C97C12', light: '#FDF3E2', dark: '#9B5D08', contrastText: '#FFFFFF' },
    success: { main: '#1B9A78', contrastText: '#FFFFFF' },
    warning: { main: '#C97C12', contrastText: '#FFFFFF' },
    error: { main: '#D84949', contrastText: '#FFFFFF' },
    info: { main: '#2E7FD6', contrastText: '#FFFFFF' },
    text: { primary: '#151A28', highlight: '#0B0E18', secondary: '#5E687D', link: '#2D47C4' },
    border: { main: '#E2E7F2' },
    divider: '#E6EAF4',
    audio: { track: '#3B57E1', trackBg: '#E3E8F5', trackBuffered: '#C4D0FA', trackBuffering: '#9EAFF5' },
    searchChip: {
        album: { background: '#FBE8E5', border: '#F2C6C0', hover: '#F8D7D2' },
        source: { background: '#DFF3EE', border: '#B5E0D6', hover: '#CBE9E2' },
    },
};

// Hymnal: warm paper stock, deep pine ink and a brass accent - a modern
// songbook feel for daylight use.
const hymnal: SchemeTokens = {
    mode: 'light',
    background: {
        default: '#F3EEE3',
        paper: '#FFFCF5',
        topbar: 'rgba(255, 252, 245, 0.82)',
        grey: '#EBE3D2',
        stripe: 'rgba(31, 93, 80, 0.03)',
        stripe_active: 'rgba(31, 93, 80, 0.08)',
        gradient: 'linear-gradient(135deg, #1F5D50 0%, #3A8A78 100%)',
    },
    primary: { main: '#1F5D50', light: '#E4F1ED', dark: '#134037', contrastText: '#FFFFFF' },
    secondary: { main: '#A96528', light: '#F9EEDF', dark: '#7C4715', contrastText: '#FFFFFF' },
    success: { main: '#2D7A5F', contrastText: '#FFFFFF' },
    warning: { main: '#A96528', contrastText: '#FFFFFF' },
    error: { main: '#B84236', contrastText: '#FFFFFF' },
    info: { main: '#3A7490', contrastText: '#FFFFFF' },
    text: { primary: '#2D2519', highlight: '#1B150D', secondary: '#6E6250', link: '#1F5D50' },
    border: { main: '#E2D9C7' },
    divider: '#E8E0D1',
    audio: { track: '#1F5D50', trackBg: '#E6DFD0', trackBuffered: '#C9DCD5', trackBuffering: '#A9C8BE' },
    searchChip: {
        album: { background: '#F8E5DC', border: '#E8C4B4', hover: '#F3D6CA' },
        source: { background: '#E2F0EB', border: '#BCDDD3', hover: '#CDE7DF' },
    },
};

// Legacy: the flat jQuery Mobile-era look - charcoal bars, white panels,
// thin grey borders and the classic #3388cc blue accent.
const legacy: SchemeTokens = {
    mode: 'light',
    background: {
        default: '#F9F9F9',
        paper: '#FFFFFF',
        topbar: '#1D1D1D',
        grey: '#F6F6F6',
        stripe: 'rgba(0, 0, 0, 0.02)',
        stripe_active: 'rgba(51, 136, 204, 0.12)',
        gradient: 'linear-gradient(180deg, #333333 0%, #1D1D1D 100%)',
    },
    primary: { main: '#3388CC', light: '#E6F2FA', dark: '#226BA6', contrastText: '#FFFFFF' },
    secondary: { main: '#333333', light: '#EDEDED', dark: '#1F1F1F', contrastText: '#FFFFFF' },
    success: { main: '#2E8B57', contrastText: '#FFFFFF' },
    warning: { main: '#A96528', contrastText: '#FFFFFF' },
    error: { main: '#AA0000', contrastText: '#FFFFFF' },
    info: { main: '#3388CC', contrastText: '#FFFFFF' },
    text: { primary: '#333333', highlight: '#000000', secondary: '#777777', link: '#3388CC' },
    border: { main: '#CCCCCC' },
    divider: '#DDDDDD',
    audio: { track: '#FFFFFF', trackBg: '#777777', trackBuffered: '#AAAAAA', trackBuffering: '#DDDDDD' },
    searchChip: {
        album: { background: '#FADBD8', border: '#C7A8A5', hover: '#E1C2BF' },
        source: { background: '#D1F2EB', border: '#9EBFB8', hover: '#B8D9D2' },
    },
};

// Midnight: deep blue-black surfaces, soft periwinkle light and amber.
const midnight: SchemeTokens = {
    mode: 'dark',
    background: {
        default: '#0B0F17',
        paper: '#141B27',
        topbar: 'rgba(13, 18, 27, 0.8)',
        grey: '#232D3F',
        stripe: 'rgba(141, 162, 255, 0.025)',
        stripe_active: 'rgba(141, 162, 255, 0.08)',
        gradient: 'linear-gradient(135deg, #8DA2FF 0%, #5C73F2 100%)',
    },
    primary: { main: '#8DA2FF', light: 'rgba(141, 162, 255, 0.16)', dark: '#B8C5FF', contrastText: '#0A0E17' },
    secondary: { main: '#F0B45A', light: 'rgba(240, 180, 90, 0.16)', dark: '#FFD08A', contrastText: '#211607' },
    success: { main: '#4CC8A0', contrastText: '#06140F' },
    warning: { main: '#F0B45A', contrastText: '#211607' },
    error: { main: '#F07272', contrastText: '#1E0808' },
    info: { main: '#74B4F5', contrastText: '#081522' },
    text: { primary: '#E9EDF6', highlight: '#FFFFFF', secondary: '#97A3B8', link: '#A8B9FF' },
    border: { main: '#273144' },
    divider: '#222B3C',
    audio: { track: '#8DA2FF', trackBg: '#20293A', trackBuffered: '#34415C', trackBuffering: '#46567A' },
    searchChip: {
        album: { background: '#352436', border: '#4A324B', hover: '#422C43' },
        source: { background: '#1C3335', border: '#2A4A4D', hover: '#244043' },
    },
};

// Vesper: candlelit dark scheme - aubergine ink, warm gold and dusty rose.
const vesper: SchemeTokens = {
    mode: 'dark',
    background: {
        default: '#120E18',
        paper: '#1C1624',
        topbar: 'rgba(20, 15, 27, 0.82)',
        grey: '#2D2338',
        stripe: 'rgba(242, 179, 107, 0.03)',
        stripe_active: 'rgba(242, 179, 107, 0.09)',
        gradient: 'linear-gradient(135deg, #F2B36B 0%, #D58DA0 100%)',
    },
    primary: { main: '#F2B36B', light: 'rgba(242, 179, 107, 0.16)', dark: '#FFD0A0', contrastText: '#1D1308' },
    secondary: { main: '#DB92A5', light: 'rgba(219, 146, 165, 0.16)', dark: '#F0B4C4', contrastText: '#1F0D14' },
    success: { main: '#67C89E', contrastText: '#06140F' },
    warning: { main: '#F2B36B', contrastText: '#1D1308' },
    error: { main: '#EF7C7C', contrastText: '#1F0808' },
    info: { main: '#8FB4E8', contrastText: '#081522' },
    text: { primary: '#F1EAF3', highlight: '#FFFFFF', secondary: '#B1A2B6', link: '#F2C48B' },
    border: { main: '#342A3E' },
    divider: '#2D2537',
    audio: { track: '#F2B36B', trackBg: '#2A2135', trackBuffered: '#45354E', trackBuffering: '#5C4765' },
    searchChip: {
        album: { background: '#3B2634', border: '#54374A', hover: '#482E3E' },
        source: { background: '#203030', border: '#314A48', hover: '#2B4040' },
    },
};

export function create_app_theme(direction: 'ltr' | 'rtl' = 'ltr') {
    return createTheme({
        direction,
        cssVariables: {
            colorSchemeSelector: '[data-theme="%s"]',
            cssVarPrefix: 'mui',
        },
        colorSchemes: {
            light: { palette: palette(daylight) },
            paper: { palette: full_palette(hymnal) },
            legacy: { palette: full_palette(legacy) },
            dark: { palette: palette(midnight) },
            dusk: { palette: full_palette(vesper) },
        },
        typography: {
            fontFamily: '"Instrument Sans", "Poppins", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
            fontSize: 14,
            fontWeightLight: 400,
            fontWeightRegular: 450,
            fontWeightMedium: 550,
            fontWeightBold: 700,
            h1: {
                fontFamily: '"Instrument Sans", "Poppins", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
                fontSize: '2.375rem',
                fontWeight: 700,
                lineHeight: 1.12,
                letterSpacing: '-0.035em',
            },
            h2: {
                fontFamily: '"Instrument Sans", "Poppins", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
                fontSize: '1.75rem',
                fontWeight: 700,
                lineHeight: 1.2,
                letterSpacing: '-0.028em',
            },
            h3: { fontSize: '1.375rem', fontWeight: 600, lineHeight: 1.3, letterSpacing: '-0.01em' },
            h4: { fontSize: '1.125rem', fontWeight: 600, lineHeight: 1.35 },
            h5: { fontSize: '1rem', fontWeight: 600, lineHeight: 1.4 },
            h6: { fontSize: '0.9375rem', fontWeight: 600, lineHeight: 1.4 },
            subtitle1: { fontSize: '0.9375rem', fontWeight: 550, lineHeight: 1.45 },
            subtitle2: { fontSize: '0.8125rem', fontWeight: 600, lineHeight: 1.4, letterSpacing: '0.01em' },
            body1: { fontSize: '0.9375rem', lineHeight: 1.55 },
            body2: { fontSize: '0.8125rem', lineHeight: 1.5 },
            button: { fontSize: '0.875rem', fontWeight: 600, textTransform: 'none', letterSpacing: '0.005em' },
            caption: { fontSize: '0.75rem', lineHeight: 1.45, letterSpacing: '0.01em' },
            overline: { fontSize: '0.6875rem', fontWeight: 650, lineHeight: 1.4, letterSpacing: '0.08em', textTransform: 'uppercase' },
        },
        shape: {
            borderRadius: 12,
        },
        shadows,
        mixins: {
            toolbar: {
                height: 56,
                overflowY: 'hidden',
            },
        },
        components: {
            MuiButton: {
                defaultProps: { disableElevation: true },
                styleOverrides: {
                    root: {
                        borderRadius: 999,
                        paddingInline: 18,
                        minHeight: 40,
                    },
                    sizeSmall: {
                        minHeight: 32,
                        paddingInline: 12,
                    },
                },
            },
            MuiIconButton: {
                styleOverrides: {
                    root: {
                        borderRadius: 12,
                    },
                },
            },
            MuiToggleButton: {
                styleOverrides: {
                    root: {
                        borderRadius: 12,
                    },
                },
            },
            MuiPaper: {
                styleOverrides: {
                    root: {
                        backgroundImage: 'none',
                    },
                },
            },
            MuiDialog: {
                styleOverrides: {
                    paper: {
                        borderRadius: 24,
                    },
                },
            },
            MuiMenu: {
                styleOverrides: {
                    paper: {
                        borderRadius: 16,
                    },
                },
            },
            MuiPopover: {
                styleOverrides: {
                    paper: {
                        borderRadius: 16,
                    },
                },
            },
            MuiTooltip: {
                styleOverrides: {
                    tooltip: {
                        borderRadius: 8,
                        fontSize: '0.75rem',
                        padding: '6px 10px',
                    },
                },
            },
        },
    });
}

export const theme = create_app_theme();
