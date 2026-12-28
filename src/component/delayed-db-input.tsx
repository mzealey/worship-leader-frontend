import { t } from '@lingui/core/macro';
import type { InputProps } from '@mui/material';
import { IconButton, Input, InputAdornment } from '@mui/material';
import type { ChangeEvent, ClipboardEvent, ComponentType, FocusEvent, KeyboardEvent, ReactNode, Ref } from 'react';
import { useEffect, useRef, useState } from 'react';
import { DB_AVAILABLE } from '../db';

import * as Icon from './icons';

interface SearchInputProps extends Omit<InputProps, 'onChange'> {
    onChange: (_e: ChangeEvent<HTMLInputElement> | { target: { value: string } }) => void | boolean;
    endAdornment?: ReactNode;
    value?: string;
}

export const SearchInput = ({ onChange, endAdornment, value, ...props }: SearchInputProps) => {
    const [curValue, setCurValue] = useState(value || '');
    const inputRef = useRef<HTMLInputElement | null>(null);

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
            // Preact does not restore a controlled input's DOM value when the state
            // value is unchanged (e.g. clearing back to ''), so update it directly.
            const next_value = value ?? '';
            setCurValue(next_value);
            if (inputRef.current) inputRef.current.value = next_value;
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
                        <IconButton onClick={clearSearch} title={t`Clear text`} aria-label={t`Clear text`} size="small">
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
    const pending_ref = useRef({ value: 0 });

    useEffect(() => {
        return () => {
            // Invalidate any in-flight DB_AVAILABLE lookup when unmounting.
            // eslint-disable-next-line react-hooks/exhaustive-deps
            pending_ref.current.value++;
            if (timerRef.current) {
                clearTimeout(timerRef.current);
            }
        };
    }, []);

    const updated = (inputValue = '', immediate?: boolean): boolean => {
        if (timerRef.current) {
            clearTimeout(timerRef.current);
        }
        const pending = ++pending_ref.current.value;

        if (immediateOnChange && immediateOnChange(inputValue)) {
            return true;
        }

        if (immediate || inputValue === '') {
            // probably triggered from clicking the x button - search straight away
            onChange(inputValue);
        } else {
            void DB_AVAILABLE.then(
                (db) => db.ideal_debounce(),
                () => 250,
            ).then((debounce_ms) => {
                if (pending !== pending_ref.current.value) return;
                const search_timeout = Math.min(1000, Math.max(250, debounce_ms));
                timerRef.current = window.setTimeout(() => onChange(inputValue), search_timeout);
            });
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
