// TODO: Add Comlink to make this a lot simpler?
import { create } from 'zustand';
import { eventSocket } from './event-socket';
import { Subject } from './observable';
import { is_chrome_extension, is_cordova } from './util';

// In local development keep the cast picker available even when no cast device
// is detected, so the external debug window can still be chosen. Real cast
// devices continue to use the standard Presentation API.
export const DEBUG_PRESENTATION = import.meta.env.DEV && import.meta.env.MODE !== 'test';

const send_available_event = eventSocket.add_queue('cast-available', 5, 7 * 24 * 60 * 60);
const send_active_event = eventSocket.add_queue('cast-active', 10, 7 * 24 * 60 * 60);

interface Cast {
    supported: boolean;
    available: boolean;
    active: boolean;
    set: (newState: Cast) => void;
}
export const useCast = create<Cast>((set) => ({
    supported: false,
    available: false,
    active: false,
    set: (newState: Cast) => set({ ...newState }),
}));

type Connection = unknown;

type CastSize = { width: number; height: number };

type PresentationMessageData = unknown;

interface PresentationState {
    cast_available?: boolean;
    cast_active?: boolean;
    cast_size?: CastSize;
    songxml_request?: boolean;
}

interface PresentationAvailability {
    value: boolean;
    onchange: (() => void) | null;
}

interface PresentationConnectionAvailableEvent extends Event {
    connection: PresentationSession;
}

interface PresentationRequest {
    getAvailability(): Promise<PresentationAvailability>;
    addEventListener(type: string, listener: (event: PresentationConnectionAvailableEvent) => void): void;
    start(): Promise<Connection>;
}

interface PresentationSession extends EventTarget {
    state: string;
    onstatechange: ((this: PresentationSession, ev: Event) => any) | null;
    onmessage: ((this: PresentationSession, msg: string) => any) | null;
    close(): void;
    terminate(): void;
    send(data: string): void;
    postMessage(message: unknown): void; // Cordova specific
}

export abstract class PresentationCommon {
    cast_available: boolean = false;
    cast_active: boolean = false;
    cast_size: CastSize | undefined;

    subject = new Subject<PresentationState>();
    _connection: PresentationSession | Window | null = null;
    private connection_had_msg: boolean = false;
    private external_window: Window | null = null;
    private external_window_cleanup: (() => void) | null = null;

    constructor() {
        useCast.setState({ supported: true });
    }

    set_cast_availability(val: boolean) {
        this.cast_available = val;
        useCast.setState({ available: val });
        send_available_event(val ? 1 : 0);
        this.subject.next({ cast_available: val });
        console.log('cast available', this.cast_available);
    }

    handle_connect() {
        this.cast_active = true;
        useCast.setState({ active: true });
        send_active_event(1);
        this.subject.next({ cast_active: true });
    }

    handle_close() {
        this._connection = null;
        this.connection_had_msg = false;
        this.cast_active = false;
        useCast.setState({ active: false });
        send_active_event(0);
        this.subject.next({ cast_active: false });
    }

    handle_message(msg: string) {
        if (this._connection || this.external_window) {
            if (!this.connection_had_msg) {
                this.subject.next({ songxml_request: true });
            }
            this.connection_had_msg = true;
        }

        let data: { width?: number; height?: number } | undefined;
        try {
            data = JSON.parse(msg);
        } catch (e) {
            return;
        }
        const { width, height } = data ?? {};
        if (height && width) {
            this.cast_size = { width, height };
            this.subject.next({ cast_size: this.cast_size });
        }
    }

    is_casting() {
        return !!(this._connection || this.external_window);
    }

    abstract _close(): void;
    abstract _send_msg(data: string): void;
    abstract enter_cast_mode(): void;

    // Open the presentation in a popup window instead of using the Cast API.
    // Works on every browser, including ones without PresentationRequest.
    enter_external_window_mode() {
        if (this.is_casting()) this.exit_cast_mode();
        const popup = window.open('presentor.html', 'presentor', 'scrollbars=no,status=no,location=no,toolbar=no,menubar=no');
        if (!popup) return;

        (popup as unknown as { state: string }).state = 'connected';
        this.external_window = popup;

        const on_message = (event: MessageEvent) => {
            if (typeof event.data !== 'string') return;
            if (event.source !== popup) return;
            this.handle_message(event.data);
        };
        window.addEventListener('message', on_message);

        const timer = window.setInterval(() => {
            if (popup.closed) this.close();
        }, 500);

        this.external_window_cleanup = () => {
            window.removeEventListener('message', on_message);
            window.clearInterval(timer);
        };
        this.handle_connect();
    }

    close() {
        let had_connection = false;
        if (this._connection) {
            had_connection = true;
            try {
                this._close();
            } catch {
                // The connection may already have been closed by the receiver.
            }
        }
        if (this.external_window) {
            const popup = this.external_window;
            this.external_window_cleanup?.();
            this.external_window_cleanup = null;
            this.external_window = null;
            if (!popup.closed) popup.close();
            had_connection = true;
        }
        if (had_connection) this.handle_close(); // should be triggered anyway but do here to make sure
    }

    send_msg(data: PresentationMessageData) {
        //console.log('sending', data);
        const msg = JSON.stringify(data);
        if (this.external_window && !this.external_window.closed) {
            this.external_window.postMessage(msg, '*');
        }
        if (this._connection) {
            const state = 'state' in this._connection ? this._connection.state : 'connected'; // Window is always connected
            if (state == 'connected') this._send_msg(msg);
        }
    }

    exit_cast_mode() {
        if (this._connection || this.external_window) {
            // Doesn't seem to detect the close/terminate event all the time
            // unfortunately so send a close message
            this.send_msg({ close: 1, html: '' });

            this.close();
        }
    }
}

class PresentationW3C extends PresentationCommon {
    request: PresentationRequest;
    private attached_connections = new WeakSet<object>();
    private state_poll: number | undefined;

    constructor(request: PresentationRequest) {
        super();

        this.request = request;

        (navigator as unknown as { presentation: { defaultRequest: PresentationRequest } }).presentation.defaultRequest = this.request; // hook into the cast functionality in chrome

        this.request.getAvailability().then(
            (availability) => {
                this.set_cast_availability(availability.value);
                availability.onchange = () => this.set_cast_availability(availability.value);
            },
            () => {
                // Monitoring for availability is not supported - assume it is available and prompt later...
                this.set_cast_availability(true);
            },
        );

        this.request.addEventListener('connectionavailable', (event) => {
            this.attach_connection(event.connection as PresentationSession);
        });
    }

    private attach_connection(connection: PresentationSession) {
        if (!connection) return;
        this._connection = connection;

        if (!this.attached_connections.has(connection)) {
            this.attached_connections.add(connection);
            const is_current = () => this._connection === connection;
            connection.addEventListener('connect', () => {
                if (is_current()) this.handle_connect();
            });
            connection.addEventListener('close', () => {
                if (is_current()) this.handle_close();
            });
            connection.addEventListener('terminate', () => {
                if (is_current()) this.handle_close();
            });
            connection.addEventListener('message', ((evt: MessageEvent) => {
                if (is_current()) this.handle_message(evt.data as string);
            }) as EventListener);
        }

        if (connection.state === 'connected') {
            if (!this.cast_active) this.handle_connect();
        } else if (connection.state === 'closed' || connection.state === 'terminated') {
            this.handle_close();
            return;
        }

        this.ensure_state_poll();
    }

    private ensure_state_poll() {
        if (this.state_poll !== undefined) return;
        this.state_poll = window.setInterval(() => this.check_connection_state(), 500);
    }

    private check_connection_state() {
        const connection = this._connection as PresentationSession | null;
        if (!connection || !('state' in connection)) return;

        if (connection.state === 'connected') {
            if (!this.cast_active) this.handle_connect();
        } else if (connection.state === 'closed' || connection.state === 'terminated' || connection.state === 'disconnected') {
            if (this._connection === connection) this.handle_close();
        }
    }

    override handle_close() {
        if (this.state_poll !== undefined) {
            window.clearInterval(this.state_poll);
            this.state_poll = undefined;
        }
        super.handle_close();
    }

    _close() {
        const connection = this._connection as PresentationSession;
        try {
            connection.terminate();
        } catch {
            try {
                connection.close();
            } catch {
                // Already closed
            }
        }
    }

    _send_msg(str: string) {
        const connection = this._connection as PresentationSession;
        try {
            connection.send(str);
        } catch {
            if (this._connection === connection) this.handle_close();
        }
    }

    enter_cast_mode() {
        this.request.start().then(
            (connection: Connection) => {
                if (connection && typeof connection === 'object' && 'addEventListener' in connection) {
                    this.attach_connection(connection as PresentationSession);
                } else {
                    console.log('connected to', connection);
                }
            },
            () => {
                // User cancelled the picker or the connection was rejected. Clear
                // any pending connection so the next cast request starts cleanly.
                if (this._connection) {
                    try {
                        this._close();
                    } catch {
                        // Ignore a failed cleanup of the pending connection.
                    }
                }
                this.handle_close();
            },
        );
    }
}

class PresentationCordova extends PresentationCommon {
    constructor() {
        super();
        (navigator as unknown as { presentation: { onavailablechange: (ev: { available: boolean }) => void } }).presentation.onavailablechange = (ev) =>
            this.set_cast_availability(ev.available);
    }

    _close() {
        (this._connection as PresentationSession).close();
    }

    _send_msg(str: string) {
        (this._connection as PresentationSession).postMessage(str);
    }

    private attach_session(c: PresentationSession) {
        this._connection = c;
        c.onmessage = (msg: string) => {
            if (this._connection === c) this.handle_message(msg);
        };
        c.onstatechange = () => {
            if (this._connection !== c) return;
            if (c.state == 'connected') this.handle_connect();
            else if (c.state == 'disconnected' || c.state == 'closed' || c.state == 'terminated') this.handle_close();
        };
        if (c.state == 'connected') this.handle_connect();
        else if (c.state == 'disconnected' || c.state == 'closed' || c.state == 'terminated') this.handle_close();
    }

    enter_cast_mode() {
        const result = (
            navigator as unknown as { presentation: { requestSession: (url: string) => PresentationSession | Promise<PresentationSession> } }
        ).presentation.requestSession('presentor.html');
        if (result && typeof (result as Promise<PresentationSession>).then === 'function') {
            (result as Promise<PresentationSession>).then(
                (session) => this.attach_session(session),
                () => this.handle_close(),
            );
        } else {
            this.attach_session(result as PresentationSession);
        }
    }
}

class PresentationWindow extends PresentationCommon {
    constructor() {
        super();
        this.set_cast_availability(true);
        window.addEventListener('unload', () => {
            this.close(); // close any presentations
        });

        window.addEventListener('message', (event) => {
            if ('string' != typeof event.data) return;

            if (!this._connection || event.source !== this._connection) return;

            this.handle_message(event.data);
        });

        setInterval(() => {
            if (this._connection && (this._connection as Window).closed) this.handle_close();
        }, 500);
    }

    _close() {
        (this._connection as Window).close();
    }

    _send_msg(str: string) {
        (this._connection as Window).postMessage(str, '*');
    }

    enter_cast_mode() {
        this._connection = window.open('presentor.html', 'presentor', 'scrollbars=no,status=no,location=no,toolbar=no,menubar=no');
        if (this._connection) {
            // popup may be blocked or something
            (this._connection as unknown as { state: string }).state = 'connected';
            this.handle_connect();
        }
    }
}

let _presentation: Promise<PresentationCommon> | undefined;
export function get_presentation(): Promise<PresentationCommon> {
    if (!_presentation) _presentation = init_casting();
    return _presentation;
}

async function init_casting(): Promise<PresentationCommon> {
    if (window.PresentationRequest) {
        let request;
        try {
            // Chrome extension seems to need full path. The extension captures
            // this request and redirects it locally anyway. Filed bug report under
            // https://bugs.chromium.org/p/chromium/issues/detail?id=933681
            request = new window.PresentationRequest([is_chrome_extension() ? 'https://songs.worshipleaderapp.com/presentor.html' : 'presentor.html']);
        } catch (e) {
            // Really old chrome versions seem to have issues (eg 33 on android
            // 4.4 has PresentationRequest but it bombs out)
        }

        // The above returns an object on older chrome (eg 63) but
        // request.getAvailability is undefined and so bombs out.
        //
        // Not sure why but chrome 70 returned a Cannot set property
        // 'defaultRequest' of undefined issue so checking this as well...
        if (request && request.getAvailability && navigator.presentation) return new PresentationW3C(request);
    }

    if (is_cordova()) {
        return new Promise((resolve, reject) =>
            document.addEventListener('deviceready', () => {
                if (navigator.presentation) resolve(new PresentationCordova());
                else reject();
            }),
        );
    }

    // Option to do presentation in an external window in other browsers that
    // don't support PresentationRequest
    return new PresentationWindow();
}
