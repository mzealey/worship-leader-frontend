import { t } from '@lingui/core/macro';
import { Button, FormControl, FormLabel, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import clsx from 'clsx';
import { useEffect, useRef, useState } from 'react';
import { useAppLang } from '../../i18n';
import type { FieldValidation, SongSubmissionFormat } from '../../song-submission-validation';
import { convert_to_elvanto, convert_to_pre } from '../../songxml-util';
import * as Icon from '../icons';
import { presentation_preview_song } from '../presentation-preview-songs';
import { ValidationMessages } from './section';

interface EditTypeChooserProps {
    format: string;
    onChange: (format: string) => void;
    elvanto?: number;
}

export const EditTypeChooser = ({ format, onChange, elvanto }: EditTypeChooserProps) => {
    return (
        <FormControl component="fieldset" className="edit-type-chooser">
            <FormLabel component="legend">{t`Format`}</FormLabel>
            <ToggleButtonGroup fullWidth value={format} exclusive onChange={(_e, value) => value && onChange(value)}>
                <ToggleButton value="chords">{t`Chords`}</ToggleButton>
                <ToggleButton value="opensong">{t`Opensong`}</ToggleButton>
                {elvanto ? <ToggleButton value="elvanto">{t`Elvanto`}</ToggleButton> : null}
            </ToggleButtonGroup>
        </FormControl>
    );
};

const FORMAT_HELP: Record<SongSubmissionFormat, string> = {
    chords: t`Put chords on the line above the lyrics, spaced over the word where they change. Blank lines separate sections; indent a block by two spaces to make a chorus. Dashes (-) and underscores (_) fill space for alignment and are ignored. Wrap a line in // to repeat it twice; /// repeats it three times, and more slashes repeat more.`,
    opensong: t`Start sections with [V1] for verse, [C1] for chorus, [B1] for bridge and [P1] for pre-chorus. Put chords on a line starting with . above the lyric line, which starts with a space. Underscores (_) and extra spaces are ignored. Wrap a line in // to repeat it twice; /// repeats it three times, and more slashes repeat more.`,
    elvanto: t`Start sections with [Verse 1], [Chorus], [Bridge] or [Prechorus]; other headings are treated as verses. Chords go inline in square brackets just before the syllable, e.g. [G]Amazing grace. Underscores (_) and extra spaces are ignored. Wrap a line in // to repeat it twice; /// repeats it three times, and more slashes repeat more.`,
};

interface SongContentSectionProps {
    format: SongSubmissionFormat;
    onFormatChange: (format: SongSubmissionFormat) => void;
    content: string;
    onContentChange: (content: string) => void;
    validation: FieldValidation;
    showErrors: boolean;
}

export function SongContentSection({ format, onFormatChange, content, onContentChange, validation, showErrors }: SongContentSectionProps) {
    const { appLang } = useAppLang();
    const [show_example, set_show_example] = useState(false);
    const textarea_ref = useRef<HTMLTextAreaElement | null>(null);
    const has_error = showErrors && validation.errors.length > 0;
    const preview = presentation_preview_song(appLang);
    const example = format === 'elvanto' ? convert_to_elvanto(preview.songxml) : convert_to_pre(preview.songxml, format === 'opensong');

    useEffect(() => {
        const textarea = textarea_ref.current;
        if (!textarea) return;
        textarea.style.height = 'auto';
        textarea.style.height = `${textarea.scrollHeight}px`;
    }, [content]);

    return (
        <div className="submission-section">
            <Typography component="h2" variant="subtitle1" className="submission-content-heading">
                {t`Lyrics and Chords`}
            </Typography>
            <EditTypeChooser format={format} onChange={(value) => onFormatChange(value as SongSubmissionFormat)} elvanto={1} />
            <div className="submission-format-help-toggle">
                <Button
                    variant="text"
                    size="small"
                    startIcon={<Icon.Help />}
                    onClick={() => set_show_example((visible) => !visible)}
                    aria-expanded={show_example}
                >
                    {show_example ? t`Hide format help guide` : t`Show format help guide`}
                </Button>
            </div>
            {show_example ? (
                <>
                    <Typography component="p" variant="caption" className="submission-format-help">
                        {FORMAT_HELP[format]}
                    </Typography>
                    <pre className="submission-format-example" dir="ltr">
                        {example}
                    </pre>
                </>
            ) : null}
            <div className="submission-field">
                <div className={clsx('edit-content', has_error && 'edit-content-error')}>
                    <textarea
                        ref={textarea_ref}
                        id="song-content"
                        className="edit-textarea"
                        value={content}
                        onChange={(event) => onContentChange(event.target.value)}
                        aria-label={t`Lyrics and Chords`}
                        aria-invalid={has_error}
                        placeholder={t`Paste or type the lyrics and chords here`}
                        spellCheck={false}
                        rows={10}
                    />
                </div>
                <ValidationMessages validation={validation} showErrors={showErrors} />
            </div>
        </div>
    );
}
