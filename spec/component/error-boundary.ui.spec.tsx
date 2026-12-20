import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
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
    let RouteErrorBoundary: typeof import('../../src/component/error-boundary').RouteErrorBoundary;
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
        ({ ErrorBoundary, RouteErrorBoundary } = await import('../../src/component/error-boundary'));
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
            // Preact only populates componentStack when preact/debug is loaded.
            componentStack: undefined,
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

    it('renders a route error boundary for router render errors and reports them', async () => {
        const router = createMemoryRouter(
            [
                {
                    path: '/',
                    element: <Bomb />,
                    errorElement: <RouteErrorBoundary />,
                },
            ],
            { initialEntries: ['/'] },
        );
        const reload = vi.fn();
        const originalLocation = window.location;
        Object.defineProperty(window, 'location', { configurable: true, value: { ...originalLocation, reload } });

        render(<RouterProvider router={router} />);

        expect(await screen.findByText('Something Went Wrong')).toBeInTheDocument();
        expect(screen.getByText(/boom/)).toBeInTheDocument();
        await waitFor(() => expect(sendErrorReport).toHaveBeenCalledWith('react-router-error-boundary', expect.objectContaining({ message: 'boom' })));

        fireEvent.click(screen.getByText('Retry'));
        expect(reload).toHaveBeenCalled();

        Object.defineProperty(window, 'location', { configurable: true, value: originalLocation });
    });

    it('applies an optional class name to the fallback', () => {
        render(
            <ErrorBoundary className="custom-boundary">
                <Bomb />
            </ErrorBoundary>,
        );
        expect(screen.getByText('Something Went Wrong').parentElement).toHaveClass('error-boundary', 'custom-boundary');
    });
});
