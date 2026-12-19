import { afterEach, describe, expect, it, vi } from 'vitest';

describe('abc2svg worker entry point', () => {
    afterEach(() => {
        vi.resetModules();
        vi.clearAllMocks();
        delete (self as unknown as { abc2svg?: unknown }).abc2svg;
    });

    it('exposes an AbcRenderer through Comlink and attaches abc2svg to the worker scope', async () => {
        const expose = vi.fn();
        const abc2svg = { marker: 'abc2svg' };
        const renderer = { ping: () => 1, abc_render: vi.fn() };

        vi.doMock('comlink', () => ({ expose }));
        vi.doMock('abc2svg', () => ({ abc2svg }));
        vi.doMock('../src/abc2svg-renderer', () => ({
            AbcRenderer: class {
                constructor() {
                    return renderer;
                }
            },
        }));

        await import('../src/abc2svg.worker');

        expect((self as unknown as { abc2svg: unknown }).abc2svg).toBe(abc2svg);
        expect(expose).toHaveBeenCalledTimes(1);
        expect(expose).toHaveBeenCalledWith(renderer);
    });
});
