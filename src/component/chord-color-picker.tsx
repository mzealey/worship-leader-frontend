import { t } from '@lingui/core/macro';
import { ButtonBase } from '@mui/material';
import clsx from 'clsx';
import { useId, useState, type CSSProperties, type KeyboardEvent } from 'react';

const PREDEFINED_COLORS = [
    '000000',
    '993300',
    '333300',
    '000080',
    '333399',
    '333333',
    '800000',
    'FF6600',
    '808000',
    '008000',
    '008080',
    '0000FF',
    '666699',
    '808080',
    'FF0000',
    'FF9900',
    '99CC00',
    '339966',
    '33CCCC',
    '3366FF',
    '800080',
    '999999',
    'FF00FF',
    'FFCC00',
    'FFFF00',
    '00FF00',
    '00FFFF',
    '00CCFF',
    '993366',
    'C0C0C0',
    'FF99CC',
    'FFCC99',
    'FFFF99',
    'CCFFFF',
    '99CCFF',
    'FFFFFF',
];

interface ChordColorPickerProps {
    color: string;
    onChange: (color: string) => void;
    label?: string;
}

export function ChordColorPicker({ color, onChange, label }: ChordColorPickerProps) {
    const [open, setOpen] = useState(false);
    const grid_id = `chord-color-grid-${useId().replace(/:/g, '')}`;
    const display_label = label ?? t`Chord colour`;
    const normalized_color = color.toLowerCase();

    const handleSelectColor = (newColor: string) => {
        onChange('#' + newColor);
        setOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
        if (e.key === 'Escape' && open) {
            e.stopPropagation();
            setOpen(false);
        }
    };

    return (
        <div className="chord-color-picker" onKeyDown={handleKeyDown}>
            <ButtonBase
                type="button"
                className="view-options-color-row"
                onClick={() => setOpen((is_open) => !is_open)}
                aria-expanded={open}
                aria-controls={open ? grid_id : undefined}
                aria-label={display_label}
            >
                <span>{display_label}</span>
                <span data-testid="chord-color-circle" className="chord-color-circle" style={{ '--swatch-color': color } as CSSProperties} aria-hidden="true" />
            </ButtonBase>
            {open ? (
                <div id={grid_id} className="chord-color-grid" role="group" aria-label={display_label}>
                    {PREDEFINED_COLORS.map((c) => {
                        const swatch_color = '#' + c;
                        const selected = normalized_color === swatch_color.toLowerCase();
                        return (
                            <ButtonBase
                                type="button"
                                key={c}
                                data-testid={`color-swatch-${c}`}
                                onClick={() => handleSelectColor(c)}
                                className={clsx('chord-color-swatch', selected && 'selected')}
                                style={{ '--swatch-color': swatch_color } as CSSProperties}
                                aria-label={swatch_color}
                                aria-pressed={selected}
                            />
                        );
                    })}
                </div>
            ) : null}
        </div>
    );
}
