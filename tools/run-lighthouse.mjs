#!/usr/bin/env node
/**
 * Run the built www app through Lighthouse and the performance gate.
 * Used by `yarn test:lighthouse` locally and by CI.
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:net';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const value_for = (flag, fallback) => {
    const index = args.indexOf(flag);
    return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
};

const profile = args.includes('--ci') || process.env.LIGHTHOUSE_PROFILE === 'ci' ? 'ci' : 'local';
const dist = resolve(root, value_for('--dir', process.env.LIGHTHOUSE_DIR ?? 'build/www'));
const output = resolve(root, value_for('--output', process.env.LIGHTHOUSE_OUTPUT ?? 'build/lighthouse-report.json'));

if (!existsSync(join(dist, 'index.html'))) {
    console.error(`No built www app found at ${dist}. Run \`yarn build:test:www\` first.`);
    process.exit(1);
}

function free_port() {
    return new Promise((resolve_port, reject) => {
        const server = createServer();
        server.once('error', reject);
        server.listen(0, '127.0.0.1', () => {
            const address = server.address();
            const port = typeof address === 'object' && address ? address.port : 0;
            server.close((error) => (error ? reject(error) : resolve_port(port)));
        });
    });
}

async function wait_for_server(url, server, timeout_ms = 15000) {
    const started = Date.now();
    while (Date.now() - started < timeout_ms) {
        if (server.exitCode !== null) throw new Error(`Static server exited with code ${server.exitCode}`);
        try {
            const response = await fetch(url);
            if (response.ok) return;
        } catch {
            // Server not ready yet.
        }
        await new Promise((resolve_wait) => setTimeout(resolve_wait, 200));
    }
    throw new Error('Timed out waiting for the static server');
}

async function main() {
    const port = Number(value_for('--port', process.env.LIGHTHOUSE_PORT ?? '')) || (await free_port());
    const url = `http://127.0.0.1:${port}/`;
    console.log(`Lighthouse target: ${url}`);

    const server = spawn(process.execPath, [resolve(root, 'tools/lighthouse-server.mjs'), dist, String(port)], {
        cwd: root,
        stdio: ['ignore', 'pipe', 'pipe'],
    });
    server.stdout.on('data', (chunk) => process.stdout.write(chunk));
    server.stderr.on('data', (chunk) => process.stderr.write(chunk));

    let status = 1;
    try {
        await wait_for_server(url, server);
        mkdirSync(dirname(output), { recursive: true });

        const lighthouse = spawnSync(
            process.platform === 'win32' ? 'npx.cmd' : 'npx',
            [
                '--yes',
                'lighthouse@12.8.2',
                url,
                '--output=json',
                `--output-path=${output}`,
                '--chrome-flags=--headless=new --no-sandbox --disable-gpu',
                '--only-categories=performance,accessibility,best-practices,seo',
                '--quiet',
            ],
            { cwd: root, stdio: 'inherit' },
        );
        if (lighthouse.error) throw lighthouse.error;

        if (lighthouse.status !== 0) {
            status = lighthouse.status ?? 1;
        } else {
            const check = spawnSync(
                process.execPath,
                [resolve(root, 'tools/check-lighthouse.mjs'), output, ...(profile === 'ci' ? ['--ci'] : [])],
                { cwd: root, stdio: 'inherit' },
            );
            status = check.status ?? 1;
        }
    } finally {
        server.kill('SIGTERM');
    }
    process.exitCode = status;
}

main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
});
