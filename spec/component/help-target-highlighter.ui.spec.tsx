import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { HelpTargetHighlighter } from '../../src/component/help-target-highlighter';
import { useHelpFlashStore } from '../../src/help-navigation';
import { renderWithProviders } from '../helpers/render';

describe('HelpTargetHighlighter', () => {
    beforeEach(() => {
        useHelpFlashStore.getState().clear();
        document.body.innerHTML = '';
    });

    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('flashes and scrolls the target named by a help link', async () => {
        const target = document.createElement('button');
        target.setAttribute('data-help-target', 'settings-database');
        target.scrollIntoView = () => {};
        document.body.appendChild(target);

        renderWithProviders(<HelpTargetHighlighter />);
        useHelpFlashStore.getState().show({ to: '/settings', selector: '[data-help-target="settings-database"]' });

        await waitFor(() => expect(target).toHaveClass('help-target-flash'));
    });

    it('waits briefly for lazy pages to render before flashing the target', async () => {
        renderWithProviders(<HelpTargetHighlighter />);
        useHelpFlashStore.getState().show({ to: '/settings', selector: '[data-help-target="settings-app"]' });

        await new Promise((resolve) => setTimeout(resolve, 150));
        const target = document.createElement('section');
        target.setAttribute('data-help-target', 'settings-app');
        document.body.appendChild(target);

        await waitFor(() => expect(target).toHaveClass('help-target-flash'));
        expect(screen.queryByText('missing')).toBeNull();
    });

    it('removes the flash class when unmounted', async () => {
        const target = document.createElement('div');
        target.setAttribute('data-help-target', 'tuner');
        document.body.appendChild(target);

        const { unmount } = renderWithProviders(<HelpTargetHighlighter />);
        useHelpFlashStore.getState().show({ to: '/tuner', selector: '[data-help-target="tuner"]' });
        await waitFor(() => expect(target).toHaveClass('help-target-flash'));

        unmount();
        expect(target).not.toHaveClass('help-target-flash');
    });
});
