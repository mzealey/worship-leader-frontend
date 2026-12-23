import { t } from '@lingui/core/macro';
import { Box, ButtonBase, Popover } from '@mui/material';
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
    label?: string;
}

export function ChordColorPicker({ color, onChange, label }: ChordColorPickerProps) {
    const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
    const open = !!anchorEl;
    const display_label = label ?? t`Chord colour`;

    const handleSelectColor = (newColor: string) => {
        onChange('#' + newColor);
        setAnchorEl(null);
    };

    return (
        <div className="chord-color-picker">
            <ButtonBase
                type="button"
                className="view-options-color-row"
                onClick={(e) => setAnchorEl(open ? null : e.currentTarget)}
                aria-expanded={open}
                aria-haspopup="true"
                aria-controls={open ? 'chord-color-grid' : undefined}
                aria-label={display_label}
            >
                <span>
                    {display_label}: {color}
                </span>
                <span data-testid="chord-color-circle" className="chord-color-circle" style={{ '--swatch-color': color } as CSSProperties} />
            </ButtonBase>
            <Popover
                open={open}
                anchorEl={anchorEl}
                onClose={() => setAnchorEl(null)}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
                transformOrigin={{ vertical: 'top', horizontal: 'left' }}
                slotProps={{
                    root: { sx: (theme) => ({ zIndex: theme.zIndex.modal + 3 }) },
                    paper: { id: 'chord-color-grid' },
                }}
            >
                <Box className="chord-color-grid" role="group" aria-label={display_label}>
                    {PREDEFINED_COLORS.map((c) => (
                        <ButtonBase
                            type="button"
                            key={c}
                            data-testid={`color-swatch-${c}`}
                            onClick={() => handleSelectColor(c)}
                            className={clsx('chord-color-swatch', color === '#' + c && 'selected')}
                            style={{ '--swatch-color': '#' + c } as CSSProperties}
                            aria-label={'#' + c}
                            aria-pressed={color === '#' + c}
                        />
                    ))}
                </Box>
            </Popover>
        </div>
    );
}
