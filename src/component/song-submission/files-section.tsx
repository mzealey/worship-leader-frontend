import { t } from '@lingui/core/macro';
import { Button, Checkbox, FormControlLabel, IconButton, TextField, Typography } from '@mui/material';
import { useEffect, useRef, useState } from 'react';
import { ACCEPTED_UPLOAD_EXTENSIONS } from '../../song-submission';
import type { FieldValidation } from '../../song-submission-validation';
import * as Icon from '../icons';
import { SubmissionErrorContact } from './error-contact';
import { ValidationMessages } from './section';

interface FilesSectionProps {
    files: File[];
    onAddFiles: (files: File[]) => void;
    onRemoveFile: (index: number) => void;
    fileError?: string;
    video_links: string[];
    onAddVideoLink: () => void;
    onVideoLinkChange: (index: number, url: string) => void;
    onRemoveVideoLink: (index: number) => void;
    copyrightConfirmed: boolean;
    onCopyrightChange: (confirmed: boolean) => void;
    uploadsValidation: FieldValidation;
    videoLinksValidation: FieldValidation;
    showErrors: boolean;
}

function format_file_size(bytes: number): string {
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${bytes} B`;
}

const ACCEPT_ATTRIBUTE = ACCEPTED_UPLOAD_EXTENSIONS.map((extension) => `.${extension}`).join(',');

function has_dragged_files(event: DragEvent): boolean {
    return Array.from(event.dataTransfer?.types ?? []).includes('Files');
}

export function FilesSection({
    files,
    onAddFiles,
    onRemoveFile,
    fileError,
    video_links,
    onAddVideoLink,
    onVideoLinkChange,
    onRemoveVideoLink,
    copyrightConfirmed,
    onCopyrightChange,
    uploadsValidation,
    videoLinksValidation,
    showErrors,
}: FilesSectionProps) {
    const file_input_ref = useRef<HTMLInputElement | null>(null);
    const add_files_ref = useRef(onAddFiles);
    const [drag_active, set_drag_active] = useState(false);

    useEffect(() => {
        add_files_ref.current = onAddFiles;
    }, [onAddFiles]);

    useEffect(() => {
        const on_drag = (event: DragEvent) => {
            if (!has_dragged_files(event)) return;
            event.preventDefault();
            if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
            set_drag_active(true);
        };
        const on_drag_leave = (event: DragEvent) => {
            if (!has_dragged_files(event)) return;
            if (event.relatedTarget === null) set_drag_active(false);
        };
        const on_drop = (event: DragEvent) => {
            if (!has_dragged_files(event)) return;
            event.preventDefault();
            set_drag_active(false);
            const dropped = Array.from(event.dataTransfer?.files ?? []);
            if (dropped.length) add_files_ref.current(dropped);
        };

        window.addEventListener('dragenter', on_drag);
        window.addEventListener('dragover', on_drag);
        window.addEventListener('dragleave', on_drag_leave);
        window.addEventListener('drop', on_drop);
        return () => {
            window.removeEventListener('dragenter', on_drag);
            window.removeEventListener('dragover', on_drag);
            window.removeEventListener('dragleave', on_drag_leave);
            window.removeEventListener('drop', on_drop);
        };
    }, []);

    const on_file_input = (event: React.ChangeEvent<HTMLInputElement>) => {
        const selected = Array.from(event.target.files ?? []);
        event.target.value = '';
        if (selected.length) onAddFiles(selected);
    };

    return (
        <div className="submission-section">
            <div className="submission-field">
                <span className="edit-field-label">{t`Video links`}</span>
                {video_links.map((url, index) => (
                    <div className="submission-row" key={index}>
                        <TextField
                            label={t`Video link`}
                            value={url}
                            onChange={(event) => onVideoLinkChange(index, event.target.value)}
                            placeholder="https://www.youtube.com/watch?v=..."
                            fullWidth
                            size="small"
                        />
                        <IconButton aria-label={t`Remove video link`} title={t`Remove video link`} onClick={() => onRemoveVideoLink(index)} color="error">
                            <Icon.Delete />
                        </IconButton>
                    </div>
                ))}
                <ValidationMessages validation={videoLinksValidation} showErrors={showErrors} />
                <div>
                    <Button variant="text" size="small" startIcon={<Icon.Add />} onClick={onAddVideoLink}>
                        {t`Add video link`}
                    </Button>
                </div>
            </div>

            <div className="submission-field">
                <span className="edit-field-label">{t`Files`}</span>
                <input
                    ref={file_input_ref}
                    id="song-files"
                    type="file"
                    accept={ACCEPT_ATTRIBUTE}
                    multiple
                    className="submission-file-input"
                    aria-label={t`Add files`}
                    onChange={on_file_input}
                />
                <div className="submission-mp3-actions">
                    <Button variant="outlined" startIcon={<Icon.Upload />} onClick={() => file_input_ref.current?.click()}>
                        {t`Add files`}
                    </Button>
                    <Typography component="span" variant="caption" className="submission-mp3-hint">
                        {t`Audio, MuseScore and MusicXML files. Up to 20 files, 50 MB each.`}
                    </Typography>
                </div>

                {fileError ? (
                    <>
                        <Typography component="p" variant="caption" color="error" className="submission-message submission-message-error">
                            {fileError}
                        </Typography>
                        <SubmissionErrorContact />
                    </>
                ) : null}

                {files.length ? (
                    <ul className="submission-mp3-list">
                        {files.map((file, index) => (
                            <li key={`${file.name}-${file.size}-${file.lastModified}`} className="submission-mp3-item">
                                <span className="submission-mp3-name">{file.name}</span>
                                <span className="submission-mp3-size">{format_file_size(file.size)}</span>
                                <IconButton
                                    aria-label={`${t`Remove`} ${file.name}`}
                                    title={t`Remove`}
                                    size="small"
                                    color="error"
                                    onClick={() => onRemoveFile(index)}
                                >
                                    <Icon.Delete />
                                </IconButton>
                            </li>
                        ))}
                    </ul>
                ) : null}
            </div>

            <div className="submission-media-warning-block">
                <Typography component="p" variant="caption" className="submission-media-warning">
                    {t`Only upload files that you created yourself or have copyright permission to share.`}
                </Typography>
                {files.length ? (
                    <>
                        <ValidationMessages validation={uploadsValidation} showErrors={showErrors} />
                        <FormControlLabel
                            className="submission-copyright-confirm"
                            control={<Checkbox checked={copyrightConfirmed} onChange={(event) => onCopyrightChange(event.target.checked)} />}
                            label={t`I created these files or have copyright permission to upload them`}
                        />
                    </>
                ) : null}
            </div>

            {drag_active ? (
                <div className="submission-drop-overlay" role="status">
                    <Icon.Upload />
                    <span>{t`Drop files to add them`}</span>
                </div>
            ) : null}
        </div>
    );
}
