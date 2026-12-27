import { t } from '@lingui/core/macro';
import { Button, IconButton } from '@mui/material';
import clsx from 'clsx';
import * as Icon from './icons';

export interface SongReadingControlsProps {
    section_label: string;
    section_index: number;
    section_count: number;
    on_prev_section: () => void;
    on_next_section: () => void;
    auto_scroll_active: boolean;
    on_toggle_auto_scroll: () => void;
    auto_advance_active: boolean;
    on_toggle_auto_advance: () => void;
}

export function SongReadingControls({
    section_label,
    section_index,
    section_count,
    on_prev_section,
    on_next_section,
    auto_scroll_active,
    on_toggle_auto_scroll,
    auto_advance_active,
    on_toggle_auto_advance,
}: SongReadingControlsProps) {
    return (
        <div className="song-reading-controls" role="toolbar" aria-label={t`Song controls`}>
            {section_count > 0 ? (
                <div className="song-reading-section-nav">
                    <IconButton
                        size="small"
                        onClick={on_prev_section}
                        disabled={section_index <= 0}
                        aria-label={t`Previous section`}
                        title={t`Previous section`}
                    >
                        <Icon.Prev />
                    </IconButton>
                    <span className="song-reading-section-label">{section_label}</span>
                    <span className="song-reading-section-count" dir="ltr">
                        {section_index + 1} / {section_count}
                    </span>
                    <IconButton
                        size="small"
                        onClick={on_next_section}
                        disabled={section_index >= section_count - 1}
                        aria-label={t`Next section`}
                        title={t`Next section`}
                    >
                        <Icon.Next />
                    </IconButton>
                </div>
            ) : (
                <span className="song-reading-section-nav" />
            )}
            <div className="song-reading-actions">
                <Button
                    size="small"
                    variant={auto_scroll_active ? 'contained' : 'outlined'}
                    className={clsx('song-reading-action-button', auto_scroll_active && 'active')}
                    startIcon={auto_scroll_active ? <Icon.Pause /> : <Icon.Play />}
                    onClick={on_toggle_auto_scroll}
                    aria-pressed={auto_scroll_active}
                >
                    {t`Auto-scroll`}
                </Button>
                <Button
                    size="small"
                    variant={auto_advance_active ? 'contained' : 'outlined'}
                    className={clsx('song-reading-action-button', auto_advance_active && 'active')}
                    startIcon={auto_advance_active ? <Icon.Pause /> : <Icon.Play />}
                    onClick={on_toggle_auto_advance}
                    disabled={section_count <= 1}
                    aria-pressed={auto_advance_active}
                >
                    {t`Auto-advance`}
                </Button>
            </div>
        </div>
    );
}
