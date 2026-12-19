import { defineConfig } from '@lingui/cli';
import { formatter } from '@lingui/format-po';
import { DEFAULT_LOCALE, LOCALES } from './src/i18n/locales';

/**
 * Lingui catalogs live in `src/locales/<locale>/messages.po` and are committed.
 * Strings are written inline in components with the `t` macro.
 */
export default defineConfig({
    sourceLocale: DEFAULT_LOCALE,
    locales: [...LOCALES],
    catalogs: [
        {
            path: '<rootDir>/src/locales/{locale}/messages',
            include: ['src/**/*.{ts,tsx}'],
            exclude: ['**/*.test.ts', '**/*.test.tsx', '**/*.spec.ts', 'src/locales/**'],
        },
    ],
    format: formatter({ lineNumbers: false }),
    orderBy: 'messageId',
    /**
     * Macros emit `i18n._()` and import the runtime from this module, so the
     * shared app runtime is used instead of Lingui's global singleton.
     */
    runtimeConfigModule: {
        i18n: ['~/i18n/runtime', 'i18n'],
    },
});
