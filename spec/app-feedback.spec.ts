import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { persistentStorage } from '../src/persistent-storage.es5';

function set_online(online: boolean) {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: online });
}

describe('app feedback prompt', () => {
    let mod: typeof import('../src/app-feedback');
    let fetchMock: ReturnType<typeof vi.fn>;

    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        persistentStorage.clear();
        set_online(true);
        fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200, json: vi.fn().mockResolvedValue({ success: true }) });
        vi.stubGlobal('fetch', fetchMock);
        Object.defineProperty(navigator, 'languages', { configurable: true, value: ['tr-TR', 'tr', 'en-GB'] });
        Object.defineProperty(navigator, 'language', { configurable: true, value: 'tr-TR' });
        vi.doMock('../src/globals', () => ({
            API_HOST: 'https://api.example.com',
            APP_VERSION: '10.2.2',
            get_uuid: () => 'uuid-123',
            get_client_type: () => 'www',
        }));
        vi.doMock('../src/i18n', () => ({
            useAppLang: { getState: () => ({ appLang: 'de' }) },
        }));
        mod = await import('../src/app-feedback');
    });

    afterEach(() => {
        persistentStorage.clear();
        set_online(true);
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it('collects context with browser languages, db languages, ui language and route', () => {
        persistentStorage.setObj('chosen-languages', ['en', 'ar']);
        window.location.hash = '#/settings';

        expect(mod.collect_feedback_context(' user@example.com ')).toEqual({
            uuid: 'uuid-123',
            contact_email: 'user@example.com',
            browser_languages: ['tr-TR', 'tr', 'en-GB'],
            db_languages: ['en', 'ar'],
            ui_language: 'de',
            client_type: 'www',
            app_version: '10.2.2',
            page: '/settings',
        });
    });

    it('submits a rating-only response to the rating endpoint with context metadata', async () => {
        persistentStorage.setObj('chosen-languages', ['en']);
        await mod.submit_app_feedback({ rating: 4, contact_email: 'rater@example.com' });

        expect(fetchMock).toHaveBeenCalledTimes(1);
        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe('https://api.example.com/api/app/v2/app_rating');
        expect(init.method).toBe('POST');
        expect(init.headers).toEqual({ 'Content-Type': 'application/json' });
        expect(JSON.parse(init.body)).toEqual({
            uuid: 'uuid-123',
            contact_email: 'rater@example.com',
            browser_languages: ['tr-TR', 'tr', 'en-GB'],
            db_languages: ['en'],
            ui_language: 'de',
            client_type: 'www',
            app_version: '10.2.2',
            page: expect.any(String),
            rating: 4,
        });
    });

    it('submits feedback with optional rating to the feedback endpoint', async () => {
        await mod.submit_app_feedback({ rating: 5, feedback: '  Great app  ', contact_email: 'user@example.com' });

        expect(fetchMock).toHaveBeenCalledTimes(1);
        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe('https://api.example.com/api/app/v2/app_feedback');
        expect(JSON.parse(init.body)).toMatchObject({ rating: 5, feedback: 'Great app', contact_email: 'user@example.com' });
    });

    it('submits feedback without a rating', async () => {
        await mod.submit_app_feedback({ feedback: 'More songs please' });

        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe('https://api.example.com/api/app/v2/app_feedback');
        expect(JSON.parse(init.body)).toMatchObject({ feedback: 'More songs please' });
        expect(JSON.parse(init.body)).not.toHaveProperty('rating');
    });

    it('rejects when the API returns an error or there is nothing to submit', async () => {
        fetchMock.mockResolvedValueOnce({ ok: false, status: 500 });
        await expect(mod.submit_app_feedback({ rating: 3 })).rejects.toThrow('HTTP 500');
        await expect(mod.submit_app_feedback({})).rejects.toThrow('No feedback or rating supplied');
    });

    it('does not mark the automatic prompt pending while offline', () => {
        set_online(false);
        persistentStorage.setObj('feedback-usage-time', 600);
        mod.check_feedback_prompt();
        expect(mod.useAppFeedbackPrompt.getState()).toMatchObject({ pending: false, usageSeconds: 600 });

        set_online(true);
        mod.check_feedback_prompt();
        expect(mod.useAppFeedbackPrompt.getState()).toMatchObject({ pending: true, usageSeconds: 600 });
    });

    it('marks the prompt pending once cumulative usage reaches the threshold', async () => {
        persistentStorage.setObj('feedback-usage-time', 599);
        mod.check_feedback_prompt();
        expect(mod.useAppFeedbackPrompt.getState().pending).toBe(false);

        persistentStorage.setObj('feedback-usage-time', 600);
        mod.check_feedback_prompt();
        expect(mod.useAppFeedbackPrompt.getState()).toMatchObject({ pending: true, usageSeconds: 600, nextPromptSeconds: 600 });
    });

    it('sets the next reminder 10 minutes after dismissing with remind me later', () => {
        persistentStorage.setObj('feedback-usage-time', 700);
        mod.open_feedback_dialog();
        expect(mod.useAppFeedbackPrompt.getState()).toMatchObject({ open: true, mode: 'manual' });
        mod.useAppFeedbackPrompt.setState({ mode: 'auto' });

        mod.close_feedback_dialog('later');
        expect(mod.useAppFeedbackPrompt.getState()).toMatchObject({ open: false, pending: false, nextPromptSeconds: 1300 });
        expect(persistentStorage.getObj('feedback-prompt-next-seconds')).toBe(1300);

        persistentStorage.setObj('feedback-usage-time', 1299);
        mod.check_feedback_prompt();
        expect(mod.useAppFeedbackPrompt.getState().pending).toBe(false);
        persistentStorage.setObj('feedback-usage-time', 1300);
        mod.check_feedback_prompt();
        expect(mod.useAppFeedbackPrompt.getState().pending).toBe(true);
    });

    it('persists permanent dismissal with do not ask again and after submit', () => {
        mod.open_feedback_dialog();
        mod.close_feedback_dialog('never');
        expect(persistentStorage.getObj('feedback-prompt-disabled')).toBe(true);
        expect(persistentStorage.getObj('feedback-given')).toBeUndefined();
        expect(persistentStorage.getObj('feedback-prompt-next-seconds')).toBeUndefined();
        expect(mod.useAppFeedbackPrompt.getState()).toMatchObject({ open: false, pending: false, disabled: true });

        persistentStorage.setObj('feedback-usage-time', 10000);
        mod.check_feedback_prompt();
        expect(mod.useAppFeedbackPrompt.getState().pending).toBe(false);

        persistentStorage.clear();
    });

    it('disables future automatic prompts after submitting feedback', () => {
        mod.open_feedback_dialog();
        mod.close_feedback_dialog('submitted');
        expect(persistentStorage.getObj('feedback-prompt-disabled')).toBe(true);
        expect(persistentStorage.getObj('feedback-given')).toBe(true);
        expect(mod.useAppFeedbackPrompt.getState().disabled).toBe(true);
    });

    it('postpones an overdue prompt when a manually opened dialog is closed', () => {
        persistentStorage.setObj('feedback-usage-time', 900);
        mod.check_feedback_prompt();
        mod.open_feedback_dialog();
        mod.close_feedback_dialog('manual');
        expect(mod.useAppFeedbackPrompt.getState()).toMatchObject({ open: false, pending: false, nextPromptSeconds: 1500 });
    });

    it('tracks cumulative usage in a dedicated key for the new version', () => {
        vi.useFakeTimers();
        try {
            persistentStorage.setObj('usage-time', 10000);
            const cleanup = mod.setup_feedback_prompt();
            expect(mod.useAppFeedbackPrompt.getState()).toMatchObject({ pending: false, usageSeconds: 0 });
            expect(persistentStorage.getObj('feedback-usage-time')).toBeUndefined();

            vi.advanceTimersByTime(5000);
            expect(persistentStorage.getObj('feedback-usage-time')).toBe(5);
            expect(mod.useAppFeedbackPrompt.getState().usageSeconds).toBe(5);

            persistentStorage.setObj('feedback-usage-time', 595);
            cleanup();

            const cleanup2 = mod.setup_feedback_prompt();
            expect(mod.useAppFeedbackPrompt.getState()).toMatchObject({ pending: false, usageSeconds: 595 });
            vi.advanceTimersByTime(5000);
            expect(persistentStorage.getObj('feedback-usage-time')).toBe(600);
            expect(mod.useAppFeedbackPrompt.getState().pending).toBe(true);
            cleanup2();
        } finally {
            vi.useRealTimers();
        }
    });

    it('does not count hidden foreground usage toward the prompt threshold', () => {
        vi.useFakeTimers();
        try {
            const cleanup = mod.setup_feedback_prompt();
            const hidden = Object.getOwnPropertyDescriptor(document, 'hidden');
            Object.defineProperty(document, 'hidden', { configurable: true, value: true });
            vi.advanceTimersByTime(5000);
            expect(persistentStorage.getObj('feedback-usage-time')).toBeUndefined();
            Object.defineProperty(document, 'hidden', { configurable: true, value: false });
            vi.advanceTimersByTime(5000);
            expect(persistentStorage.getObj('feedback-usage-time')).toBe(5);
            cleanup();
            if (hidden) Object.defineProperty(document, 'hidden', hidden);
        } finally {
            vi.useRealTimers();
        }
    });

    it('does not set up usage tracking or prompt when feedback has already been given', () => {
        vi.useFakeTimers();
        try {
            persistentStorage.setObj('feedback-given', true);
            persistentStorage.setObj('feedback-usage-time', 600);
            const cleanup = mod.setup_feedback_prompt();
            expect(mod.useAppFeedbackPrompt.getState()).toMatchObject({ disabled: true, pending: false, usageSeconds: 600 });
            vi.advanceTimersByTime(5000);
            expect(persistentStorage.getObj('feedback-usage-time')).toBe(600);
            expect(mod.useAppFeedbackPrompt.getState().pending).toBe(false);
            cleanup();
        } finally {
            vi.useRealTimers();
        }
    });

    it('stops usage tracking as soon as feedback is submitted or permanently dismissed', () => {
        vi.useFakeTimers();
        try {
            mod.setup_feedback_prompt();
            vi.advanceTimersByTime(5000);
            expect(persistentStorage.getObj('feedback-usage-time')).toBe(5);

            mod.open_feedback_dialog();
            mod.close_feedback_dialog('submitted');
            vi.advanceTimersByTime(5000);
            expect(persistentStorage.getObj('feedback-usage-time')).toBe(5);

            persistentStorage.clear();
            mod.setup_feedback_prompt();
            vi.advanceTimersByTime(5000);
            expect(persistentStorage.getObj('feedback-usage-time')).toBe(5);
            mod.open_feedback_dialog();
            mod.close_feedback_dialog('never');
            vi.advanceTimersByTime(5000);
            expect(persistentStorage.getObj('feedback-usage-time')).toBe(5);
        } finally {
            vi.useRealTimers();
        }
    });
});
