export interface Subscription {
    unsubscribe(): void;
}

type Observer<T> = (value: T) => void;

export class Subject<T> {
    private _observers = new Set<{ observer: Observer<T> }>();

    next(value: T): void {
        for (const entry of Array.from(this._observers)) {
            entry.observer(value);
        }
    }

    subscribe(observer: Observer<T>): Subscription {
        const entry = { observer };
        this._observers.add(entry);
        return {
            unsubscribe: () => {
                this._observers.delete(entry);
            },
        };
    }
}
