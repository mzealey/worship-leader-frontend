import { useTheme } from '@mui/material/styles';
import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18nMock } from '../helpers/mocks/i18n';
import { renderWithProviders } from '../helpers/render';

let Theme: typeof import('../../src/component/theme').Theme;
let ThemeApp: typeof import('../../src/component/theme').ThemeApp;
let currentLang = 'en';
let currentTheme = '';

function createI18nMockForLang(getLang: () => string) {
    const base = createI18nMock();
    const getState = () => ({ appLang: getLang(), setLanguage: vi.fn() });
    return {
        ...base,
        useAppLang: Object.assign(
            (selector?: (state: { appLang: string; setLanguage: () => void }) => unknown) => {
                const state = getState();
                return selector ? selector(state) : state;
            },
            { getState },
        ),
    };
}

function DirectionProbe() {
    return <span data-testid="direction">{useTheme().direction}</span>;
}

describe('theme', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        currentLang = 'en';
        currentTheme = '';
        document.documentElement.removeAttribute('data-splash-theme');

        vi.doMock('../../src/i18n', () => createI18nMockForLang(() => currentLang));
        vi.doMock('../../src/settings-store', () => ({
            useSetting: () => [currentTheme, vi.fn()],
        }));

        vi.doMock('../../src/globals', () => ({
            match_media_watcher: vi.fn(() => ({
                unsubscribe: vi.fn(),
                matches: false,
            })),
        }));

        const mod = await import('../../src/component/theme');
        Theme = mod.Theme;
        ThemeApp = mod.ThemeApp;
    });

    describe('Theme', () => {
        it('renders children without section prop', () => {
            renderWithProviders(
                <Theme>
                    <span data-testid="child">Hello</span>
                </Theme>,
            );

            expect(screen.getByTestId('child')).toBeInTheDocument();
        });

        it('renders children within ThemeProvider when section prop given', () => {
            renderWithProviders(
                <Theme section="Base">
                    <span data-testid="themed-child">World</span>
                </Theme>,
            );

            expect(screen.getByTestId('themed-child')).toBeInTheDocument();
        });
    });

    describe('ThemeApp', () => {
        it('renders children with theme provider and ltr direction', () => {
            renderWithProviders(
                <ThemeApp>
                    <span data-testid="app-child">App Content</span>
                    <DirectionProbe />
                </ThemeApp>,
            );

            expect(screen.getByTestId('app-child')).toBeInTheDocument();
            expect(screen.getByTestId('direction')).toHaveTextContent('ltr');
        });

        it('uses the rtl direction for rtl UI languages', () => {
            currentLang = 'ar';
            renderWithProviders(
                <ThemeApp>
                    <DirectionProbe />
                </ThemeApp>,
            );

            expect(screen.getByTestId('direction')).toHaveTextContent('rtl');
        });

        it('syncs the startup splash theme attribute with the selected app theme', () => {
            currentTheme = 'legacy';
            renderWithProviders(
                <ThemeApp>
                    <span />
                </ThemeApp>,
            );

            expect(document.documentElement.getAttribute('data-splash-theme')).toBe('legacy');
        });
    });
});
