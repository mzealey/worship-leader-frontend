import { t } from '@lingui/core/macro';
import { Alert, Button, IconButton, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import clsx from 'clsx';
import { useEffect, useRef } from 'react';
import { ThinPage } from '../component/basic';
import * as Icon from '../component/icons';
import { TopBar } from '../component/top-bar';
import { TunerGauge } from '../component/tuner-gauge';
import { get_tuner_instrument, midi_to_note_name, TUNER_A4_MAX, TUNER_A4_MIN, TUNER_INSTRUMENTS, type TunerInstrumentId } from '../tuner';
import { useMicrophonePermission, useTuner, type TunerErrorCode } from '../tuner-audio';
import { useTunerStore } from '../tuner-store';

function error_message(code: TunerErrorCode | undefined): string {
    switch (code) {
        case 'unsupported':
            return t`The tuner needs a browser with microphone and audio support.`;
        case 'permission':
            return t`Microphone access was denied. Allow microphone access in your browser or device settings and try again.`;
        case 'not_found':
            return t`No microphone was found on this device.`;
        case 'busy':
            return t`The microphone is already in use by another app.`;
        default:
            return t`Could not start the microphone. Please try again.`;
    }
}

export const PageTuner = () => {
    const instrument_id = useTunerStore((state) => state.instrument);
    const a4 = useTunerStore((state) => state.a4);
    const set_instrument = useTunerStore((state) => state.set_instrument);
    const set_a4 = useTunerStore((state) => state.set_a4);
    const instrument = get_tuner_instrument(instrument_id);
    const { status, error, reading, start, stop } = useTuner(instrument, a4);
    const permission = useMicrophonePermission();

    const auto_started_ref = useRef(false);
    const paused_ref = useRef(false);

    useEffect(() => {
        if (auto_started_ref.current) return;
        auto_started_ref.current = true;
        if (!document.hidden) void start();
    }, [start]);

    // Stop recording as soon as the tab/page is hidden (so the browser's
    // recording indicator disappears) and pick it up again when it returns.
    useEffect(() => {
        const on_visibility_change = () => {
            if (document.hidden) {
                stop();
            } else if (!paused_ref.current) {
                void start();
            }
        };
        document.addEventListener('visibilitychange', on_visibility_change);
        return () => document.removeEventListener('visibilitychange', on_visibility_change);
    }, [start, stop]);

    const resume_tuner = () => {
        paused_ref.current = false;
        void start();
    };

    const pause_tuner = () => {
        paused_ref.current = true;
        stop();
    };

    const is_listening = status === 'listening';
    const is_requesting = status === 'requesting';
    const is_active = is_listening || is_requesting;
    const show_start_button = status === 'error' && error !== 'unsupported';
    const show_permission_alert =
        permission !== 'granted' &&
        status !== 'listening' &&
        status !== 'error' &&
        (permission === 'prompt' || permission === 'denied' || status === 'requesting');
    const show_toggle_button = !show_permission_alert && status !== 'error';
    const permission_message =
        permission === 'denied'
            ? t`Microphone access was denied. Allow microphone access in your browser or device settings and try again.`
            : t`Waiting for microphone permission...`;

    const instrument_labels: Record<TunerInstrumentId, string> = {
        chromatic: t`Chromatic`,
        guitar: t`Guitar`,
        bass: t`Bass`,
        ukulele: t`Ukulele`,
        violin: t`Violin`,
    };

    const select_instrument = (_event: React.SyntheticEvent, value: TunerInstrumentId | null) => {
        if (value) set_instrument(value);
    };

    const change_a4 = (delta: number) => set_a4(a4 + delta);

    const cents = reading?.cents;
    const rounded_cents = cents === undefined ? 0 : Math.round(cents);
    const cents_text = rounded_cents > 0 ? `+${rounded_cents}` : `${rounded_cents}`;
    const hint = reading
        ? reading.in_tune
            ? t`In tune`
            : cents !== undefined && cents < 0
              ? t`Tune up`
              : t`Tune down`
        : is_listening
          ? t`Play a single note`
          : undefined;

    return (
        <ThinPage>
            <div className="tuner-page" data-help-target="tuner">
                <TopBar title={t`Tuner`} />

                <div className="tuner-content">
                    <div className="tuner-card">
                        <div className="tuner-field">
                            <span className="tuner-field-label">{t`Instrument`}</span>
                            <ToggleButtonGroup
                                exclusive
                                size="small"
                                value={instrument_id}
                                onChange={select_instrument}
                                className="tuner-instruments"
                                aria-label={t`Instrument`}
                            >
                                {TUNER_INSTRUMENTS.map((item) => (
                                    <ToggleButton key={item.id} value={item.id} className="tuner-instrument">
                                        {instrument_labels[item.id]}
                                    </ToggleButton>
                                ))}
                            </ToggleButtonGroup>
                        </div>

                        {show_permission_alert ? (
                            <Alert severity="warning" className="tuner-error tuner-permission">
                                {permission_message}
                            </Alert>
                        ) : null}

                        <div className="tuner-stage">
                            <TunerGauge cents={cents} active={is_listening} in_tune={!!reading?.in_tune} />

                            <div className="tuner-readout">
                                <span className={clsx('tuner-note', !reading && 'placeholder')}>{reading ? reading.note : '—'}</span>
                                <span className="tuner-frequency">{reading ? `${reading.frequency.toFixed(1)} Hz` : '\u00a0'}</span>
                            </div>

                            <div
                                className={clsx(
                                    'tuner-hint',
                                    !hint && 'placeholder',
                                    is_listening && !reading && 'listening',
                                    reading?.in_tune && 'in-tune',
                                    reading && !reading.in_tune && (cents ?? 0) < 0 && 'flat',
                                    reading && !reading.in_tune && (cents ?? 0) >= 0 && 'sharp',
                                )}
                            >
                                {hint && reading && !reading.in_tune ? (
                                    (cents ?? 0) < 0 ? (
                                        <Icon.ScrollUp className="tuner-hint-icon" />
                                    ) : (
                                        <Icon.ScrollDown className="tuner-hint-icon" />
                                    )
                                ) : null}
                                {hint ? <span>{hint}</span> : null}
                            </div>

                            {reading ? <div className="tuner-cents">{t`${cents_text} cents`}</div> : <div className="tuner-cents placeholder">&nbsp;</div>}
                        </div>

                        {instrument.strings.length > 0 ? (
                            <div className="tuner-strings" role="list">
                                {instrument.strings.map((midi, index) => {
                                    const active = reading?.string_index === index;
                                    const in_tune = active && !!reading?.in_tune;
                                    return (
                                        <div
                                            key={`${instrument.id}-${index}`}
                                            role="listitem"
                                            className={clsx('tuner-string', active && 'active', in_tune && 'in-tune')}
                                        >
                                            {midi_to_note_name(midi)}
                                        </div>
                                    );
                                })}
                            </div>
                        ) : null}

                        <div className="tuner-reference">
                            <span className="tuner-reference-label">{t`Reference pitch`}</span>
                            <div className="tuner-reference-controls">
                                <IconButton
                                    size="small"
                                    onClick={() => change_a4(-1)}
                                    disabled={a4 <= TUNER_A4_MIN}
                                    aria-label={t`Decrease reference pitch`}
                                    title={t`Decrease reference pitch`}
                                >
                                    <Icon.Remove />
                                </IconButton>
                                <span className="tuner-reference-value">A4 = {a4} Hz</span>
                                <IconButton
                                    size="small"
                                    onClick={() => change_a4(1)}
                                    disabled={a4 >= TUNER_A4_MAX}
                                    aria-label={t`Increase reference pitch`}
                                    title={t`Increase reference pitch`}
                                >
                                    <Icon.Add />
                                </IconButton>
                            </div>
                        </div>

                        {status === 'error' ? (
                            <Alert severity="warning" className="tuner-error">
                                {error_message(error)}
                            </Alert>
                        ) : null}

                        {show_start_button ? (
                            <Button
                                variant="contained"
                                color="primary"
                                size="large"
                                fullWidth
                                className="tuner-toggle"
                                onClick={resume_tuner}
                                startIcon={<Icon.Microphone />}
                            >
                                {t`Start tuner`}
                            </Button>
                        ) : show_toggle_button ? (
                            <Button
                                variant={is_active ? 'outlined' : 'contained'}
                                color="primary"
                                size="large"
                                fullWidth
                                className="tuner-toggle"
                                onClick={is_active ? pause_tuner : resume_tuner}
                                startIcon={is_active ? <Icon.Pause /> : <Icon.Play />}
                            >
                                {is_active ? t`Pause tuner` : t`Resume tuner`}
                            </Button>
                        ) : null}
                    </div>

                    <Typography className="tuner-help" variant="body2">
                        {t`Hold your instrument close to the microphone and pluck one string at a time. For the best results, keep the room quiet.`}
                    </Typography>
                </div>
            </div>
        </ThinPage>
    );
};
