import { useCallback, useRef, useState, type CSSProperties, type TouchEvent as ReactTouchEvent } from 'react';

const SWIPE_DELETE_DISTANCE = 72;
const MAX_SWIPE_OFFSET = 96;
const IGNORE_SWIPE_SELECTOR = 'button, input, textarea, select, [role="slider"], .set-drag-handle';

/**
 * Swipe left on a touch screen to run onDelete, while still allowing vertical
 * page scrolling and suppressing the click that would otherwise follow.
 */
export function useSwipeToDelete(onDelete: () => void, disabled = false) {
    const [offset, setOffset] = useState(0);
    const start_ref = useRef<{ x: number; y: number } | null>(null);
    const suppress_click_ref = useRef(false);

    const reset = useCallback(() => {
        start_ref.current = null;
        setOffset(0);
    }, []);

    const onTouchStart = useCallback(
        (e: ReactTouchEvent<HTMLElement>) => {
            suppress_click_ref.current = false;
            if (disabled || e.touches.length !== 1) {
                start_ref.current = null;
                return;
            }
            const target = e.target as Element | null;
            if (target?.closest?.(IGNORE_SWIPE_SELECTOR)) {
                start_ref.current = null;
                return;
            }
            start_ref.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        },
        [disabled],
    );

    const onTouchMove = useCallback(
        (e: ReactTouchEvent<HTMLElement>) => {
            const start = start_ref.current;
            if (!start || e.touches.length !== 1) return;
            const dx = e.touches[0].clientX - start.x;
            const dy = e.touches[0].clientY - start.y;
            if (Math.abs(dy) > Math.abs(dx) * 1.2) {
                reset();
                return;
            }
            if (dx < 0) setOffset(Math.max(-MAX_SWIPE_OFFSET, dx));
            else setOffset(0);
        },
        [reset],
    );

    const onTouchEnd = useCallback(
        (e: ReactTouchEvent<HTMLElement>) => {
            const start = start_ref.current;
            start_ref.current = null;
            setOffset(0);
            if (!start || disabled || e.changedTouches.length !== 1) return;
            const dx = e.changedTouches[0].clientX - start.x;
            const dy = e.changedTouches[0].clientY - start.y;
            if (dx <= -SWIPE_DELETE_DISTANCE && Math.abs(dx) > Math.abs(dy) * 1.5) {
                suppress_click_ref.current = true;
                onDelete();
            }
        },
        [disabled, onDelete],
    );

    const onClickCapture = useCallback((e: React.MouseEvent<HTMLElement>) => {
        if (!suppress_click_ref.current) return;
        e.preventDefault();
        e.stopPropagation();
        suppress_click_ref.current = false;
    }, []);

    const style: CSSProperties | undefined = offset ? { transform: `translateX(${offset}px)` } : undefined;

    return { onTouchStart, onTouchMove, onTouchEnd, onTouchCancel: reset, onClickCapture, style };
}
