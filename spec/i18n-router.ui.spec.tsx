// @vitest-environment jsdom
import { I18nProvider } from '@lingui/react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Spinner } from '../src/component/lock-screen';
import { UILanguageChooser } from '../src/component/uilanguagechooser';
import { useAppLang } from '../src/i18n';
import { i18n } from '../src/i18n/runtime';
import { withLocale } from '../src/i18n/with-locale';

vi.mock('../src/settings-store', () => ({ updateSetting: vi.fn() }));

const LocaleAwareSpinner = withLocale(() => <Spinner message_code="initializing" />);
const router = createMemoryRouter([{ path: '/', Component: LocaleAwareSpinner }]);

function Root() {
    useAppLang((state) => state.appLang);

    return (
        <I18nProvider i18n={i18n}>
            <UILanguageChooser />
            <RouterProvider router={router} />
        </I18nProvider>
    );
}

describe('language switching through a route', () => {
    beforeEach(async () => {
        await act(async () => {
            await useAppLang.getState().setLanguage('en');
        });
    });

    it('re-renders the matched route when the UI language changes', async () => {
        render(<Root />);
        expect(screen.getByText('Initializing...')).toBeInTheDocument();

        const select = document.querySelector('select')!;
        fireEvent.change(select, { target: { value: 'de' } });

        await waitFor(() => {
            expect(screen.getByText('Initialisierung...')).toBeInTheDocument();
        });
    });
});
