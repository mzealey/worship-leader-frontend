import { t } from '@lingui/core/macro';
import { Alert, Button, TextField, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { check_feedback_prompt, close_feedback_dialog, submit_app_feedback, useAppFeedbackPrompt, type FeedbackPromptMode } from '../app-feedback';
import { get_contact_email, is_valid_email, set_contact_email } from '../contact-email';
import { useCast } from '../dual-present';
import { useOnlineStatus } from '../online-status';
import { AppDialog } from './app-dialog';
import * as Icon from './icons';
import { send_ui_notification } from './notify';
import { StarRating } from './star-rating';

function usePresentationActive(): boolean {
    const cast_active = useCast((state) => state.active);
    const [single_active, setSingleActive] = useState<boolean>(
        () => typeof document !== 'undefined' && document.documentElement.classList.contains('presentation-active'),
    );

    useEffect(() => {
        const update = () => setSingleActive(document.documentElement.classList.contains('presentation-active'));
        update();
        if (typeof MutationObserver === 'undefined') return;
        const observer = new MutationObserver(update);
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
        return () => observer.disconnect();
    }, []);

    return cast_active || single_active;
}

export function AppFeedbackDialogHost() {
    const open = useAppFeedbackPrompt((state) => state.open);
    const mode = useAppFeedbackPrompt((state) => state.mode);
    const pending = useAppFeedbackPrompt((state) => state.pending);
    const presentation_active = usePresentationActive();
    const online = useOnlineStatus();

    useEffect(() => {
        if (!presentation_active && online) check_feedback_prompt();
    }, [presentation_active, online]);

    useEffect(() => {
        if (pending && !open && !presentation_active && online) {
            useAppFeedbackPrompt.setState({ open: true, mode: 'auto', pending: false });
        }
    }, [pending, open, presentation_active, online]);

    if (!open) return null;
    return <AppFeedbackDialog mode={mode} />;
}

function AppFeedbackDialog({ mode }: { mode: FeedbackPromptMode }) {
    const [rating, set_rating] = useState(0);
    const [feedback, set_feedback] = useState('');
    const [email, set_email] = useState(() => get_contact_email());
    const [submitting, set_submitting] = useState(false);
    const [error, set_error] = useState<string | undefined>(undefined);
    const [offline_attempt, set_offline_attempt] = useState(false);
    const online = useOnlineStatus();

    const email_valid = !email.trim() || is_valid_email(email);
    const can_submit = !submitting && email_valid && (rating > 0 || feedback.trim().length > 0);

    const close = () => {
        if (!submitting) close_feedback_dialog(mode === 'auto' ? 'later' : 'manual');
    };

    const submit = async () => {
        if (!can_submit) return;
        if (!online) {
            set_offline_attempt(true);
            set_error(undefined);
            return;
        }
        set_offline_attempt(false);
        set_submitting(true);
        set_error(undefined);
        try {
            await submit_app_feedback({
                rating: rating || undefined,
                feedback: feedback.trim() || undefined,
                contact_email: email.trim() || undefined,
            });
            if (email_valid) set_contact_email(email);
            close_feedback_dialog('submitted');
            send_ui_notification({ message: t`Thank you for your feedback!` });
        } catch (e) {
            console.error('Failed to send app feedback', e);
            set_error(t`Could not send feedback. Please check your internet connection and try again.`);
            set_submitting(false);
        }
    };

    const actions = (
        <>
            {mode === 'auto' ? (
                <>
                    <Button color="inherit" onClick={() => close_feedback_dialog('never')} disabled={submitting}>
                        {t`Don't ask me again`}
                    </Button>
                    <Button color="inherit" onClick={() => close_feedback_dialog('later')} disabled={submitting}>
                        {t`Remind me later`}
                    </Button>
                </>
            ) : (
                <Button color="inherit" onClick={() => close_feedback_dialog('manual')} disabled={submitting}>
                    {t`Cancel`}
                </Button>
            )}
            <Button
                variant="contained"
                color="primary"
                startIcon={<Icon.Send />}
                onClick={() => void submit()}
                disabled={!can_submit}
                className="app-feedback-send"
            >
                {t`Send Feedback`}
            </Button>
        </>
    );

    return (
        <AppDialog
            open
            onClose={close}
            title={t`Help improve Worship Leader`}
            fullWidth
            maxWidth="sm"
            contentClassName="app-feedback-content"
            actions={actions}
        >
            {offline_attempt && !online ? (
                <Alert severity="warning" className="app-feedback-offline">
                    {t`You need to be online to send feedback.`}
                </Alert>
            ) : null}

            <Typography component="p" variant="body2" className="app-feedback-intro">
                {mode === 'auto'
                    ? t`You've been using the new Worship Leader for a little while. We'd love to hear what's working and what could be better.`
                    : t`We'd love to hear what's working and what could be better.`}
            </Typography>

            <div className="app-feedback-rating">
                <span className="app-feedback-rating-label">{t`How would you rate Worship Leader?`}</span>
                <StarRating value={rating} onChange={set_rating} className="rating-stars-large app-feedback-stars" disabled={submitting} />
            </div>

            <TextField
                label={t`Your feedback`}
                value={feedback}
                onChange={(event) => set_feedback(event.target.value)}
                multiline
                minRows={4}
                maxRows={8}
                fullWidth
                disabled={submitting}
                className="app-feedback-text-field"
            />

            <TextField
                label={t`Contact email (optional)`}
                helperText={t`Only if you'd like a reply`}
                type="email"
                value={email}
                onChange={(event) => set_email(event.target.value)}
                error={!email_valid}
                fullWidth
                disabled={submitting}
                className="app-feedback-text-field"
            />

            <Typography component="p" variant="caption" className="app-feedback-privacy">
                {t`We'll also include your app version, languages and device details to help us diagnose issues.`}
            </Typography>

            {error ? (
                <Alert severity="error" className="app-feedback-error">
                    {error}
                </Alert>
            ) : null}
        </AppDialog>
    );
}
