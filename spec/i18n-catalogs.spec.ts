// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

describe('i18n catalogs', () => {
    beforeEach(() => {
        vi.resetModules();
    });

    it('bundles English eagerly and loads other locales on demand', async () => {
        const catalogs = await import('../src/i18n/catalogs');

        expect(catalogs.catalog_for('en')).toBeDefined();
        expect(catalogs.catalog_for('ar')).toBeUndefined();

        const ar = await catalogs.load_catalog('ar');
        expect(ar).toBeDefined();
        expect(Object.keys(ar ?? {}).length).toBeGreaterThan(0);
        expect(catalogs.catalog_for('ar')).toBe(ar);
        expect(await catalogs.load_catalog('zz')).toBeUndefined();
    });
});
