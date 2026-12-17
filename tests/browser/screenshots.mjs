// Regenerate the README screenshots in screenshots/.
// Run: npm run screenshots   (BASE_URL defaults to the Local site)

import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { launchBrowser } from './lib/browser.mjs';
import { explorerReady, setFilters } from './lib/helpers.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '../../screenshots');
mkdirSync(OUT, { recursive: true });

const desktop = { width: 1440, height: 900 };
const mobile = { width: 390, height: 844, mobile: true };

const shots = [
    ['home-desktop.png', desktop, '/', null],
    ['explorer-desktop.png', desktop, '/?apartment=205', page =>
        page.eval(() => document.querySelector('#apartments .explorer-toolbar').scrollIntoView())],
    ['explorer-empty-state.png', desktop, '/', async page => {
        await setFilters(page, { bedrooms: '3', availability: 'available' });
        await page.eval(() => document.querySelector('.inventory-results').scrollIntoView({ block: 'center' }));
    }],
    ['unit-page-desktop.png', desktop, '/apartments/unit-205/', null],
    ['home-mobile.png', mobile, '/', null],
    ['explorer-mobile.png', mobile, '/?apartment=104', page =>
        page.eval(() => document.querySelector('.explorer-toolbar').scrollIntoView())],
    ['menu-mobile.png', mobile, '/', page => page.click('.nav-toggle')]
];

const browser = await launchBrowser();

try {
    for (const [file, viewport, path, prepare] of shots) {
        const page = await browser.newPage(viewport);
        await page.goto(path, 600);

        if (await page.eval(() => !!document.querySelector('#apartment-explorer'))) {
            await explorerReady(page);
        }

        if (prepare) await prepare(page);
        await new Promise(resolve => setTimeout(resolve, 400));

        await page.screenshot(join(OUT, file));
        console.log(`screenshots/${file}`);
        await page.close();
    }
} finally {
    await browser.close();
}
