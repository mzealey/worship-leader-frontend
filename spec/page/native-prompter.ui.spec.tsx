import { act, fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createLangpackMock } from '../helpers/mocks/langpack';
import { renderWithRouter } from '../helpers/render';

let PageNativePrompter: typeof import('../../src/page/native-prompter').PageNativePrompter;
let initInstallPrompt: typeof import('../../src/install-prompt').init_install_prompt;
let appDlLink: any = null;
let shouldShowPrompt = true;
const shouldShowPromptMock = vi.fn(() => shouldShowPrompt);

describe('PageNativePrompter', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        appDlLink = null;
        shouldShowPrompt = true;

        vi.doMock('../../src/langpack', createLangpackMock);
        vi.doMock('../../src/globals', () => ({
            BUILD_TYPE: 'www',
            get_client_type: () => 'www',
        }));
        vi.doMock('../../src/splash-util.es5', () => ({
            is_bot: () => false,
        }));
        vi.doMock('../../src/platform-utils', () => ({
            get_app_dl_link: vi.fn(() => appDlLink),
            should_show_prompt: shouldShowPromptMock,
        }));

        const install_mod = await import('../../src/install-prompt');
        initInstallPrompt = install_mod.init_install_prompt;
        const mod = await import('../../src/page/native-prompter');
        PageNativePrompter = mod.PageNativePrompter;
    });

    it('returns null when no prompt is set', () => {
        const { container } = renderWithRouter(<PageNativePrompter />);
        expect(container.innerHTML).toBe('');
    });

    it('does not crash when onClose is provided', () => {
        const onClose = vi.fn();
        const { container } = renderWithRouter(<PageNativePrompter onClose={onClose} />);
        expect(container.innerHTML).toBe('');
    });

    const createInstallEvent = (prompt: ReturnType<typeof vi.fn>) => {
        const event = new Event('beforeinstallprompt', { cancelable: true }) as any;
        event.prompt = prompt;
        event.userChoice = Promise.resolve({ outcome: 'accepted', platform: 'web' });
        return event as Event & { prompt: ReturnType<typeof vi.fn> };
    };

    it('shows the PWA prompt for an install event fired before mount', async () => {
        const promptMock = vi.fn().mockResolvedValue(undefined);
        const onClose = vi.fn();
        initInstallPrompt();
        const event = createInstallEvent(promptMock);
        window.dispatchEvent(event);

        expect(event.defaultPrevented).toBe(true);
        renderWithRouter(<PageNativePrompter onClose={onClose} />);

        expect(await screen.findByText('Native App Available')).toBeInTheDocument();
        fireEvent.click(screen.getByText('Download App'));

        expect(promptMock).toHaveBeenCalledTimes(1);
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('closes the prompt and calls onClose when Continue is clicked', async () => {
        const onClose = vi.fn();
        initInstallPrompt();
        window.dispatchEvent(createInstallEvent(vi.fn()));
        renderWithRouter(<PageNativePrompter onClose={onClose} />);

        await screen.findByText('Native App Available');
        fireEvent.click(screen.getByText('Continue'));

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('shows the PWA prompt for an install event fired after mount', async () => {
        const promptMock = vi.fn().mockResolvedValue(undefined);
        initInstallPrompt();
        renderWithRouter(<PageNativePrompter />);

        act(() => {
            window.dispatchEvent(createInstallEvent(promptMock));
        });

        expect(await screen.findByText('Native App Available')).toBeInTheDocument();
        fireEvent.click(screen.getByText('Download App'));
        expect(promptMock).toHaveBeenCalledTimes(1);
    });

    it('does not show the prompt when the prompt frequency check fails', async () => {
        shouldShowPrompt = false;
        initInstallPrompt();
        const event = createInstallEvent(vi.fn());
        window.dispatchEvent(event);

        const { container } = renderWithRouter(<PageNativePrompter />);
        await act(async () => {
            await Promise.resolve();
        });
        expect(container.innerHTML).toBe('');
        expect(shouldShowPromptMock).toHaveBeenCalled();
    });

    it('shows the native app link prompt when one is available', async () => {
        appDlLink = { href: 'https://example.com/app', target: '_blank' };
        initInstallPrompt();
        renderWithRouter(<PageNativePrompter />);

        const button = await screen.findByText('Download App');
        expect(button.closest('a')).toHaveAttribute('href', 'https://example.com/app');
    });
});
