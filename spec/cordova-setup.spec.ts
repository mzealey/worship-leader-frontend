import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let cordovaActive = false;
let clientType = 'www';
const setSearchText = vi.fn();
const updatePoweron = vi.fn();
const canPrintSet = vi.fn();

describe('cordova setup', () => {
    let cordova_setup: typeof import('../src/cordova-setup').cordova_setup;

    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        cordovaActive = false;
        clientType = 'www';
        window.history.replaceState({}, '', '/');

        vi.doMock('../src/can-print', () => ({
            useCanPrint: { getState: () => ({ set: canPrintSet }) },
        }));
        vi.doMock('../src/globals', () => ({ get_client_type: () => clientType }));
        vi.doMock('../src/search', () => ({ set_search_text: setSearchText }));
        vi.doMock('../src/settings-store', () => ({ update_poweron: updatePoweron }));
        vi.doMock('../src/util', () => ({ is_cordova: () => cordovaActive }));

        ({ cordova_setup } = await import('../src/cordova-setup'));
    });

    afterEach(() => {
        delete (window as any).universalLinks;
        delete (globalThis as any).cordova;
    });

    it('does nothing outside cordova', () => {
        cordova_setup();
        document.dispatchEvent(new Event('deviceready'));
        expect(updatePoweron).not.toHaveBeenCalled();
    });

    it('updates power-on and printer availability on deviceready', () => {
        cordovaActive = true;
        clientType = 'ios';
        const canPrintItem = vi.fn((cb: (available: boolean) => void) => cb(true));
        (globalThis as any).cordova = { plugins: { printer: { canPrintItem } } };
        cordova_setup();
        document.dispatchEvent(new Event('deviceready'));
        expect(updatePoweron).toHaveBeenCalled();
        expect(canPrintItem).toHaveBeenCalled();
        expect(canPrintSet).toHaveBeenCalledWith(true);

        canPrintItem.mockImplementationOnce((cb: (available: boolean) => void) => cb(false));
        document.dispatchEvent(new Event('deviceready'));
        expect(canPrintSet).toHaveBeenCalledWith(false);
    });

    it('handles universal link search, song ids and hashes', () => {
        cordovaActive = true;
        let handler: ((data: { params: Record<string, string>; hash?: string }) => void) | undefined;
        (window as any).universalLinks = {
            subscribe: vi.fn((_name: string, fn: typeof handler) => {
                handler = fn;
            }),
        };
        cordova_setup();
        document.dispatchEvent(new Event('deviceready'));
        expect(handler).toBeDefined();

        handler!({ params: { q: 'grace', song_id: '123' }, hash: '#set-view/4' });
        expect(setSearchText).toHaveBeenCalledWith('grace');
        expect(window.location.hash).toBe('#/song/123');

        handler!({ params: {}, hash: 'set-view/5' });
        expect(window.location.hash).toBe('#/set-view/5');

        handler!({ params: {}, hash: '#/already' });
        expect(window.location.hash).toBe('#/already');

        const hashBefore = window.location.hash;
        handler!({ params: {} });
        expect(window.location.hash).toBe(hashBefore);
    });
});
