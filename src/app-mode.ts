import { getSetting, useSetting, type AppMode } from './settings-store';

export function normalize_app_mode(value: unknown): AppMode {
    return value === 'player' ? 'player' : 'worship';
}

export function useAppMode(): AppMode {
    const [mode] = useSetting('app-mode');
    return normalize_app_mode(mode);
}

export function useIsPlayerMode(): boolean {
    return useAppMode() === 'player';
}

export function getAppMode(): AppMode {
    return normalize_app_mode(typeof getSetting === 'function' ? getSetting('app-mode') : undefined);
}
