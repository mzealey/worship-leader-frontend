import { ThemeProvider } from '@mui/material';
import type { RenderOptions } from '@testing-library/react';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import { theme as defaultTheme } from '../../src/themes';

function MinimalProvider({ children }: { children: ReactNode }) {
    return <ThemeProvider theme={defaultTheme}>{children}</ThemeProvider>;
}

export function renderWithProviders(ui: ReactNode, options?: Omit<RenderOptions, 'wrapper'>) {
    return render(ui, { wrapper: MinimalProvider, ...options });
}

export function renderWithRouter(ui: ReactNode, initialEntries?: string[]) {
    return renderWithProviders(<MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>);
}
