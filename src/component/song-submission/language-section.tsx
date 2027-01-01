import { t } from '@lingui/core/macro';
import { FormControl, InputLabel, NativeSelect, TextField } from '@mui/material';
import { lang_name } from '../../i18n';
import { NEW_LANGUAGE_VALUE, type FieldValidation } from '../../song-submission-validation';
import { ValidationMessages } from './section';

interface LanguageSectionProps {
    languages: string[];
    language: string;
    onLanguageChange: (language: string) => void;
    new_language_name: string;
    onNewLanguageNameChange: (name: string) => void;
    validation: FieldValidation;
    showErrors: boolean;
}

export function LanguageSection({
    languages,
    language,
    onLanguageChange,
    new_language_name,
    onNewLanguageNameChange,
    validation,
    showErrors,
}: LanguageSectionProps) {
    const is_new_language = language === NEW_LANGUAGE_VALUE;
    const language_error = showErrors && !is_new_language && validation.errors.length > 0;
    const new_language_error = showErrors && validation.errors.length > 0;

    return (
        <div className="submission-field">
            <FormControl fullWidth error={language_error}>
                <InputLabel htmlFor="song-language" variant="standard">
                    {t`Language`}
                </InputLabel>
                <NativeSelect
                    id="song-language"
                    value={language}
                    onChange={(event) => onLanguageChange(event.target.value)}
                    inputProps={{ 'aria-label': t`Language`, 'aria-invalid': language_error }}
                    className="submission-language-select"
                >
                    <option value="">{t`Select a language`}</option>
                    {languages.map((code) => (
                        <option key={code} value={code}>
                            {lang_name(code)}
                        </option>
                    ))}
                    <option value={NEW_LANGUAGE_VALUE}>{t`New language...`}</option>
                </NativeSelect>
            </FormControl>
            {!languages.length ? (
                <p className="submission-language-empty-hint">
                    {t`Could not load the existing language list. Choose "New language..." and type the language name.`}
                </p>
            ) : null}

            {is_new_language ? (
                <div className="submission-field">
                    <TextField
                        label={t`New language name`}
                        value={new_language_name}
                        onChange={(event) => onNewLanguageNameChange(event.target.value)}
                        required
                        fullWidth
                        error={new_language_error}
                        aria-invalid={new_language_error}
                    />
                    <ValidationMessages validation={validation} showErrors={showErrors} />
                </div>
            ) : (
                <ValidationMessages validation={validation} showErrors={showErrors} />
            )}
        </div>
    );
}
