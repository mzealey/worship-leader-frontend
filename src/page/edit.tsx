import { t } from '@lingui/core/macro';
import { Alert, Button, Typography } from '@mui/material';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { AppDialog } from '../component/app-dialog';
import * as Icon from '../component/icons';
import { LockScreen } from '../component/lock-screen';
import { send_ui_notification } from '../component/notify';
import { AttributionsSection } from '../component/song-submission/attributions-section';
import { ContactSection } from '../component/song-submission/contact-section';
import { SubmissionErrorContact } from '../component/song-submission/error-contact';
import { FilesSection } from '../component/song-submission/files-section';
import { LanguageSection } from '../component/song-submission/language-section';
import { OtherInfoSection } from '../component/song-submission/other-info-section';
import { EditTypeChooser, SongContentSection } from '../component/song-submission/song-content-section';
import { TitleSection } from '../component/song-submission/title-section';
import { get_contact_email, is_valid_email, set_contact_email } from '../contact-email';
import { sorted_language_codes } from '../i18n';
import { useOnlineStatus } from '../online-status';
import type { Song } from '../song';
import { load_song_languages } from '../song-languages';
import { submit_song_submission, validate_upload_files } from '../song-submission';
import {
    ATTRIBUTION_TYPES,
    NEW_LANGUAGE_VALUE,
    validate_song_submission,
    type SongSubmissionAttribution,
    type SongSubmissionFormat,
} from '../song-submission-validation';
import { convert_to_elvanto, convert_to_pre } from '../songxml-util';

export { EditTypeChooser };

const ATTRIBUTION_TYPE_SET = new Set<string>(ATTRIBUTION_TYPES);

function convert_song_content(song: Song | undefined, format: SongSubmissionFormat): string {
    if (!song) return '';
    if (format === 'elvanto') return convert_to_elvanto(song.songxml);
    return convert_to_pre(song.songxml, format === 'opensong');
}

function initial_attributions(song: Song | undefined): SongSubmissionAttribution[] {
    const entries = (song?.info ?? [])
        .filter((item) => ATTRIBUTION_TYPE_SET.has(item.type) && item.value?.trim())
        .map((item) => ({ type: item.type, value: item.value }));
    return entries.length ? entries : [{ type: 'wordsandmusic', value: '' }];
}

function initial_other_info(song: Song | undefined): string {
    return (song?.info ?? [])
        .filter((item) => item.type === 'comment' && item.value?.trim())
        .map((item) => item.value)
        .join('\n');
}

interface PageEditTextareaProps {
    type: string;
    song?: Song;
    onClose?: () => void;
}

export const PageEditTextarea = ({ type, song, onClose }: PageEditTextareaProps) => {
    const navigate = useNavigate();
    const is_edit = type === 'edit';

    const [email, set_email] = useState(() => get_contact_email());
    const [title, set_title] = useState(() => song?.title ?? '');
    const [alternative_titles, set_alternative_titles] = useState<string[]>(() => [...(song?.alternative_titles ?? [])]);
    const [language_code, set_language_code] = useState(() => song?.lang ?? '');
    const [new_language_name, set_new_language_name] = useState('');
    const [languages, set_languages] = useState<string[]>([]);
    const [format, set_format] = useState<SongSubmissionFormat>('chords');
    const [content, set_content] = useState(() => convert_song_content(song, 'chords'));
    const [attributions, set_attributions] = useState<SongSubmissionAttribution[]>(() => initial_attributions(song));
    const [other_info, set_other_info] = useState(() => initial_other_info(song));
    const [upload_files, set_upload_files] = useState<File[]>([]);
    const [upload_error, set_upload_error] = useState<string | undefined>(undefined);
    const [video_links, set_video_links] = useState<string[]>([]);
    const [copyright_confirmed, set_copyright_confirmed] = useState(false);
    const [attempted, set_attempted] = useState(false);
    const [submitting, set_submitting] = useState(false);
    const [submit_failed, set_submit_failed] = useState(false);
    const [offline_attempt, set_offline_attempt] = useState(false);
    const online = useOnlineStatus();
    const error_summary_ref = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        let cancelled = false;

        const apply_languages = (langs: object) => {
            if (cancelled) return;
            set_languages(sorted_language_codes(Object.keys(langs)));
        };

        const cached = load_song_languages(true);
        if (cached) {
            apply_languages(cached);
        } else {
            const loading = load_song_languages();
            loading
                ?.then((langs) => apply_languages(langs))
                .catch(() => {
                    if (!cancelled) set_languages([]);
                });
        }

        return () => {
            cancelled = true;
        };
    }, []);

    const language_options = useMemo(() => {
        const codes = new Set(languages);
        if (song?.lang) codes.add(song.lang);
        return sorted_language_codes(Array.from(codes));
    }, [languages, song]);

    const validation = useMemo(
        () =>
            validate_song_submission({
                email,
                title,
                alternative_titles,
                language_code,
                new_language_name: language_code === NEW_LANGUAGE_VALUE ? new_language_name : '',
                format,
                content,
                attributions,
                other_info,
                video_links,
                upload_count: upload_files.length,
                copyright_confirmed,
            }),
        [
            email,
            title,
            alternative_titles,
            language_code,
            new_language_name,
            format,
            content,
            attributions,
            other_info,
            video_links,
            upload_files.length,
            copyright_confirmed,
        ],
    );

    const all_errors = useMemo(() => {
        const fields = [
            validation.email,
            validation.title,
            validation.alternative_titles,
            validation.language,
            validation.content,
            validation.attributions,
            validation.video_links,
            validation.uploads,
        ];
        return Array.from(new Set(fields.flatMap((field) => field.errors)));
    }, [validation]);

    const show_validation_errors = attempted && validation.has_errors;
    const show_offline_error = offline_attempt && !online;

    useEffect(() => {
        if (online) set_offline_attempt(false);
    }, [online]);

    useEffect(() => {
        if (!show_offline_error && !show_validation_errors && !submit_failed) return;
        const summary = error_summary_ref.current;
        if (!summary) return;
        summary.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
        summary.focus?.({ preventScroll: true });
    }, [show_offline_error, show_validation_errors, submit_failed]);

    const handle_close = useCallback(() => {
        if (onClose) onClose();
        else navigate(-1);
    }, [onClose, navigate]);

    const handle_format_change = (new_format: SongSubmissionFormat) => {
        set_format(new_format);
        if (is_edit) set_content(convert_song_content(song, new_format));
    };

    const handle_add_files = (selected: File[]) => {
        const result = validate_upload_files(selected, upload_files);
        if (result.accepted.length) set_upload_files([...upload_files, ...result.accepted]);
        set_upload_error(result.errors.length ? result.errors.join(' ') : undefined);
    };

    const handle_submit = async (event?: React.FormEvent | React.MouseEvent) => {
        event?.preventDefault();
        set_attempted(true);
        set_submit_failed(false);
        set_offline_attempt(false);

        if (!online) {
            set_offline_attempt(true);
            return;
        }
        if (validation.has_errors || submitting) return;

        set_submitting(true);
        set_contact_email(email);

        try {
            await submit_song_submission({
                song_id: is_edit ? song?.id : undefined,
                email,
                title,
                alternative_titles,
                language_code: language_code === NEW_LANGUAGE_VALUE ? undefined : language_code,
                new_language_name: language_code === NEW_LANGUAGE_VALUE ? new_language_name : undefined,
                format,
                content,
                attributions,
                other_info,
                files: upload_files,
                video_links,
                copyright_confirmed,
            });
            send_ui_notification({ message: t`Thanks! Your song has been submitted, please wait a day or two for it to be added to the database.` });
            handle_close();
        } catch (err) {
            console.error('Failed to submit song', err);
            set_submit_failed(true);
        } finally {
            set_submitting(false);
        }
    };

    return (
        <>
            <AppDialog
                open
                onClose={handle_close}
                fullWidth
                maxWidth="md"
                title={is_edit ? t`Correct Song` : t`Submit New Song`}
                contentClassName="edit-dialog-content"
                actions={
                    <Button onClick={(event) => void handle_submit(event)} color="primary" variant="contained" startIcon={<Icon.Upload />}>
                        {t`Upload Song`}
                    </Button>
                }
            >
                <form className="edit-form submission-form" onSubmit={(event) => void handle_submit(event)} noValidate>
                    <div ref={error_summary_ref} tabIndex={-1} className="submission-error-summary">
                        {show_offline_error ? <Alert severity="warning">{t`You need to be online to submit a song.`}</Alert> : null}
                        {submit_failed ? (
                            <Alert severity="error" onClose={() => set_submit_failed(false)}>
                                {t`Could not submit your song - are you connected to the internet?`}
                            </Alert>
                        ) : null}
                        {show_validation_errors ? (
                            <Alert severity="error">
                                <Typography component="p" variant="body2" className="submission-error-title">
                                    {t`Please fix the following before uploading`}
                                </Typography>
                                <ul className="submission-error-list">
                                    {all_errors.map((message) => (
                                        <li key={message}>{message}</li>
                                    ))}
                                </ul>
                            </Alert>
                        ) : null}
                        {show_offline_error || submit_failed || show_validation_errors ? <SubmissionErrorContact /> : null}
                    </div>

                    <ContactSection
                        email={email}
                        onEmailChange={set_email}
                        onEmailBlur={() => {
                            if (is_valid_email(email)) set_contact_email(email);
                        }}
                        validation={validation.email}
                        showErrors={attempted}
                    />

                    <hr className="submission-divider" />

                    <TitleSection
                        title={title}
                        onTitleChange={set_title}
                        alternative_titles={alternative_titles}
                        onAlternativeTitleChange={(index, value) =>
                            set_alternative_titles((current) => current.map((title, i) => (i === index ? value : title)))
                        }
                        onAddAlternativeTitle={() => set_alternative_titles((current) => [...current, ''])}
                        onRemoveAlternativeTitle={(index) => set_alternative_titles((current) => current.filter((_, i) => i !== index))}
                        validation={{ title: validation.title, alternative_titles: validation.alternative_titles }}
                        showErrors={attempted}
                    />

                    <hr className="submission-divider" />

                    <LanguageSection
                        languages={language_options}
                        language={language_code}
                        onLanguageChange={set_language_code}
                        new_language_name={new_language_name}
                        onNewLanguageNameChange={set_new_language_name}
                        validation={validation.language}
                        showErrors={attempted}
                    />

                    <hr className="submission-divider" />

                    <SongContentSection
                        format={format}
                        onFormatChange={handle_format_change}
                        content={content}
                        onContentChange={set_content}
                        validation={validation.content}
                        showErrors={attempted}
                    />

                    <hr className="submission-divider" />

                    <AttributionsSection
                        attributions={attributions}
                        onAttributionChange={(index, attribution) =>
                            set_attributions((current) => current.map((item, i) => (i === index ? attribution : item)))
                        }
                        onAddAttribution={() => set_attributions((current) => [...current, { type: 'wordsandmusic', value: '' }])}
                        onRemoveAttribution={(index) => set_attributions((current) => current.filter((_, i) => i !== index))}
                        validation={validation.attributions}
                        showErrors={attempted}
                    />

                    <hr className="submission-divider" />

                    <FilesSection
                        files={upload_files}
                        onAddFiles={handle_add_files}
                        onRemoveFile={(index) => {
                            const next_files = upload_files.filter((_, i) => i !== index);
                            set_upload_files(next_files);
                            set_upload_error(undefined);
                            if (!next_files.length) set_copyright_confirmed(false);
                        }}
                        fileError={upload_error}
                        video_links={video_links}
                        onAddVideoLink={() => set_video_links((current) => [...current, ''])}
                        onVideoLinkChange={(index, url) => set_video_links((current) => current.map((item, i) => (i === index ? url : item)))}
                        onRemoveVideoLink={(index) => set_video_links((current) => current.filter((_, i) => i !== index))}
                        copyrightConfirmed={copyright_confirmed}
                        onCopyrightChange={set_copyright_confirmed}
                        uploadsValidation={validation.uploads}
                        videoLinksValidation={validation.video_links}
                        showErrors={attempted}
                    />

                    <hr className="submission-divider" />

                    <OtherInfoSection value={other_info} onChange={set_other_info} />
                </form>
            </AppDialog>
            {submitting ? <LockScreen /> : null}
        </>
    );
};
