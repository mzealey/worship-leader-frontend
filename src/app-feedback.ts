import { create } from 'zustand';
import { get_db_chosen_langs } from './db/common';
import { API_HOST, APP_VERSION, get_client_type, get_uuid } from './globals';
import { useAppLang } from './i18n';
import { is_online } from './online-status';
import { persistentStorage } from './persistent-storage.es5';

export const FEEDBACK_PROMPT_INTERVAL_SECONDS = 10 * 60;

export const FEEDBACK_USAGE_TIME_KEY = 'feedback-usage-time';
const NEXT_PROMPT_KEY = 'feedback-prompt-next-seconds';
const DISABLED_KEY = 'feedback-prompt-disabled';
const GIVEN_KEY = 'feedback-given';

export type FeedbackPromptMode = 'auto' | 'manual';
export type FeedbackDismissReason = 'later' | 'never' | 'submitted' | 'manual';

interface AppFeedbackPromptState {
    open: boolean;
    mode: FeedbackPromptMode;
    pending: boolean;
    disabled: boolean;
    usageSeconds: number;
    nextPromptSeconds: number;
}

function read_number(key: string, fallback: number): number {
    const value = persistentStorage.getObj<number>(key, fallback);
    return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback;
}

function current_usage_seconds(): number {
    return read_number(FEEDBACK_USAGE_TIME_KEY, 0);
}

function read_feedback_given(): boolean {
    return persistentStorage.getObj<boolean>(GIVEN_KEY, false) === true;
}

function read_disabled(): boolean {
    return read_feedback_given() || persistentStorage.getObj<boolean>(DISABLED_KEY, false) === true;
}

let active_prompt_cleanup: (() => void) | undefined;

export const useAppFeedbackPrompt = create<AppFeedbackPromptState>(() => ({
    open: false,
    mode: 'auto',
    pending: false,
    disabled: read_disabled(),
    usageSeconds: current_usage_seconds(),
    nextPromptSeconds: read_number(NEXT_PROMPT_KEY, FEEDBACK_PROMPT_INTERVAL_SECONDS),
}));

export function check_feedback_prompt(usage_seconds = current_usage_seconds()): void {
    const state = useAppFeedbackPrompt.getState();
    if (state.disabled) return;
    const pending = state.pending || (is_online() && !state.open && usage_seconds >= state.nextPromptSeconds);
    if (state.usageSeconds !== usage_seconds || state.pending !== pending) {
        useAppFeedbackPrompt.setState({ usageSeconds: usage_seconds, pending });
    }
}

export function setup_feedback_prompt(): () => void {
    active_prompt_cleanup?.();
    active_prompt_cleanup = undefined;

    const disabled = read_disabled();
    const usage_seconds = current_usage_seconds();
    useAppFeedbackPrompt.setState({
        disabled,
        usageSeconds: usage_seconds,
        nextPromptSeconds: read_number(NEXT_PROMPT_KEY, FEEDBACK_PROMPT_INTERVAL_SECONDS),
    });
    if (disabled) return () => {};

    let tracked_usage_seconds = usage_seconds;
    let last_tick = Date.now();
    check_feedback_prompt(tracked_usage_seconds);

    const timer = window.setInterval(() => {
        const now = Date.now();
        if (!document.hidden) {
            const elapsed = Math.max(0, Math.floor((now - last_tick) / 1000));
            if (elapsed > 0) {
                tracked_usage_seconds += elapsed;
                persistentStorage.setObj(FEEDBACK_USAGE_TIME_KEY, tracked_usage_seconds);
            }
        }
        last_tick = now;
        check_feedback_prompt(tracked_usage_seconds);
    }, 5000);

    const on_visibility_change = () => {
        last_tick = Date.now();
        if (!document.hidden) check_feedback_prompt(tracked_usage_seconds);
    };
    document.addEventListener('visibilitychange', on_visibility_change);

    const cleanup = () => {
        window.clearInterval(timer);
        document.removeEventListener('visibilitychange', on_visibility_change);
        if (active_prompt_cleanup === cleanup) active_prompt_cleanup = undefined;
    };
    active_prompt_cleanup = cleanup;
    return cleanup;
}

export function open_feedback_dialog(): void {
    useAppFeedbackPrompt.setState({ open: true, mode: 'manual' });
}

export function close_feedback_dialog(reason: FeedbackDismissReason): void {
    const state = useAppFeedbackPrompt.getState();
    const usage_seconds = current_usage_seconds();

    if (reason === 'never' || reason === 'submitted') {
        if (reason === 'submitted') persistentStorage.setObj(GIVEN_KEY, true);
        persistentStorage.setObj(DISABLED_KEY, true);
        active_prompt_cleanup?.();
        active_prompt_cleanup = undefined;
        useAppFeedbackPrompt.setState({
            open: false,
            pending: false,
            disabled: true,
            usageSeconds: usage_seconds,
        });
        return;
    }

    const postpone = !state.disabled && (state.mode === 'auto' || state.pending || usage_seconds >= state.nextPromptSeconds);
    if (postpone) {
        const next_prompt_seconds = usage_seconds + FEEDBACK_PROMPT_INTERVAL_SECONDS;
        persistentStorage.setObj(NEXT_PROMPT_KEY, next_prompt_seconds);
        useAppFeedbackPrompt.setState({
            open: false,
            pending: false,
            usageSeconds: usage_seconds,
            nextPromptSeconds: next_prompt_seconds,
        });
    } else {
        useAppFeedbackPrompt.setState({ open: false, pending: false, usageSeconds: usage_seconds });
    }
}

export interface AppFeedbackContext {
    uuid: string;
    contact_email: string;
    browser_languages: string[];
    db_languages: string[];
    ui_language: string;
    client_type: string;
    app_version: string;
    page: string;
}

export interface AppFeedbackPayload {
    rating?: number;
    feedback?: string;
    contact_email?: string;
}

export function get_browser_languages(): string[] {
    if (typeof navigator === 'undefined') return [];
    const nav = navigator as Navigator & { languages?: readonly string[]; userLanguage?: string };
    const values = [nav.language, ...(nav.languages ?? []), nav.userLanguage];
    return Array.from(new Set(values.filter((value): value is string => typeof value === 'string' && value.trim().length > 0).map((value) => value.trim())));
}

export function collect_feedback_context(contact_email = ''): AppFeedbackContext {
    const app_lang = useAppLang.getState().appLang ?? '';
    const route = typeof window !== 'undefined' ? window.location.hash.replace(/^#/, '') || window.location.pathname : '';
    return {
        uuid: get_uuid(),
        contact_email: contact_email.trim(),
        browser_languages: get_browser_languages(),
        db_languages: get_db_chosen_langs(),
        ui_language: app_lang,
        client_type: get_client_type(),
        app_version: APP_VERSION,
        page: route,
    };
}

async function post_feedback_json(path: string, body: Record<string, unknown>): Promise<void> {
    const response = await window.fetch(`${API_HOST}/api/app/v2/${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
    }
}

export async function submit_app_feedback({ rating, feedback, contact_email }: AppFeedbackPayload): Promise<void> {
    const clean_feedback = feedback?.trim() ?? '';
    const clean_rating = typeof rating === 'number' && rating >= 1 && rating <= 5 ? Math.round(rating) : undefined;
    const context = collect_feedback_context(contact_email);

    if (clean_feedback) {
        await post_feedback_json('app_feedback', {
            ...context,
            feedback: clean_feedback,
            ...(clean_rating ? { rating: clean_rating } : {}),
        });
        return;
    }
    if (clean_rating) {
        await post_feedback_json('app_rating', {
            ...context,
            rating: clean_rating,
        });
        return;
    }
    throw new Error('No feedback or rating supplied');
}
