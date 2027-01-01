import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StoreApi, UseBoundStore } from 'zustand';
import { persistentStorage } from '../../src/persistent-storage.es5';

let AppFeedbackDialogHost: typeof import('../../src/component/app-feedback').AppFeedbackDialogHost;
let promptMod: typeof import('../../src/app-feedback');
let castStore: UseBoundStore<StoreApi<{ active: boolean }>>;
let fetchMock: ReturnType<typeof vi.fn>;
let notifyMock: ReturnType<typeof vi.fn>;

function set_online(online: boolean) {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: online });
}

describe('AppFeedbackDialogHost', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        persistentStorage.clear();
        set_online(true);
        const { create } = await import('zustand');
        castStore = create<{ active: boolean }>(() => ({ active: false }));
        fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200, json: vi.fn().mockResolvedValue({ success: true }) });
        vi.stubGlobal('fetch', fetchMock);
        notifyMock = vi.fn();
        document.documentElement.classList.remove('presentation-active');

        vi.doMock('../../src/dual-present', () => ({
            useCast: (selector: (state: { active: boolean }) => unknown) => castStore(selector),
        }));
        vi.doMock('../../src/globals', () => ({
            API_HOST: '',
            APP_VERSION: '10.2.2',
            get_uuid: () => 'uuid-123',
            get_client_type: () => 'www',
        }));
        vi.doMock('../../src/i18n', () => ({
            useAppLang: { getState: () => ({ appLang: 'en' }) },
        }));
        vi.doMock('../../src/component/notify', () => ({ send_ui_notification: notifyMock }));

        promptMod = await import('../../src/app-feedback');
        const { AppFeedbackDialogHost: Host } = await import('../../src/component/app-feedback');
        AppFeedbackDialogHost = Host;
    });

    afterEach(() => {
        persistentStorage.clear();
        set_online(true);
        document.documentElement.classList.remove('presentation-active');
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it('opens a manual feedback dialog and submits a rating-only response', async () => {
        render(<AppFeedbackDialogHost />);
        expect(screen.queryByRole('dialog')).toBeNull();

        act(() => promptMod.open_feedback_dialog());
        expect(screen.getByRole('dialog')).toBeInTheDocument();
        expect(screen.getByText('Help improve Worship Leader')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: "Don't ask me again" })).toBeNull();
        expect(screen.queryByRole('button', { name: 'Remind me later' })).toBeNull();

        fireEvent.click(screen.getByRole('radio', { name: '4 Stars' }));
        fireEvent.click(screen.getByRole('button', { name: /Send Feedback/ }));

        await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toContain('/api/app/v2/app_rating');
        expect(JSON.parse(init.body)).toMatchObject({ rating: 4 });
        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
        expect(notifyMock).toHaveBeenCalledWith({ message: 'Thank you for your feedback!' });
        expect(persistentStorage.getObj('feedback-prompt-disabled')).toBe(true);
        expect(persistentStorage.getObj('feedback-given')).toBe(true);
    });

    it('reuses the stored contact email and saves a changed email after submitting', async () => {
        persistentStorage.setObj('contact-email', 'saved@example.com');
        render(<AppFeedbackDialogHost />);
        act(() => promptMod.open_feedback_dialog());

        const email_field = screen.getByLabelText('Contact email (optional)');
        expect(email_field).toHaveValue('saved@example.com');

        fireEvent.click(screen.getByRole('radio', { name: '5 Stars' }));
        fireEvent.input(email_field, { target: { value: 'new@example.com' } });
        fireEvent.click(screen.getByRole('button', { name: /Send Feedback/ }));

        await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toContain('/api/app/v2/app_rating');
        expect(JSON.parse(init.body)).toMatchObject({ rating: 5, contact_email: 'new@example.com' });
        expect(persistentStorage.getObj('contact-email')).toBe('new@example.com');
    });

    it('submits feedback and keeps the dialog open with an error when sending fails', async () => {
        fetchMock.mockResolvedValueOnce({ ok: false, status: 500 });
        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        render(<AppFeedbackDialogHost />);
        act(() => promptMod.open_feedback_dialog());

        fireEvent.input(screen.getByLabelText('Your feedback'), { target: { value: '  Great app  ' } });
        fireEvent.input(screen.getByLabelText('Contact email (optional)'), { target: { value: 'user@example.com' } });
        fireEvent.click(screen.getByRole('button', { name: /Send Feedback/ }));

        await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toContain('/api/app/v2/app_feedback');
        expect(JSON.parse(init.body)).toMatchObject({ feedback: 'Great app', contact_email: 'user@example.com' });
        expect(await screen.findByText('Could not send feedback. Please check your internet connection and try again.')).toBeInTheDocument();
        expect(screen.getByRole('dialog')).toBeInTheDocument();
        expect(errorSpy).toHaveBeenCalled();
    });

    it('warns at the top and does not send feedback while offline', () => {
        set_online(false);
        render(<AppFeedbackDialogHost />);
        act(() => promptMod.open_feedback_dialog());

        fireEvent.click(screen.getByRole('radio', { name: '4 Stars' }));
        fireEvent.click(screen.getByRole('button', { name: /Send Feedback/ }));

        expect(fetchMock).not.toHaveBeenCalled();
        const warning = screen.getByText('You need to be online to send feedback.');
        const intro = screen.getByText("We'd love to hear what's working and what could be better.");
        expect(warning.compareDocumentPosition(intro) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(screen.queryByText('Could not send feedback. Please check your internet connection and try again.')).toBeNull();
    });

    it('does not auto-show the feedback prompt while offline and opens it when online returns', async () => {
        set_online(false);
        persistentStorage.setObj('feedback-usage-time', 600);
        promptMod.check_feedback_prompt();
        render(<AppFeedbackDialogHost />);
        expect(screen.queryByRole('dialog')).toBeNull();

        act(() => {
            set_online(true);
            window.dispatchEvent(new Event('online'));
        });
        expect(await screen.findByRole('dialog')).toBeInTheDocument();
    });

    it('disables sending for an invalid contact email', () => {
        render(<AppFeedbackDialogHost />);
        act(() => promptMod.open_feedback_dialog());
        fireEvent.click(screen.getByRole('radio', { name: '5 Stars' }));
        const sendButton = screen.getByRole('button', { name: /Send Feedback/ });
        expect(sendButton).not.toBeDisabled();

        fireEvent.input(screen.getByLabelText('Contact email (optional)'), { target: { value: 'not-an-email' } });
        expect(sendButton).toBeDisabled();
        expect(screen.getByLabelText('Contact email (optional)')).toHaveAttribute('aria-invalid', 'true');

        fireEvent.input(screen.getByLabelText('Contact email (optional)'), { target: { value: 'user@example.com' } });
        expect(sendButton).not.toBeDisabled();
    });

    it('keeps sending disabled until a rating or feedback is entered', () => {
        render(<AppFeedbackDialogHost />);
        act(() => promptMod.open_feedback_dialog());
        expect(screen.getByRole('button', { name: /Send Feedback/ })).toBeDisabled();

        fireEvent.click(screen.getByRole('radio', { name: '2 Stars' }));
        expect(screen.getByRole('button', { name: /Send Feedback/ })).not.toBeDisabled();
    });

    it('shows the automatic prompt after 10 minutes and supports remind me later and do not ask again', async () => {
        persistentStorage.setObj('feedback-usage-time', 600);
        promptMod.check_feedback_prompt();
        render(<AppFeedbackDialogHost />);

        const dialog = await screen.findByRole('dialog');
        expect(dialog).toBeInTheDocument();
        expect(screen.getByRole('button', { name: "Don't ask me again" })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Remind me later' })).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Remind me later' }));
        expect(screen.queryByRole('dialog')).toBeNull();
        expect(persistentStorage.getObj('feedback-prompt-next-seconds')).toBe(1200);

        persistentStorage.setObj('feedback-usage-time', 1200);
        promptMod.check_feedback_prompt();
        await waitFor(() => expect(screen.getByRole('dialog')).toBeInTheDocument());
        fireEvent.click(screen.getByRole('button', { name: "Don't ask me again" }));
        expect(screen.queryByRole('dialog')).toBeNull();
        expect(persistentStorage.getObj('feedback-prompt-disabled')).toBe(true);
    });

    it('defers the popup while casting and opens it immediately when casting ends', async () => {
        castStore.setState({ active: true });
        persistentStorage.setObj('feedback-usage-time', 600);
        promptMod.check_feedback_prompt();
        render(<AppFeedbackDialogHost />);
        expect(screen.queryByRole('dialog')).toBeNull();

        act(() => {
            castStore.setState({ active: false });
        });
        await waitFor(() => expect(screen.getByRole('dialog')).toBeInTheDocument());
    });

    it('defers the popup during single-screen presentation and opens it immediately when presentation class is removed', async () => {
        document.documentElement.classList.add('presentation-active');
        persistentStorage.setObj('feedback-usage-time', 600);
        promptMod.check_feedback_prompt();
        render(<AppFeedbackDialogHost />);
        expect(screen.queryByRole('dialog')).toBeNull();

        document.documentElement.classList.remove('presentation-active');
        await waitFor(() => expect(screen.getByRole('dialog')).toBeInTheDocument());
    });

    it('closes automatic popup with backdrop or close as remind me later', () => {
        persistentStorage.setObj('feedback-usage-time', 600);
        modCheckAndRender();

        fireEvent.click(screen.getByRole('button', { name: 'Close' }));
        expect(screen.queryByRole('dialog')).toBeNull();
        expect(persistentStorage.getObj('feedback-prompt-next-seconds')).toBe(1200);
    });

    function modCheckAndRender() {
        promptMod.check_feedback_prompt();
        render(<AppFeedbackDialogHost />);
        act(() => {
            promptMod.useAppFeedbackPrompt.setState({ open: true, mode: 'auto', pending: false });
        });
    }
});
