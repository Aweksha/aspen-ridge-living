#!/usr/bin/env node
//
// Preview a static export the way GitHub Pages serves it: under a sub-path,
// with directory index.html files and 404.html for missing pages.
//
// Usage: node scripts/serve-static.mjs [dir] [port] [sub-path]
//   defaults: dist/site 8090 /aspen-ridge-living/

import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';

const [dir = 'dist/site', port = '8090', prefix = '/aspen-ridge-living/'] = process.argv.slice(2);

const types = {
    '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
    '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
    '.webp': 'image/webp', '.jpg': 'image/jpeg', '.ico': 'image/x-icon'
};

function send(response, status, file) {
    response.writeHead(status, { 'Content-Type': types[extname(file)] || 'application/octet-stream' });
    response.end(readFileSync(file));
}

createServer((request, response) => {
    const url = new URL(request.url, 'http://localhost');
    const notFound = join(dir, '404.html');

    if (!url.pathname.startsWith(prefix)) {
        return send(response, 404, notFound);
    }

    let path = normalize(decodeURIComponent(url.pathname.slice(prefix.length)));
    if (path.startsWith('..')) return send(response, 404, notFound);

    let file = join(dir, path);
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');

    existsSync(file) ? send(response, 200, file) : send(response, 404, notFound);
}).listen(Number(port), '127.0.0.1', () => {
    console.log(`Serving ${dir} at http://127.0.0.1:${port}${prefix}`);
});
