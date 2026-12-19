import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('analytics', () => {
    beforeEach(() => {
        vi.resetModules();
        vi.clearAllMocks();
        vi.useFakeTimers();
        delete (window as any).ga;
    });

    afterEach(() => {
        vi.useRealTimers();
        delete (window as any).ga;
    });

    it('maps React routes to the legacy page paths', async () => {
        vi.doMock('../../src/globals', () => ({ BUILD_TYPE: 'www', DEBUG: false }));
        const { get_analytics_path } = await import('../../src/component/analytics');

        expect(get_analytics_path('/')).toBe('/page-list');
        expect(get_analytics_path('/page-list')).toBe('/page-list');
        expect(get_analytics_path('/song/123')).toBe('/songinfo/123');
        expect(get_analytics_path('/song/123/45')).toBe('/songinfo/123');
        expect(get_analytics_path('/settings')).toBe('/page-settings');
        expect(get_analytics_path('/set-list')).toBe('/page-set-list');
        expect(get_analytics_path('/set-view/7')).toBe('/page-set-view');
        expect(get_analytics_path('/print-songbook/7')).toBe('/page-print-songbook');
        expect(get_analytics_path('/add-song')).toBe('/page-edit-textarea');
        expect(get_analytics_path('/edit-song/123')).toBe('/page-edit-textarea');
    });

    it('sends the mapped page path to Google Analytics', async () => {
        vi.doMock('../../src/globals', () => ({ BUILD_TYPE: 'www', DEBUG: false }));
        const { GATracker } = await import('../../src/component/analytics');

        const script = document.createElement('script');
        document.head.appendChild(script);

        render(
            <MemoryRouter initialEntries={['/song/123']}>
                <GATracker>
                    <div>content</div>
                </GATracker>
            </MemoryRouter>,
        );

        await vi.advanceTimersByTimeAsync(2000);

        const queue = ((window as any).ga.q as IArguments[]).map((args) => Array.from(args));
        expect(queue).toContainEqual(['set', 'page', '/songinfo/123']);
        expect(queue).toContainEqual(['send', 'pageview']);
    });
});
