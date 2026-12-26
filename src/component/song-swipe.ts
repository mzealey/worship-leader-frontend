import { useRef, type TouchEvent as ReactTouchEvent } from 'react';

export interface SwipePoint {
    x: number;
    y: number;
}

export type SwipeNavigation = -1 | 1;

const MIN_SWIPE_DISTANCE = 60;
const IGNORE_SWIPE_SELECTOR = [
    'input',
    'textarea',
    'select',
    'button',
    'a',
    '[contenteditable="true"]',
    '[role="slider"]',
    '.MuiSlider-root',
    '.MuiTabs-root',
    '.vertical-lr',
    '.chord-sheet',
    '.player-bar',
    '.youtube-mini-player',
].join(', ');

// Swipe left moves forward to the next song; swipe right goes back.
function get_swipe_direction(start: SwipePoint, end: SwipePoint): SwipeNavigation | undefined {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const abs_x = Math.abs(dx);
    const abs_y = Math.abs(dy);

    if (abs_x < MIN_SWIPE_DISTANCE || abs_x < abs_y * 1.5) return undefined;
    return dx < 0 ? 1 : -1;
}

export function useSongSwipeNavigation(onPrev: () => void, onNext: () => void) {
    const start_ref = useRef<SwipePoint | null>(null);

    const onTouchStart = (e: ReactTouchEvent<HTMLElement>) => {
        start_ref.current = null;
        if (e.touches.length !== 1) return;

        const target = e.target as Element | null;
        if (target?.closest?.(IGNORE_SWIPE_SELECTOR)) return;

        start_ref.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    };

    const onTouchEnd = (e: ReactTouchEvent<HTMLElement>) => {
        const start = start_ref.current;
        start_ref.current = null;
        if (!start || e.changedTouches.length !== 1) return;

        const direction = get_swipe_direction(start, { x: e.changedTouches[0].clientX, y: e.changedTouches[0].clientY });
        if (direction === 1) onNext();
        else if (direction === -1) onPrev();
    };

    const onTouchCancel = () => {
        start_ref.current = null;
    };

    return { onTouchStart, onTouchEnd, onTouchCancel };
}
