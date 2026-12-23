import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

let storedMode: unknown = 'worship';
let app_mode_mod: typeof import('../src/app-mode');

describe('app-mode', () => {
    beforeEach(async () => {
        vi.resetModules();
        storedMode = 'worship';
        vi.doMock('../src/settings-store', () => ({
            useSetting: (key: string) => [key === 'app-mode' ? storedMode : undefined, vi.fn()],
            getSetting: (key: string) => (key === 'app-mode' ? storedMode : undefined),
        }));
        app_mode_mod = await import('../src/app-mode');
    });

    it('normalizes unknown values to worship and accepts player', () => {
        expect(app_mode_mod.normalize_app_mode('player')).toBe('player');
        expect(app_mode_mod.normalize_app_mode('worship')).toBe('worship');
        expect(app_mode_mod.normalize_app_mode(undefined)).toBe('worship');
        expect(app_mode_mod.normalize_app_mode('other')).toBe('worship');
        expect(app_mode_mod.normalize_app_mode(true)).toBe('worship');
    });

    it('reads app mode from settings for hooks and getters', () => {
        const Probe = () => {
            const mode = app_mode_mod.useAppMode();
            const isPlayer = app_mode_mod.useIsPlayerMode();
            return <div data-testid="probe">{`${mode}:${isPlayer ? 'yes' : 'no'}`}</div>;
        };

        storedMode = 'worship';
        const { unmount } = render(<Probe />);
        expect(screen.getByTestId('probe')).toHaveTextContent('worship:no');
        expect(app_mode_mod.getAppMode()).toBe('worship');
        unmount();

        storedMode = 'player';
        render(<Probe />);
        expect(screen.getByTestId('probe')).toHaveTextContent('player:yes');
        expect(app_mode_mod.getAppMode()).toBe('player');
    });
});
