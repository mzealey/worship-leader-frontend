import { t } from '@lingui/core/macro';
import { Button, Typography } from '@mui/material';
import type { ErrorInfo, ReactNode } from 'react';
import { Component, useEffect, useMemo, useRef, useState } from 'react';
import { useRouteError } from 'react-router';
import { send_error_report } from '../error-catcher';
import { DEBUG } from '../globals';

import * as Icon from './icons';

interface ErrorBoundaryProps {
    children: ReactNode;
    className?: string;
    /** Change this when navigating so a previous page error is cleared without remounting healthy pages. */
    resetKey?: string | number;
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

async function copy_to_clipboard(text: string): Promise<boolean> {
    try {
        if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
            return true;
        }
    } catch {
        // Fall through to the legacy clipboard path.
    }

    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    try {
        return typeof document.execCommand === 'function' ? document.execCommand('copy') : false;
    } catch {
        return false;
    } finally {
        textarea.remove();
    }
}

function ErrorFallback({ error, onRetry, onReload, className }: ErrorFallbackProps) {
    const [copied, setCopied] = useState(false);
    const copy_reset_ref = useRef<ReturnType<typeof setTimeout> | null>(null);
    const debug_text = error ? `${error.message}${error.stack ? `\n\n${error.stack}` : ''}` : '';

    useEffect(() => {
        return () => {
            if (copy_reset_ref.current) clearTimeout(copy_reset_ref.current);
        };
    }, []);

    const copy_debug = async () => {
        if (!debug_text) return;
        const ok = await copy_to_clipboard(debug_text);
        if (!ok) return;

        setCopied(true);
        if (copy_reset_ref.current) clearTimeout(copy_reset_ref.current);
        copy_reset_ref.current = setTimeout(() => {
            copy_reset_ref.current = null;
            setCopied(false);
        }, 2000);
    };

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
                    {debug_text}
                </Typography>
            ) : null}

            <div className="error-actions">
                <Button variant="contained" onClick={onRetry}>
                    {t`Retry`}
                </Button>
                <Button variant="outlined" onClick={onReload}>
                    {t`Reload App`}
                </Button>
                {DEBUG && error ? (
                    <Button variant="outlined" onClick={copy_debug} startIcon={<Icon.Copy />}>
                        {copied ? t`Copied` : t`Copy Error Details`}
                    </Button>
                ) : null}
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

    componentDidUpdate(prevProps: ErrorBoundaryProps): void {
        if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
            this.setState({ hasError: false, error: null });
        }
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
