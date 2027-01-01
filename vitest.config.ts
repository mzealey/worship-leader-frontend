import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.ts';

export default defineConfig(
    mergeConfig(viteConfig({ command: 'serve', mode: 'test' }), {
        test: {
            globals: true,
            environment: 'jsdom',
            environmentOptions: {
                jsdom: {
                    html: '<!doctype html><html><body></body></html>',
                },
            },
            setupFiles: ['spec/setup.ts'],
            coverage: {
                include: ['src/**'],
                exclude: ['src/**/*.d.ts', 'src/**/*.scss', 'src/locales/**'],
                provider: 'v8',
                reporter: ['text', 'lcov'],
                thresholds: {
                    lines: 85,
                    statements: 85,
                    branches: 85,
                    functions: 85,
                },
            },
            pool: 'threads',
        },
    }),
);
