import { Popover } from '@mui/material';
import clsx from 'clsx';
import { forwardRef, useCallback } from 'react';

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
    open: boolean;
    anchorEl: HTMLElement | null;
    onOpen: (el: HTMLElement) => void;
    onClose: () => void;
}

export const ChordColorPicker = forwardRef<HTMLDivElement, ChordColorPickerProps>(function ChordColorPicker(
    { color, onChange, open, anchorEl, onOpen, onClose },
    ref,
) {
    const handleClick = useCallback(
        (event: React.MouseEvent<HTMLElement>) => {
            event.stopPropagation();
            onOpen(event.currentTarget);
        },
        [onOpen],
    );

    const handleClose = useCallback(() => {
        onClose();
    }, [onClose]);

    const handleSelectColor = useCallback(
        (newColor: string) => {
            onChange('#' + newColor);
            onClose();
        },
        [onChange, onClose],
    );

    return (
        <>
            <div
                ref={ref}
                onClick={handleClick}
                data-testid="chord-color-circle"
                className="chord-color-circle"
                style={{ '--swatch-color': color } as React.CSSProperties}
            />
            <Popover open={open} anchorEl={anchorEl} onClose={handleClose} anchorOrigin={{ horizontal: 'left', vertical: 'bottom' }}>
                <div className="chord-color-grid">
                    {PREDEFINED_COLORS.map((c) => (
                        <div
                            key={c}
                            data-testid={`color-swatch-${c}`}
                            onClick={() => handleSelectColor(c)}
                            className={clsx('chord-color-swatch', color === '#' + c && 'selected')}
                            style={{ '--swatch-color': '#' + c } as React.CSSProperties}
                        />
                    ))}
                </div>
            </Popover>
        </>
    );
});
