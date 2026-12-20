import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Node ESM loader hook for Vitest. Externalized ESM dependencies resolve React
// through Node instead of Vite, so redirect those imports to Preact too.
const require = createRequire(import.meta.url);
const preact_dir = dirname(require.resolve('preact/package.json'));
const preact_react_shim = join(dirname(fileURLToPath(import.meta.url)), '../src/preact-compat.mjs');
const preact_module = (relative_path) => pathToFileURL(join(preact_dir, relative_path)).href;
const aliases = new Map([
    ['react', pathToFileURL(preact_react_shim).href],
    ['react-dom', preact_module('compat/dist/compat.mjs')],
    ['react-dom/client', preact_module('compat/client.mjs')],
    ['react-dom/test-utils', preact_module('test-utils/dist/testUtils.mjs')],
    ['react-dom/server', preact_module('compat/server.mjs')],
    ['react/jsx-runtime', preact_module('compat/jsx-runtime.mjs')],
    ['react/jsx-dev-runtime', preact_module('compat/jsx-dev-runtime.mjs')],
    ['react/compiler-runtime', preact_module('compat/compiler-runtime.mjs')],
]);

export async function resolve(specifier, context, nextResolve) {
    const alias = aliases.get(specifier);
    if (alias) return { url: alias, format: 'module', shortCircuit: true };
    return nextResolve(specifier, context);
}
