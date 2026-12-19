import '@testing-library/jest-dom/vitest';
import { beforeEach, vi } from 'vitest';

class MockWebSocket {
    static CONNECTING = 0;
    static OPEN = 1;
    static CLOSING = 2;
    static CLOSED = 3;
    readyState = MockWebSocket.CLOSED;
    onopen: ((..._args: any[]) => void) | null = null;
    onclose: ((..._args: any[]) => void) | null = null;
    onmessage: ((..._args: any[]) => void) | null = null;
    onerror: ((..._args: any[]) => void) | null = null;
    send = vi.fn();
    close = vi.fn();
    addEventListener = vi.fn();
    removeEventListener = vi.fn();
    dispatchEvent = vi.fn();
}

// Modules imported before beforeEach runs (for example at top-level of a spec) may
// construct an EventSocket during import, so install the stub before any test
// module is evaluated.
vi.stubGlobal('WebSocket', MockWebSocket);

beforeEach(() => {
    vi.stubGlobal('WebSocket', MockWebSocket);
    vi.restoreAllMocks();
});
