#!/usr/bin/env node
//
// Export the running WordPress site as static files for GitHub Pages.
//
// Usage:
//   node scripts/export-static.mjs --base https://aweksha.github.io/aspen-ridge-living/ \
//        [--source http://aspen-ridge-living.local] [--out dist/site]
//
// WordPress stays the authoring backend. This renders the home page, every
// unit page and the 404 page, rewrites URLs to --base, saves the REST API
// response as api/units.json for the explorer, copies every referenced
// theme and upload file, then checks that every internal link resolves.

import { mkdirSync, rmSync, writeFileSync, existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { parseArgs } from 'node:util';

const { values: args } = parseArgs({
    options: {
        source: { type: 'string', default: 'http://aspen-ridge-living.local' },
        base: { type: 'string' },
        out: { type: 'string', default: 'dist/site' }
    }
});

if (!args.base) {
    console.error('Usage: node scripts/export-static.mjs --base https://user.github.io/repo/ [--source URL] [--out DIR]');
    process.exit(1);
}

const SOURCE = args.source.replace(/\/$/, '');
const BASE = args.base.endsWith('/') ? args.base : `${args.base}/`;
const OUT = args.out;
const API_FILE = 'api/units.json';

const assets = new Set();

function rewrite(text) {
    const escapedSource = SOURCE.replaceAll('/', '\\/');
    const escapedBase = BASE.replaceAll('/', '\\/');

    return text
        .replaceAll(`${SOURCE}/`, BASE)
        .replaceAll(SOURCE, BASE.slice(0, -1))
        .replaceAll(`${escapedSource}\\/`, escapedBase)
        .replaceAll(escapedSource, escapedBase.slice(0, -2));
}

/** Remember every theme, upload or core file the text refers to. */
function collectAssets(text) {
    const pattern = new RegExp(
        `${SOURCE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(/wp-(?:content|includes)/[^"'\\s,)<>]+)`,
        'g'
    );

    for (const match of text.matchAll(pattern)) {
        assets.add(match[1].split('?')[0].split('#')[0]);
    }
}

function write(path, content) {
    const target = join(OUT, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content);
}

async function get(path, { allow404 = false } = {}) {
    const response = await fetch(SOURCE + path, { redirect: 'manual' });

    if (!response.ok && !(allow404 && response.status === 404)) {
        throw new Error(`${path}: HTTP ${response.status}`);
    }

    return response;
}

async function exportPage(path, file, options) {
    let html = await (await get(path, options)).text();

    if (!/<meta name=['"]robots['"][^>]*noindex/.test(html)) {
        throw new Error(`${path} has no noindex robots tag. Check Settings > Reading.`);
    }

    collectAssets(html);
    html = rewrite(html);

    // The explorer reads its data from a static snapshot of the API.
    html = html.replace(/data-api="[^"]*"/, `data-api="${BASE}${API_FILE}"`);

    write(file, html);
    return file;
}

async function exportAsset(path) {
    const response = await get(path);
    const buffer = Buffer.from(await response.arrayBuffer());

    if (path.endsWith('.css')) {
        // Follow url(...) references inside stylesheets.
        const css = buffer.toString('utf8');
        for (const [, ref] of css.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) {
            if (/^(data:|https?:|#)/.test(ref)) continue;
            const resolved = new URL(ref, SOURCE + path).pathname;
            if (!assets.has(resolved)) {
                assets.add(resolved);
                await exportAsset(resolved);
            }
        }
    }

    write(path, buffer);
}

/** Every internal URL in the output must map to a file. */
function verify() {
    const problems = [];
    const files = [];

    const walk = dir => readdirSync(dir).forEach(name => {
        const path = join(dir, name);
        statSync(path).isDirectory() ? walk(path) : files.push(path);
    });
    walk(OUT);

    for (const file of files.filter(f => /\.(html|json|css)$/.test(f))) {
        const text = readFileSync(file, 'utf8');

        if (text.includes(SOURCE) || text.includes(SOURCE.replaceAll('/', '\\/'))) {
            problems.push(`${relative(OUT, file)} still contains ${SOURCE}`);
        }

        const basePattern = new RegExp(`${BASE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^"'\\s,)<>]*`, 'g');

        for (const [url] of text.matchAll(basePattern)) {
            let path = url.slice(BASE.length).split('#')[0].split('?')[0];
            if (path === '' || path.endsWith('/')) path += 'index.html';
            if (!existsSync(join(OUT, decodeURIComponent(path)))) {
                problems.push(`${relative(OUT, file)} links to missing ${url}`);
            }
        }
    }

    return { problems: [...new Set(problems)], files: files.length };
}

// Export ----------------------------------------------------------------------

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const data = await (await get('/wp-json/aspen/v1/units')).json();
const json = JSON.stringify(data);
collectAssets(json);
write(API_FILE, rewrite(json));

const pages = ['/', ...data.units.map(unit => new URL(unit.permalink).pathname)];

for (const path of pages) {
    await exportPage(path, join(path, 'index.html'));
}

await exportPage('/static-export-not-found/', '404.html', { allow404: true });

for (const path of [...assets]) {
    await exportAsset(path);
}

// Serve files as-is: no Jekyll processing on GitHub Pages.
write('.nojekyll', '');

const { problems, files } = verify();

console.log(`Exported ${pages.length} pages, 404.html, ${API_FILE} and ${assets.size} assets (${files} files) to ${OUT}`);
console.log(`Base URL: ${BASE}`);

if (problems.length) {
    console.error(`\n${problems.length} problem(s):\n` + problems.join('\n'));
    process.exit(1);
}

console.log('All internal links resolve.');
