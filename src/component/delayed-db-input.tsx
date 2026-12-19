import type { InputProps } from '@mui/material';
import { IconButton, Input, InputAdornment } from '@mui/material';
import type { ChangeEvent, ClipboardEvent, ComponentType, FocusEvent, KeyboardEvent, ReactNode, Ref } from 'react';
import { useEffect, useRef, useState } from 'react';
import { DB_AVAILABLE } from '../db';
import { useTranslation } from '../langpack';
import * as Icon from './icons';

interface SearchInputProps extends Omit<InputProps, 'onChange'> {
    onChange: (_e: ChangeEvent<HTMLInputElement> | { target: { value: string } }) => void | boolean;
    endAdornment?: ReactNode;
    value?: string;
}

export const SearchInput = ({ onChange, endAdornment, value, ...props }: SearchInputProps) => {
    const [curValue, setCurValue] = useState(value || '');
    const inputRef = useRef<HTMLInputElement | null>(null);
    const { t } = useTranslation();

    useEffect(() => {
        if (value !== undefined) {
            setCurValue(value || '');
        }
    }, [value]);

    const clearSearch = () => {
        setCurValue('');
        onChange({ target: { value: '' } });

        if (inputRef.current) {
            inputRef.current.focus();
        }
    };

    const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
        const handled = onChange(e);
        if (handled === true) {
            // The immediate handler consumed the input. Reset to the parent value
            // (which may have changed, e.g. to i123, and will sync via the effect).
            setCurValue(value ?? '');
        } else {
            setCurValue(e.target.value);
        }
    };

    return (
        <Input
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck="false"
            {...props}
            inputRef={inputRef}
            value={curValue}
            endAdornment={
                <InputAdornment position="end">
                    {curValue.length > 0 && (
                        <IconButton onClick={clearSearch} title={t('clear_text')} size="small">
                            <Icon.Clear />
                        </IconButton>
                    )}
                    {endAdornment}
                </InputAdornment>
            }
            onChange={handleChange}
        />
    );
};

interface DelayedDBInputProps extends Omit<InputProps, 'onChange'> {
    immediateOnChange?: (_input: string) => boolean;
    onChange: (_input: string) => void;
    inputRef?: Ref<HTMLInputElement>;
    input?: ComponentType<SearchInputProps>;
    value?: string;
}

export const DelayedDBInput = ({ immediateOnChange, onChange, inputRef, input: _input, ...props }: DelayedDBInputProps) => {
    const timerRef = useRef<number | undefined>(undefined);

    useEffect(() => {
        return () => {
            if (timerRef.current) {
                clearTimeout(timerRef.current);
            }
        };
    }, []);

    const updated = (inputValue = '', immediate?: boolean): boolean => {
        if (timerRef.current) {
            clearTimeout(timerRef.current);
        }

        if (immediateOnChange && immediateOnChange(inputValue)) {
            return true;
        }

        if (immediate || inputValue === '') {
            // probably triggered from clicking the x button - search straight away
            onChange(inputValue);
        } else {
            let search_timeout = 0;
            DB_AVAILABLE.then((db) => {
                search_timeout = db.ideal_debounce();
            });
            if (search_timeout < 250) {
                search_timeout = 250;
            } else if (search_timeout > 1000) {
                search_timeout = 1000;
            }

            timerRef.current = window.setTimeout(() => onChange(inputValue), search_timeout);
        }
        return false;
    };

    const InputComponent = _input || SearchInput;
    const refProps = inputRef ? { ref: inputRef } : {};

    return (
        <InputComponent
            {...props}
            {...refProps}
            onChange={(e: ChangeEvent<HTMLInputElement> | { target: { value: string } }) => updated(e.target.value)}
            onKeyUp={(e: KeyboardEvent<HTMLInputElement>) => updated(e.currentTarget.value)}
            onPaste={(e: ClipboardEvent<HTMLInputElement>) => updated(e.currentTarget.value)}
            onBlur={(e: FocusEvent<HTMLInputElement>) => updated(e.currentTarget.value, true)}
        />
    );
};
