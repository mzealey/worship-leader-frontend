import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { is_under_new_version_url, NEW_VERSION_ORIGIN, OLD_VERSION_PATH, ReturnToOldVersionLink } from '../../src/component/return-to-old-version-link';
import { renderWithProviders } from '../helpers/render';

describe('ReturnToOldVersionLink', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it.each([
        [NEW_VERSION_ORIGIN, '/new', true],
        [NEW_VERSION_ORIGIN, '/new/', true],
        [NEW_VERSION_ORIGIN, '/new/index.html', true],
        [NEW_VERSION_ORIGIN, '/', false],
        [NEW_VERSION_ORIGIN, '/newish', false],
        ['http://localhost:3000', '/new/', false],
        ['https://mzealey.github.io', '/new/', false],
    ])('only detects the deploy under %s/new for %s', (origin, pathname, expected) => {
        expect(is_under_new_version_url({ origin, pathname } as Pick<Location, 'origin' | 'pathname'>)).toBe(expected);
    });

    it('renders a highlighted link to / on the /new deployment', () => {
        vi.stubGlobal('location', { origin: NEW_VERSION_ORIGIN, pathname: '/new/' });
        renderWithProviders(<ReturnToOldVersionLink />);

        const link = screen.getByRole('link', { name: 'Return to old version' });
        expect(link).toHaveAttribute('href', OLD_VERSION_PATH);
        expect(link).toHaveClass('return-to-old-version-link');
    });

    it('does not render on other deployments', () => {
        vi.stubGlobal('location', { origin: 'http://localhost:3000', pathname: '/new/' });
        renderWithProviders(<ReturnToOldVersionLink />);

        expect(screen.queryByRole('link', { name: 'Return to old version' })).not.toBeInTheDocument();
    });
});
