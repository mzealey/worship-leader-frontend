#!/usr/bin/env node
/**
 * Tiny static server for the built www output, used by the Lighthouse CI gate.
 * Supports gzip so local runs behave similarly to GitHub Pages / production.
 */
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { createGzip } from 'node:zlib';

const root = resolve(process.argv[2] ?? 'build/www');
const port = Number(process.argv[3] ?? 4173);
const host = process.argv[4] ?? '127.0.0.1';

const mime_types = {
    '.css': 'text/css; charset=utf-8',
    '.html': 'text/html; charset=utf-8',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.js': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.mp3': 'audio/mpeg',
    '.png': 'image/png',
    '.svg': 'image/svg+xml',
    '.ttf': 'font/ttf',
    '.wasm': 'application/wasm',
    '.webmanifest': 'application/manifest+json',
    '.woff2': 'font/woff2',
};

const is_compressible = (file) => /\.(?:html|js|css|json|svg|webmanifest)$/.test(file);

createServer(async (req, res) => {
    try {
        const pathname = decodeURIComponent(new URL(req.url ?? '/', `http://${host}`).pathname);
        let file = resolve(join(root, pathname));
        if (file !== root && !file.startsWith(root + sep)) {
            res.writeHead(403).end();
            return;
        }

        const info = await stat(file);
        if (info.isDirectory()) file = join(file, 'index.html');

        const headers = {
            'cache-control': 'no-store',
            'content-type': mime_types[extname(file)] ?? 'application/octet-stream',
        };

        if (is_compressible(file) && /gzip/.test(req.headers['accept-encoding'] ?? '')) {
            res.writeHead(200, { ...headers, 'content-encoding': 'gzip', vary: 'Accept-Encoding' });
            if (req.method === 'HEAD') {
                res.end();
                return;
            }
            createReadStream(file).pipe(createGzip()).pipe(res);
        } else {
            res.writeHead(200, headers);
            if (req.method === 'HEAD') {
                res.end();
                return;
            }
            createReadStream(file).pipe(res);
        }
    } catch {
        res.writeHead(404).end('Not found');
    }
}).listen(port, host, () => {
    console.log(`Serving ${root} at http://${host}:${port}/`);
});
