// Browser tests for unit pages, the 404 page and automated accessibility.
// Run: npm run test:browser

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

import { api, launchBrowser } from './lib/browser.mjs';
import { explorerReady, runAxe, setFilters } from './lib/helpers.mjs';

let browser;

before(async () => {
    browser = await launchBrowser();
});

after(() => browser?.close());

describe('unit pages', () => {
    it('load every unit with its floor plan and no console errors', async () => {
        const { units } = await api('/units');
        const page = await browser.newPage();

        for (const unit of units) {
            await page.goto(unit.permalink, 300);

            const result = await page.eval(() => {
                const image = document.querySelector('.unit-floor-plan-image');
                return {
                    heading: document.querySelector('h1')?.textContent.trim(),
                    image: image ? image.complete && image.naturalWidth > 0 : null
                };
            });

            assert.equal(result.heading, `Unit ${unit.unit_number}`);

            if (unit.floor_plan_image) {
                assert.equal(result.image, true, `floor plan loads for ${unit.unit_number}`);
            }
        }

        assert.deepEqual(page.problems, []);
        await page.close();
    });

    it('link back to the floor map with the unit selected', async () => {
        const page = await browser.newPage();
        await page.goto('/apartments/unit-203/', 300);

        await page.click('.unit-map-link');
        await page.waitFor(() => location.search === '?apartment=203');
        await explorerReady(page);

        const selected = await page.eval(() =>
            document.querySelector('.map-unit[aria-pressed="true"] .unit-number')?.textContent.trim());
        assert.equal(selected, '203');

        await page.close();
    });
});

describe('404 page', () => {
    it('returns the not-found template with a way back', async () => {
        const page = await browser.newPage();
        await page.goto('/no-such-page/', 300);

        assert.equal(await page.eval(() => document.querySelector('h1').textContent),
            "This page isn't here");
        assert.equal(await page.eval(() =>
            document.querySelector('meta[name="robots"]').content.includes('noindex')), true);

        await page.close();
    });
});

describe('accessibility (axe-core, WCAG 2.2 A/AA)', () => {
    const cases = [
        ['home page', '/', null],
        ['home page with a unit selected', '/?apartment=105', null],
        ['home page with no matches', '/', page => setFilters(page, { bedrooms: '3', availability: 'reserved' })],
        ['home page with the menu open at 390px', '/', page => page.click('.nav-toggle'), { width: 390, height: 844, mobile: true }],
        ['unit page', '/apartments/unit-205/', null],
        ['404 page', '/no-such-page/', null]
    ];

    for (const [name, path, prepare, options] of cases) {
        it(`has no violations: ${name}`, async () => {
            const page = await browser.newPage(options);
            await page.goto(path, 300);

            if (path === '/' || path.startsWith('/?')) await explorerReady(page);
            if (prepare) await prepare(page);

            assert.deepEqual(await runAxe(page), []);
            await page.close();
        });
    }
});
