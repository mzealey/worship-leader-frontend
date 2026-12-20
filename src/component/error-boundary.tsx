import { t } from '@lingui/core/macro';
import { Button, Typography } from '@mui/material';
import type { ErrorInfo, ReactNode } from 'react';
import { Component, useEffect, useMemo } from 'react';
import { useRouteError } from 'react-router';
import { send_error_report } from '../error-catcher';
import { DEBUG } from '../globals';

import * as Icon from './icons';

interface ErrorBoundaryProps {
    children: ReactNode;
    className?: string;
}

interface ErrorBoundaryState {
    hasError: boolean;
    error: Error | null;
}

interface ErrorFallbackProps {
    error: Error | null;
    onRetry: () => void;
    onReload: () => void;
    className?: string;
}

function ErrorFallback({ error, onRetry, onReload, className }: ErrorFallbackProps) {
    return (
        <div className={className ? `error-boundary ${className}` : 'error-boundary'}>
            <Icon.Logo color="primary" className="error-logo" />

            <Typography component="h1" variant="inherit">
                {t`Something Went Wrong`}
            </Typography>

            <Typography component="p" variant="inherit" className="error-message">
                {t`Something went wrong. Please try again, or reload the app if the problem persists.`}
            </Typography>

            {DEBUG && error ? (
                <Typography component="pre" variant="inherit" className="error-stack" sx={{ fontFamily: 'monospace' }}>
                    {error.message}
                    {error.stack ? `\n\n${error.stack}` : null}
                </Typography>
            ) : null}

            <div className="error-actions">
                <Button variant="contained" onClick={onRetry}>
                    {t`Retry`}
                </Button>
                <Button variant="outlined" onClick={onReload}>
                    {t`Reload App`}
                </Button>
            </div>
        </div>
    );
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
    constructor(props: ErrorBoundaryProps) {
        super(props);
        this.state = { hasError: false, error: null };
    }

    static getDerivedStateFromError(error: Error): ErrorBoundaryState {
        return { hasError: true, error };
    }

    componentDidCatch(error: Error, info: ErrorInfo): void {
        send_error_report('react-error-boundary', error, {
            componentStack: info.componentStack ?? undefined,
        });
    }

    handleRetry = () => {
        this.setState({ hasError: false, error: null });
    };

    handleReload = () => {
        window.location.reload();
    };

    render() {
        if (this.state.hasError) {
            return <ErrorFallback error={this.state.error} onRetry={this.handleRetry} onReload={this.handleReload} className={this.props.className} />;
        }

        return this.props.children;
    }
}

// Error boundary used as a React Router errorElement to handle render and
// lazy-route loading errors that happen outside the normal React tree.
export function RouteErrorBoundary() {
    const routeError = useRouteError();
    const error = useMemo(() => (routeError instanceof Error ? routeError : new Error(String(routeError ?? 'Unknown error'))), [routeError]);

    useEffect(() => {
        send_error_report('react-router-error-boundary', error);
    }, [error]);

    const reload = () => {
        window.location.reload();
    };

    return <ErrorFallback error={error} onRetry={reload} onReload={reload} />;
}
