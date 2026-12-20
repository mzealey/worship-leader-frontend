import '@testing-library/jest-dom/vitest';
import Module, { createRequire, register } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { beforeEach, vi } from 'vitest';

// Vitest externalizes CJS dependencies (such as @testing-library/react and the
// Emotion CJS builds), which then resolve React through Node instead of Vite's
// aliases. Point those Node requires at the Preact compat shims too so tests run
// against the same runtime as the app.
const require_from_setup = createRequire(resolve(process.cwd(), 'package.json'));
const preact_react_shim = resolve(process.cwd(), 'src/preact-compat.mjs');
register('./react-alias-loader.mjs', pathToFileURL(resolve(process.cwd(), 'spec/setup.ts')).href);
const preact_aliases: Record<string, string> = {
    react: preact_react_shim,
    'react-dom': require_from_setup.resolve('preact/compat'),
    'react-dom/client': require_from_setup.resolve('preact/compat/client'),
    'react-dom/test-utils': require_from_setup.resolve('preact/test-utils'),
    'react/jsx-runtime': require_from_setup.resolve('preact/compat/jsx-runtime'),
    'react/jsx-dev-runtime': require_from_setup.resolve('preact/compat/jsx-dev-runtime'),
    'react/compiler-runtime': require_from_setup.resolve('preact/compat/compiler-runtime'),
};
const module_internal = Module as typeof Module & {
    _resolveFilename: (request: string, parent: unknown, isMain: boolean, options: unknown) => string;
};
const original_resolve_filename = module_internal._resolveFilename;
module_internal._resolveFilename = function (request, parent, isMain, options) {
    if (Object.hasOwn(preact_aliases, request)) return preact_aliases[request];
    return original_resolve_filename.call(this, request, parent, isMain, options);
};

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
