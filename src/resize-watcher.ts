import { Subject, type Subscription } from './observable';

const fake_resize = new Subject<number>();
if (window.matchMedia) {
    const mql = window.matchMedia('print');
    if (mql.addListener) mql.addListener(() => fake_resize.next(mql.matches ? 1000 : window.innerWidth));
}

export const send_fake_resize = () => fake_resize.next(0);

// Emit resize events immediately, then at most once per `time` ms afterwards.
// Ignore height-only resizes (e.g. mobile browser chrome hiding when scrolling).
export const on_resize = (cb: (value: number) => void, time = 200): Subscription => {
    let last_width: number | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let pending = false;

    const notify = () => {
        const width = window.innerWidth;
        if (width === last_width) return;
        last_width = width;
        cb(width);
    };
    const on_timeout = () => {
        timer = undefined;
        if (pending) {
            pending = false;
            notify();
        }
    };
    const on_window_resize = () => {
        if (timer !== undefined) {
            pending = true;
            return;
        }
        notify();
        timer = setTimeout(on_timeout, time);
    };

    window.addEventListener('resize', on_window_resize);
    const fake_subscription = fake_resize.subscribe(cb);

    return {
        unsubscribe: () => {
            window.removeEventListener('resize', on_window_resize);
            if (timer !== undefined) clearTimeout(timer);
            fake_subscription.unsubscribe();
        },
    };
};
