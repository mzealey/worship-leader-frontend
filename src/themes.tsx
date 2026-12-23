import { createTheme, type PaletteOptions, type Shadows } from '@mui/material/styles';
import '@mui/material/themeCssVarsAugmentation';

const disable_shadows = Array(25).fill('none') as Shadows;

const light_palette: PaletteOptions = {
    mode: 'light',
    background: {
        default: '#f8f8f8',
        topbar: '#eee',
        grey: '#ddd',
        stripe: 'rgba(196, 196, 196, 0.15)',
        stripe_active: 'rgba(196, 196, 196, 0.35)',
    },
    primary: {
        main: '#6D4FC4',
        contrastText: '#fff',
    },
    secondary: {
        main: '#6D4FC4',
        contrastText: '#fff',
    },
    text: {
        primary: '#555555',
        highlight: '#333',
        secondary: '#666666',
        link: '#000',
    },
    border: {
        main: '#ccc',
    },
    audio: {
        track: '#D5D5D5',
        trackBg: 'rgba(223, 223, 223, 0.3)',
        trackBuffered: 'rgba(223, 223, 223, 0.3)',
        trackBuffering: 'rgba(200, 200, 200, 1)',
    },
    searchChip: {
        album: {
            background: '#fadbd8',
            border: '#C7A8A5',
            hover: '#E1C2BF',
        },
        source: {
            background: '#d1f2eb',
            border: '#9EBFB8',
            hover: '#B8D9D2',
        },
    },
};

const dark_palette: PaletteOptions = {
    mode: 'dark',
    background: {
        default: '#323232',
        topbar: '#222',
        grey: '#444',
        stripe: '#444',
        stripe_active: '#555',
    },
    primary: {
        main: '#BBBBBB',
        contrastText: '#3D3D3D',
    },
    secondary: {
        main: '#BBBBBB',
        contrastText: '#3D3D3D',
    },
    text: {
        primary: '#bbb',
        highlight: '#ddd',
        secondary: '#aaa',
        link: '#fff',
    },
    border: {
        main: '#555',
    },
    audio: {
        track: '#666',
        trackBg: 'rgba(100, 100, 100, 0.3)',
        trackBuffered: 'rgba(100, 100, 100, 0.3)',
        trackBuffering: 'rgba(130, 130, 130, 1)',
    },
    searchChip: {
        album: {
            background: '#3B2522',
            border: '#4A302C',
            hover: '#523632',
        },
        source: {
            background: '#253B34',
            border: '#2C4A41',
            hover: '#325247',
        },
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
            light: { palette: light_palette },
            dark: { palette: dark_palette },
        },
        typography: {
            fontFamily: '"Poppins", "Roboto", "Helvetica", "Arial", sans-serif',
            fontSize: 12,
            button: {
                textTransform: 'none',
            },
        },
        shadows: disable_shadows,
        mixins: {
            toolbar: {
                height: 44,
                overflowY: 'hidden',
            },
        },
    });
}

export const theme = create_app_theme();
