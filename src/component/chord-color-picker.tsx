import { t } from '@lingui/core/macro';
import clsx from 'clsx';
import { useState, type CSSProperties } from 'react';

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
}

export function ChordColorPicker({ color, onChange }: ChordColorPickerProps) {
    const [open, setOpen] = useState(false);

    const handleSelectColor = (newColor: string) => {
        onChange('#' + newColor);
        setOpen(false);
    };

    return (
        <div className="chord-color-picker">
            <button
                type="button"
                className="view-options-color-row"
                onClick={() => setOpen((isOpen) => !isOpen)}
                aria-expanded={open}
                aria-label={t`Chord colour`}
            >
                <span data-testid="chord-color-circle" className="chord-color-circle" style={{ '--swatch-color': color } as CSSProperties} />
                <span>
                    {t`Chord colour`}: {color}
                </span>
            </button>
            {open ? (
                <div className="chord-color-grid" role="group" aria-label={t`Chord colour`}>
                    {PREDEFINED_COLORS.map((c) => (
                        <button
                            type="button"
                            key={c}
                            data-testid={`color-swatch-${c}`}
                            onClick={() => handleSelectColor(c)}
                            className={clsx('chord-color-swatch', color === '#' + c && 'selected')}
                            style={{ '--swatch-color': '#' + c } as CSSProperties}
                            aria-label={'#' + c}
                        />
                    ))}
                </div>
            ) : null}
        </div>
    );
}
