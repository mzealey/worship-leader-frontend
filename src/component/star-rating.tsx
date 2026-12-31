import { t } from '@lingui/core/macro';
import clsx from 'clsx';
import { useState } from 'react';
import * as Icon from './icons';

interface StarRatingProps {
    value: number;
    onChange: (value: number) => void;
    ariaLabel?: string;
    className?: string;
    disabled?: boolean;
}

export function StarRating({ value, onChange, ariaLabel, className, disabled = false }: StarRatingProps) {
    const [preview_rating, setPreviewRating] = useState<number | null>(null);
    const displayed_rating = preview_rating ?? value;
    const group_label = ariaLabel ?? t`Rating`;

    return (
        <div className={clsx('rating-stars', className)} role="radiogroup" aria-label={group_label} onMouseLeave={() => setPreviewRating(null)}>
            {[1, 2, 3, 4, 5].map((star_value) => {
                const label = `${star_value} ${star_value === 1 ? t`Star` : t`Stars`}`;
                return (
                    <button
                        key={star_value}
                        type="button"
                        role="radio"
                        aria-checked={value === star_value}
                        aria-label={label}
                        title={label}
                        className={clsx('rating-star', star_value <= displayed_rating && 'filled')}
                        onMouseEnter={() => setPreviewRating(star_value)}
                        onFocus={() => setPreviewRating(star_value)}
                        onBlur={() => setPreviewRating(null)}
                        onClick={() => onChange(star_value)}
                        disabled={disabled}
                    >
                        {star_value <= displayed_rating ? <Icon.SymbolStar /> : <Icon.SymbolStarBorder />}
                    </button>
                );
            })}
        </div>
    );
}
