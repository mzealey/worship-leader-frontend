import { waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useWakeLock } from '../src/wake-lock';
import { renderWithProviders } from './helpers/render';

const originalWakeLock = Object.getOwnPropertyDescriptor(navigator, 'wakeLock');

function TestComponent({ active }: { active: boolean }) {
    useWakeLock(active);
    return null;
}

describe('useWakeLock', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    afterEach(() => {
        if (originalWakeLock) Object.defineProperty(navigator, 'wakeLock', originalWakeLock);
        else delete (navigator as any).wakeLock;
    });

    it('acquires while active and releases when inactive or unmounted', async () => {
        const release = vi.fn().mockResolvedValue(undefined);
        const request = vi.fn().mockResolvedValue({
            release,
            addEventListener: vi.fn(),
        });
        Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } });

        const { rerender, unmount } = renderWithProviders(<TestComponent active={false} />);
        expect(request).not.toHaveBeenCalled();

        rerender(<TestComponent active={true} />);
        await waitFor(() => expect(request).toHaveBeenCalledTimes(1));

        rerender(<TestComponent active={false} />);
        expect(release).toHaveBeenCalledTimes(1);

        rerender(<TestComponent active={true} />);
        await waitFor(() => expect(request).toHaveBeenCalledTimes(2));

        unmount();
        expect(release).toHaveBeenCalledTimes(2);
    });
});
