import { t } from '@lingui/core/macro';
import { Button } from '@mui/material';
import type { ErrorInfo, ReactNode } from 'react';
import { Component } from 'react';
import { send_error_report } from '../error-catcher';
import { DEBUG } from '../globals';

import * as Icon from './icons';

interface ErrorBoundaryProps {
    children: ReactNode;
}

interface ErrorBoundaryState {
    hasError: boolean;
    error: Error | null;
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
            return (
                <div className="error-boundary">
                    <Icon.Logo color="primary" className="error-logo" />

                    <h1>{t`Something Went Wrong`}</h1>

                    <p className="error-message">{t`Something went wrong. Please try again, or reload the app if the problem persists.`}</p>

                    {DEBUG && this.state.error ? (
                        <pre className="error-stack">
                            {this.state.error.message}
                            {this.state.error.stack ? `\n\n${this.state.error.stack}` : null}
                        </pre>
                    ) : null}

                    <div className="error-actions">
                        <Button variant="contained" onClick={this.handleRetry}>
                            {t`Retry`}
                        </Button>
                        <Button variant="outlined" onClick={this.handleReload}>
                            {t`Reload App`}
                        </Button>
                    </div>
                </div>
            );
        }

        return this.props.children;
    }
}
