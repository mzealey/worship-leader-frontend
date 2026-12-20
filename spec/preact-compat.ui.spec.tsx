import { act, renderHook } from '@testing-library/react';
import { useOptimistic } from 'react';
import { describe, expect, it } from 'vitest';

describe('Preact React compatibility', () => {
    it('supports optimistic updates and resets when the base value changes', () => {
        const { result, rerender } = renderHook(({ base }: { base: number }) => useOptimistic(base), {
            initialProps: { base: 10 },
        });

        expect(result.current[0]).toBe(10);

        act(() => result.current[1](15));
        expect(result.current[0]).toBe(15);

        act(() => result.current[1]((pending) => pending + 1));
        expect(result.current[0]).toBe(16);

        rerender({ base: 20 });
        expect(result.current[0]).toBe(20);

        act(() => result.current[1]((pending) => pending + 2));
        expect(result.current[0]).toBe(22);
    });

    it('supports optimistic reducers', () => {
        const { result } = renderHook(() => useOptimistic(10, (state: number, action: number) => state + action));

        act(() => result.current[1](5));
        expect(result.current[0]).toBe(15);
    });
});
