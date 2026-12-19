// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

describe('offline support detection', () => {
    beforeEach(() => {
        vi.resetModules();
    });

    it('detects browser sqlite support and can disable it after a load failure', async () => {
        vi.doMock('../../src/globals', () => ({ get_client_type: () => 'www' }));
        const mod = await import('../../src/db/offline-support');

        expect(mod.supports_browser_sqlite).toBe(true);
        mod.disable_browser_sqlite();
        expect(mod.supports_browser_sqlite).toBe(false);
    });
});
