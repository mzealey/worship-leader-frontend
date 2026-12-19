import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const sendErrorReport = vi.fn();
let shouldThrow = true;
let debugValue = true;

function Bomb() {
    if (shouldThrow) throw new Error('boom');
    return <div>Recovered</div>;
}

describe('ErrorBoundary', () => {
    let ErrorBoundary: typeof import('../../src/component/error-boundary').ErrorBoundary;
    let consoleError: ReturnType<typeof vi.spyOn>;

    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        shouldThrow = true;
        debugValue = true;
        consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.doMock('../../src/error-catcher', () => ({ send_error_report: sendErrorReport }));
        vi.doMock('../../src/globals', () => ({ DEBUG: debugValue }));
        vi.doMock('../../src/component/icons', () => ({ Logo: () => <svg data-testid="logo" /> }));
        ({ ErrorBoundary } = await import('../../src/component/error-boundary'));
    });

    afterEach(() => {
        consoleError.mockRestore();
    });

    it('renders children when there is no error', () => {
        render(
            <ErrorBoundary>
                <div>Everything fine</div>
            </ErrorBoundary>,
        );
        expect(screen.getByText('Everything fine')).toBeInTheDocument();
    });

    it('renders fallback UI, reports the error, shows debug details, and retries', () => {
        render(
            <ErrorBoundary>
                <Bomb />
            </ErrorBoundary>,
        );
        expect(screen.getByText('Something Went Wrong')).toBeInTheDocument();
        expect(screen.getByText(/Something went wrong\. Please try again/)).toBeInTheDocument();
        expect(screen.getByText(/boom/)).toBeInTheDocument();
        expect(sendErrorReport).toHaveBeenCalledWith('react-error-boundary', expect.objectContaining({ message: 'boom' }), {
            componentStack: expect.any(String),
        });

        shouldThrow = false;
        fireEvent.click(screen.getByText('Retry'));
        expect(screen.getByText('Recovered')).toBeInTheDocument();
    });

    it('hides debug details when DEBUG is false and has a reload action', async () => {
        vi.resetModules();
        debugValue = false;
        vi.doMock('../../src/globals', () => ({ DEBUG: debugValue }));
        const mod = await import('../../src/component/error-boundary');
        const reload = vi.fn();
        const originalLocation = window.location;
        Object.defineProperty(window, 'location', { configurable: true, value: { ...originalLocation, reload } });

        render(
            <mod.ErrorBoundary>
                <Bomb />
            </mod.ErrorBoundary>,
        );
        expect(screen.queryByText(/boom/)).toBeNull();
        fireEvent.click(screen.getByText('Reload App'));
        expect(reload).toHaveBeenCalled();

        Object.defineProperty(window, 'location', { configurable: true, value: originalLocation });
    });
});
