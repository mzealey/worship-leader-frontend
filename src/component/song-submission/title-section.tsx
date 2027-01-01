import { t } from '@lingui/core/macro';
import { Button, IconButton, TextField } from '@mui/material';
import type { FieldValidation } from '../../song-submission-validation';
import * as Icon from '../icons';
import { ValidationMessages } from './section';

interface TitleSectionProps {
    title: string;
    onTitleChange: (title: string) => void;
    alternative_titles: string[];
    onAlternativeTitleChange: (index: number, title: string) => void;
    onAddAlternativeTitle: () => void;
    onRemoveAlternativeTitle: (index: number) => void;
    validation: { title: FieldValidation; alternative_titles: FieldValidation };
    showErrors: boolean;
}

export function TitleSection({
    title,
    onTitleChange,
    alternative_titles,
    onAlternativeTitleChange,
    onAddAlternativeTitle,
    onRemoveAlternativeTitle,
    validation,
    showErrors,
}: TitleSectionProps) {
    const title_error = showErrors && validation.title.errors.length > 0;

    return (
        <div className="submission-section">
            <div className="submission-field">
                <TextField
                    label={t`Title`}
                    value={title}
                    onChange={(event) => onTitleChange(event.target.value)}
                    required
                    fullWidth
                    error={title_error}
                    aria-invalid={title_error}
                />
                <ValidationMessages validation={validation.title} showErrors={showErrors} />
            </div>

            <div className="submission-field">
                {alternative_titles.map((alt_title, index) => (
                    <div className="submission-row submission-alt-title-row" key={index}>
                        <TextField
                            label={t`Alternative title`}
                            value={alt_title}
                            onChange={(event) => onAlternativeTitleChange(index, event.target.value)}
                            fullWidth
                            size="small"
                        />
                        <IconButton
                            aria-label={t`Remove alternative title`}
                            title={t`Remove alternative title`}
                            onClick={() => onRemoveAlternativeTitle(index)}
                            color="error"
                        >
                            <Icon.Delete />
                        </IconButton>
                    </div>
                ))}
                <div>
                    <Button variant="text" size="small" startIcon={<Icon.Add />} onClick={onAddAlternativeTitle}>
                        {t`Add alternative title`}
                    </Button>
                </div>
                <ValidationMessages validation={validation.alternative_titles} showErrors={showErrors} />
            </div>
        </div>
    );
}
