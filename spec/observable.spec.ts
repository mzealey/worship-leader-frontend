import { describe, expect, it, vi } from 'vitest';
import { Subject } from '../src/observable';

describe('Subject', () => {
    it('notifies each subscriber with values', () => {
        const subject = new Subject<number>();
        const first = vi.fn();
        const second = vi.fn();
        subject.subscribe(first);
        subject.subscribe(second);
        subject.next(42);
        expect(first).toHaveBeenCalledWith(42);
        expect(second).toHaveBeenCalledWith(42);
    });

    it('stops notifying after unsubscribe', () => {
        const subject = new Subject<string>();
        const cb = vi.fn();
        const subscription = subject.subscribe(cb);
        subject.next('a');
        subscription.unsubscribe();
        subject.next('b');
        expect(cb).toHaveBeenCalledTimes(1);
        expect(cb).toHaveBeenCalledWith('a');
    });

    it('supports multiple subscriptions of the same callback independently', () => {
        const subject = new Subject<number>();
        const cb = vi.fn();
        const first = subject.subscribe(cb);
        subject.subscribe(cb);
        subject.next(1);
        expect(cb).toHaveBeenCalledTimes(2);
        first.unsubscribe();
        subject.next(2);
        expect(cb).toHaveBeenCalledTimes(3);
    });
});
