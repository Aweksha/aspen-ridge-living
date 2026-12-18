// Browser tests for the apartment explorer on the home page.
// Run: npm run test:browser   (BASE_URL defaults to the Local site)

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

import { api, launchBrowser } from './lib/browser.mjs';
import {
    activeLabel,
    cardUnits,
    explorerReady,
    mapUnits,
    setFilters,
    showFloor
} from './lib/helpers.mjs';

let browser;
let inventory;

before(async () => {
    browser = await launchBrowser();
    inventory = (await api('/units')).units;
});

after(() => browser?.close());

async function openExplorer(options = {}, path = '/') {
    const page = await browser.newPage(options);
    await page.goto(path);
    await explorerReady(page);
    return page;
}

const sorted = list => [...list].sort();

describe('floors', () => {
    it('shows the six units of each floor, matching the API', async () => {
        const page = await openExplorer();

        for (const floor of [1, 2]) {
            await showFloor(page, floor);

            const expected = inventory
                .filter(unit => unit.floor === floor)
                .map(unit => unit.unit_number);

            assert.equal(expected.length, 6, `API has six units on floor ${floor}`);
            assert.deepEqual(sorted((await mapUnits(page)).map(u => u.number)), sorted(expected));
            assert.deepEqual(sorted(await cardUnits(page)), sorted(expected));
        }

        assert.deepEqual(page.problems, []);
        await page.close();
    });
});

describe('filters', () => {
    const combinations = [
        { bedrooms: '0' },
        { bedrooms: '2' },
        { availability: 'available' },
        { availability: 'reserved' },
        { max_rent: '2000' },
        { bedrooms: '1', availability: 'available' },
        { bedrooms: '2', availability: 'available', max_rent: '2500' }
    ];

    it('match what the API returns for the same filters on each floor', async () => {
        const page = await openExplorer();

        for (const filters of combinations) {
            await setFilters(page, filters);

            for (const floor of [1, 2]) {
                await showFloor(page, floor);

                const query = new URLSearchParams({ ...filters, floor }).toString();
                const expected = (await api(`/units?${query}`)).units.map(u => u.unit_number);
                const label = `${query}`;

                const onMap = (await mapUnits(page)).filter(u => u.matching).map(u => u.number);
                assert.deepEqual(sorted(onMap), sorted(expected), `map: ${label}`);
                assert.deepEqual(sorted(await cardUnits(page)), sorted(expected), `cards: ${label}`);

                const count = await page.eval(() =>
                    document.querySelector('#inventory-count').textContent);
                assert.match(count, new RegExp(`^${expected.length} of 6 apartments on Floor ${floor} match`), label);
            }
        }

        assert.deepEqual(page.problems, []);
        await page.close();
    });

    it('shows an empty state that can switch floors or reset', async () => {
        const page = await openExplorer();

        // No 3-bedroom is available on floor 1, but Unit 206 is on floor 2.
        await setFilters(page, { bedrooms: '3', availability: 'available' });

        const message = await page.eval(() => document.querySelector('#unit-results').innerText);
        assert.match(message, /No apartments match/);
        assert.match(message, /Floor 2 has 1/);

        await page.click('#unit-results .explorer-message .button:not(.button-outline)');
        assert.equal(await page.eval(() => document.querySelector('#floor-title').textContent), 'Floor 2');
        assert.deepEqual(await cardUnits(page), ['206']);

        // Nothing anywhere: a 2-bedroom under $1,500.
        await setFilters(page, { bedrooms: '2', max_rent: '1500' });
        assert.match(await page.eval(() => document.querySelector('#unit-results').innerText),
            /No apartment in the building fits these filters/);

        await page.click('#unit-results .button-outline');
        await page.waitFor(() => document.querySelectorAll('.unit-result').length === 6);

        await page.close();
    });
});

describe('selection', () => {
    it('shows the selected unit details from the API', async () => {
        const page = await openExplorer();

        for (const unit of inventory.filter(u => u.floor === 1)) {
            await page.eval(number => {
                [...document.querySelectorAll('.map-unit')]
                    .find(g => g.querySelector('.unit-number').textContent.trim() === number)
                    .dispatchEvent(new MouseEvent('click', { bubbles: true }));
            }, unit.unit_number);

            const details = await page.eval(() => document.querySelector('#unit-details').innerText);
            const rent = '$' + unit.monthly_rent.toLocaleString('en-US');

            assert.match(details, new RegExp(`Unit ${unit.unit_number}`));
            assert.ok(details.includes(`${rent} / month`), `rent for ${unit.unit_number}`);
            assert.ok(details.includes(`${unit.square_footage.toLocaleString('en-US')}`),
                `square feet for ${unit.unit_number}`);
            unit.amenities.forEach(amenity =>
                assert.ok(details.includes(amenity), `${amenity} for ${unit.unit_number}`));

            const link = await page.eval(() => document.querySelector('.unit-detail-link')?.href);
            assert.equal(link, unit.permalink);
        }

        await page.close();
    });

    it('opens the unit named in ?apartment= on its floor', async () => {
        const page = await openExplorer({}, '/?apartment=205#apartments');

        assert.equal(await page.eval(() => document.querySelector('#floor-title').textContent), 'Floor 2');
        const selected = (await mapUnits(page)).find(u => u.selected);
        assert.equal(selected?.number, '205');

        await page.close();
    });
});

describe('keyboard', () => {
    it('reaches the map in one tab stop and moves with arrow keys', async () => {
        const page = await openExplorer();

        const stops = (await mapUnits(page)).filter(u => u.tabindex === '0');
        assert.equal(stops.length, 1, 'exactly one map unit is in the tab order');

        await page.eval(() => document.querySelector('[data-floor="2"]').focus());
        await page.press('Tab');
        assert.match(await activeLabel(page), /^Unit 101 /);

        await page.press('ArrowRight');
        assert.match(await activeLabel(page), /^Unit 102 /);

        await page.press('ArrowDown');
        assert.match(await activeLabel(page), /^Unit 105 /);

        await page.press('End');
        assert.match(await activeLabel(page), /^Unit 106 /);

        await page.press('Home');
        assert.match(await activeLabel(page), /^Unit 101 /);

        await page.press('ArrowDown');
        await page.press('Enter');
        assert.match(await activeLabel(page), /^Unit 104 /);
        assert.equal(await page.eval(() => document.querySelector('#unit-details h3').textContent), 'Unit 104');

        const announcement = await page.waitFor(() =>
            document.querySelector('#explorer-announcer').textContent);
        assert.match(announcement, /^Unit 104 selected/);

        await page.close();
    });

    it('skips units that do not match the filters', async () => {
        const page = await openExplorer();

        // Floor 1 available units: 101, 102, 105.
        await setFilters(page, { availability: 'available' });
        await page.eval(() => document.querySelector('.map-unit[tabindex="0"]').focus());

        await page.press('ArrowDown');          // 104 is reserved
        assert.match(await activeLabel(page), /^Unit 101 /);

        await page.press('ArrowRight');
        await page.press('ArrowRight');         // 103 is occupied
        assert.match(await activeLabel(page), /^Unit 102 /);

        await page.press('ArrowDown');
        assert.match(await activeLabel(page), /^Unit 105 /);

        await page.close();
    });
});

describe('loading and errors', () => {
    it('shows an error with a working retry when the API fails', async () => {
        // Block both the live REST API and a static export's JSON snapshot.
        const page = await browser.newPage({ blockedUrls: ['*wp-json/aspen*', '*api/units.json*'] });
        await page.goto('/', 1500);

        const details = await page.eval(() => document.querySelector('#unit-details').innerText);
        assert.match(details, /Apartment availability could not load/);
        assert.equal(await page.eval(() => document.activeElement.tagName), 'BODY',
            'a failed first load does not move focus');

        await page.block([]);
        await page.eval(() => document.querySelector('#unit-details .button').focus());
        await page.press('Enter');
        await explorerReady(page);

        assert.equal((await cardUnits(page)).length, 6);
        await page.close();
    });
});

describe('mobile layout', () => {
    it('has no horizontal overflow, a fitting map and a working menu at 390px', async () => {
        const page = await openExplorer({ width: 390, height: 844, mobile: true });

        const [viewport, scrollWidth] = await page.eval(() =>
            [innerWidth, document.documentElement.scrollWidth]);
        assert.equal(scrollWidth, viewport);

        const navHidden = () => page.eval(() =>
            getComputedStyle(document.querySelector('#primary-nav')).display === 'none');

        assert.equal(await navHidden(), true, 'menu starts closed');
        await page.click('.nav-toggle');
        assert.equal(await navHidden(), false, 'menu opens');
        await page.press('Escape');
        assert.equal(await navHidden(), true, 'Escape closes the menu');
        assert.equal(await page.eval(() => document.activeElement.className), 'nav-toggle');

        // The whole floor fits: no sideways scrolling, so no extra tab stop.
        const map = await page.eval(() => {
            const region = document.querySelector('.map-scroll');
            return [region.scrollWidth > region.clientWidth, region.getAttribute('tabindex')];
        });
        assert.deepEqual(map, [false, null], 'map fits the screen without scrolling');

        assert.deepEqual(page.problems, []);
        await page.close();
    });
});
