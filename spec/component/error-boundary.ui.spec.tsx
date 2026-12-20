import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useEffect } from 'react';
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
        vi.doMock('../../src/component/icons', () => ({ Logo: () => <svg data-testid="logo" />, Copy: () => <svg data-testid="copy-icon" /> }));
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

    it('clears an error when resetKey changes without remounting healthy children', () => {
        let mounts = 0;
        function Healthy() {
            useEffect(() => {
                mounts++;
            }, []);
            return <div>Healthy</div>;
        }

        const { rerender } = render(
            <ErrorBoundary resetKey="/a">
                <Bomb />
            </ErrorBoundary>,
        );
        expect(screen.getByText('Something Went Wrong')).toBeInTheDocument();

        shouldThrow = false;
        rerender(
            <ErrorBoundary resetKey="/b">
                <Healthy />
            </ErrorBoundary>,
        );
        expect(screen.getByText('Healthy')).toBeInTheDocument();
        expect(mounts).toBe(1);

        rerender(
            <ErrorBoundary resetKey="/c">
                <Healthy />
            </ErrorBoundary>,
        );
        expect(mounts).toBe(1);
    });

    it('copies the debug backtrace to the clipboard', async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        const original_clipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
        Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });

        try {
            const { container } = render(
                <ErrorBoundary>
                    <Bomb />
                </ErrorBoundary>,
            );
            const debug_text = container.querySelector('.error-stack')?.textContent ?? '';
            expect(debug_text).toContain('boom');

            fireEvent.click(screen.getByText('Copy Error Details'));

            await waitFor(() => expect(writeText).toHaveBeenCalledWith(debug_text));
            expect(await screen.findByText('Copied')).toBeInTheDocument();
        } finally {
            if (original_clipboard) Object.defineProperty(navigator, 'clipboard', original_clipboard);
            else delete (navigator as { clipboard?: Clipboard }).clipboard;
        }
    });

    it('falls back to execCommand when the clipboard API fails', async () => {
        const writeText = vi.fn().mockRejectedValue(new Error('denied'));
        const execCommand = vi.fn().mockReturnValue(true);
        const original_clipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
        const original_exec_command = Object.getOwnPropertyDescriptor(document, 'execCommand');
        Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
        Object.defineProperty(document, 'execCommand', { configurable: true, value: execCommand });

        try {
            render(
                <ErrorBoundary>
                    <Bomb />
                </ErrorBoundary>,
            );

            fireEvent.click(screen.getByText('Copy Error Details'));

            await waitFor(() => expect(execCommand).toHaveBeenCalledWith('copy'));
            expect(writeText).toHaveBeenCalled();
            expect(document.querySelectorAll('textarea')).toHaveLength(0);
            expect(await screen.findByText('Copied')).toBeInTheDocument();
        } finally {
            if (original_clipboard) Object.defineProperty(navigator, 'clipboard', original_clipboard);
            else delete (navigator as { clipboard?: Clipboard }).clipboard;
            if (original_exec_command) Object.defineProperty(document, 'execCommand', original_exec_command);
            else delete (document as { execCommand?: typeof document.execCommand }).execCommand;
        }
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
