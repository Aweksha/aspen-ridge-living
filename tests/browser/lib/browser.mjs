// Minimal headless Chrome driver over the DevTools protocol.
// Uses only Node built-ins (fetch, WebSocket) and a local Chrome install.

import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const BASE_URL = (process.env.BASE_URL || 'http://aspen-ridge-living.local').replace(/\/$/, '');

const CHROME = process.env.CHROME_PATH ||
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

export async function launchBrowser() {
    const port = 9300 + Math.floor(Math.random() * 600);
    const profile = mkdtempSync(join(tmpdir(), 'aspen-browser-'));
    const chrome = spawn(CHROME, [
        '--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars',
        `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'
    ], { stdio: 'ignore' });

    const endpoint = `http://127.0.0.1:${port}`;

    for (let i = 0; i < 100; i++) {
        try {
            await fetch(`${endpoint}/json/version`);
            break;
        } catch {
            await sleep(100);
        }
    }

    return {
        async newPage(options = {}) {
            const target = await (await fetch(`${endpoint}/json/new?about:blank`, { method: 'PUT' })).json();
            const page = new Page(target, endpoint);
            await page.init(options);
            return page;
        },
        async close() {
            chrome.kill();
            await sleep(200);
            rmSync(profile, { recursive: true, force: true });
        }
    };
}

class Page {
    constructor(target, endpoint) {
        this.target = target;
        this.endpoint = endpoint;
        this.nextId = 0;
        this.pending = new Map();
        this.listeners = new Set();
        this.problems = [];
    }

    async init({ width = 1440, height = 900, mobile = false, blockedUrls = [] }) {
        this.ws = new WebSocket(this.target.webSocketDebuggerUrl);
        await new Promise((resolve, reject) => {
            this.ws.addEventListener('open', resolve, { once: true });
            this.ws.addEventListener('error', reject, { once: true });
        });

        this.ws.addEventListener('message', ({ data }) => this.receive(JSON.parse(data)));

        await this.send('Page.enable');
        await this.send('Runtime.enable');
        await this.send('Log.enable');
        await this.send('Network.enable');
        await this.send('Emulation.setDeviceMetricsOverride', {
            width, height, deviceScaleFactor: 1, mobile
        });
        await this.block(blockedUrls);
    }

    receive(message) {
        if (message.id && this.pending.has(message.id)) {
            const { resolve, reject, method } = this.pending.get(message.id);
            this.pending.delete(message.id);
            message.error
                ? reject(new Error(`${method}: ${message.error.message}`))
                : resolve(message.result);
            return;
        }

        const { method, params } = message;

        if (method === 'Runtime.exceptionThrown') {
            this.problems.push(`exception: ${params.exceptionDetails.exception?.description}`);
        } else if (method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(params.type)) {
            this.problems.push(`console.${params.type}: ` +
                params.args.map(arg => arg.value ?? arg.description).join(' '));
        } else if (method === 'Log.entryAdded' && params.entry.level === 'error') {
            this.problems.push(`log: ${params.entry.text} ${params.entry.url || ''}`.trim());
        }

        this.listeners.forEach(listener => listener(message));
    }

    send(method, params = {}) {
        const id = ++this.nextId;
        return new Promise((resolve, reject) => {
            this.pending.set(id, { resolve, reject, method });
            this.ws.send(JSON.stringify({ id, method, params }));
        });
    }

    async block(urls) {
        await this.send('Network.setBlockedURLs', { urls });
    }

    /** Navigate and wait for load plus a short settle for API calls. */
    async goto(path, settle = 1200) {
        const url = path.startsWith('http') ? path : BASE_URL + path;
        const loaded = new Promise(resolve => {
            const listener = message => {
                if (message.method === 'Page.loadEventFired') {
                    this.listeners.delete(listener);
                    resolve();
                }
            };
            this.listeners.add(listener);
        });

        await this.send('Page.navigate', { url });
        await loaded;
        await sleep(settle);
    }

    /** Run a function in the page and return its (JSON) result. */
    async eval(fn, ...args) {
        const expression = typeof fn === 'function'
            ? `(${fn})(...${JSON.stringify(args)})`
            : fn;
        const result = await this.send('Runtime.evaluate', {
            expression, awaitPromise: true, returnByValue: true
        });

        if (result.exceptionDetails) {
            throw new Error(result.exceptionDetails.exception?.description ||
                result.exceptionDetails.text);
        }

        return result.result.value;
    }

    /** Wait until fn() returns a truthy value in the page. */
    async waitFor(fn, timeout = 5000, ...args) {
        const start = Date.now();

        while (Date.now() - start < timeout) {
            const value = await this.eval(fn, ...args);
            if (value) return value;
            await sleep(50);
        }

        throw new Error(`Timed out waiting for ${fn}`);
    }

    async click(selector) {
        const found = await this.eval(sel => {
            const element = document.querySelector(sel);
            if (!element) return false;
            element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
            return true;
        }, selector);

        if (!found) throw new Error(`No element matches ${selector}`);
        await sleep(150);
    }

    /** Send a real key press through the browser's input pipeline. */
    async press(key) {
        const codes = {
            Tab: 9, Enter: 13, Escape: 27, ' ': 32, End: 35, Home: 36,
            ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40
        };
        const text = key === 'Enter' ? '\r' : key === ' ' ? ' ' : undefined;

        await this.send('Input.dispatchKeyEvent', {
            type: 'keyDown', key, code: key === ' ' ? 'Space' : key,
            windowsVirtualKeyCode: codes[key] || 0, text
        });
        await this.send('Input.dispatchKeyEvent', {
            type: 'keyUp', key, code: key === ' ' ? 'Space' : key,
            windowsVirtualKeyCode: codes[key] || 0
        });
        await sleep(100);
    }

    async screenshot(path, { fullPage = false } = {}) {
        const params = { format: 'png' };

        if (fullPage) {
            const { cssContentSize, cssLayoutViewport } = await this.send('Page.getLayoutMetrics');
            params.captureBeyondViewport = true;
            params.clip = {
                x: 0, y: 0,
                width: cssLayoutViewport.clientWidth,
                height: Math.ceil(cssContentSize.height),
                scale: 1
            };
        }

        const { data } = await this.send('Page.captureScreenshot', params);
        writeFileSync(path, Buffer.from(data, 'base64'));
    }

    async close() {
        this.ws.close();
        await fetch(`${this.endpoint}/json/close/${this.target.id}`).catch(() => {});
    }
}

/**
 * Fetch JSON from the site's REST API.
 *
 * For a static export, set API_URL to its api/units.json snapshot. The
 * snapshot has no server, so filters are applied here with the rules
 * documented in docs/api.md.
 */
export async function api(path) {
    if (process.env.API_URL) return staticApi(path);

    const response = await fetch(`${BASE_URL}/wp-json/aspen/v1${path}`);
    if (!response.ok) throw new Error(`API ${path}: HTTP ${response.status}`);
    return response.json();
}

async function staticApi(path) {
    const response = await fetch(process.env.API_URL);
    if (!response.ok) throw new Error(`API snapshot: HTTP ${response.status}`);

    const { units } = await response.json();
    const url = new URL(path, 'http://snapshot');
    const single = url.pathname.match(/^\/units\/(\d{3})$/);

    if (single) {
        const unit = units.find(u => u.unit_number === single[1]);
        if (!unit) throw new Error(`API ${path}: HTTP 404`);
        return unit;
    }

    const q = url.searchParams;
    const matches = units.filter(unit =>
        (!q.has('floor') || unit.floor === Number(q.get('floor'))) &&
        (!q.has('bedrooms') || unit.bedrooms === Number(q.get('bedrooms'))) &&
        (!q.has('availability') || unit.availability === q.get('availability')) &&
        (!q.has('max_rent') || unit.monthly_rent <= Number(q.get('max_rent'))));

    return { count: matches.length, units: matches };
}
