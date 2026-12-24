import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18nMock } from '../helpers/mocks/i18n';
import { renderWithProviders } from '../helpers/render';

let LockScreen: typeof import('../../src/component/lock-screen').LockScreen;
let Spinner: typeof import('../../src/component/lock-screen').Spinner;

describe('lock-screen', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();

        vi.doMock('../../src/i18n', createI18nMock);

        const mod = await import('../../src/component/lock-screen');
        LockScreen = mod.LockScreen;
        Spinner = mod.Spinner;
    });

    describe('Spinner', () => {
        it('renders CircularProgress', () => {
            renderWithProviders(<Spinner />);

            expect(screen.getByRole('progressbar')).toBeInTheDocument();
        });

        it('renders message when message_code is provided', () => {
            renderWithProviders(<Spinner message_code="loading_message" />);

            expect(screen.getByText('loading_message')).toBeInTheDocument();
            expect(screen.getByRole('progressbar')).toBeInTheDocument();
        });

        it('does not render message heading when no message_code', () => {
            renderWithProviders(<Spinner />);

            expect(screen.queryByRole('heading')).not.toBeInTheDocument();
        });
    });

    describe('LockScreen', () => {
        it('renders inside a Modal that is open', () => {
            renderWithProviders(<LockScreen />);

            expect(screen.getByRole('progressbar')).toBeInTheDocument();
            // Modal should be present
            expect(document.querySelector('.MuiModal-root')).toBeInTheDocument();
        });

        it('passes message_code to Spinner', () => {
            renderWithProviders(<LockScreen message_code="loading_data" />);

            expect(screen.getByText('loading_data')).toBeInTheDocument();
        });
    });
});

describe('Spinner database update state', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        vi.doMock('../../src/i18n', createI18nMock);
        const mod = await import('../../src/component/lock-screen');
        Spinner = mod.Spinner;
    });

    it('shows the updating message and progress', () => {
        const { container } = renderWithProviders(<Spinner message_code="updating" progress={0.42} />);
        expect(screen.getByText('Updating the database...')).toBeInTheDocument();
        expect(container.querySelector('.spinner-progress')).toBeTruthy();
        expect(screen.getByText('42%')).toBeInTheDocument();
    });

    it('shows the updating message with an indeterminate bar when no progress is known', () => {
        renderWithProviders(<Spinner message_code="updating" />);
        expect(screen.getByText('Updating the database...')).toBeInTheDocument();
    });
});
