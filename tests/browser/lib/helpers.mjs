import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

/** Set the explorer filters and fire the change event the page listens to. */
export async function setFilters(page, { bedrooms = '', availability = '', max_rent = '' } = {}) {
    await page.eval((values) => {
        const form = document.querySelector('#unit-filters');
        Object.entries(values).forEach(([name, value]) => {
            form.elements[name].value = value;
        });
        form.dispatchEvent(new Event('change', { bubbles: true }));
    }, { bedrooms, availability, max_rent });
}

export async function showFloor(page, floor) {
    await page.click(`[data-floor="${floor}"]`);
    await page.waitFor(f => document.querySelector('#floor-title')?.textContent === `Floor ${f}`,
        3000, floor);
}

/** Units drawn on the map, with their matching and selected state. */
export function mapUnits(page) {
    return page.eval(() => [...document.querySelectorAll('.map-unit')].map(group => ({
        number: group.querySelector('.unit-number').textContent.trim(),
        matching: !group.classList.contains('is-filtered'),
        selected: group.getAttribute('aria-pressed') === 'true',
        tabindex: group.getAttribute('tabindex')
    })));
}

/** Unit numbers shown in the "Matching apartments" cards. */
export function cardUnits(page) {
    return page.eval(() => [...document.querySelectorAll('.unit-result-select strong')]
        .map(strong => strong.textContent.replace('Unit ', '').trim()));
}

export function activeLabel(page) {
    return page.eval(() => document.activeElement?.getAttribute('aria-label') || '');
}

/** Wait until the explorer has rendered inventory (or an error). */
export function explorerReady(page) {
    return page.waitFor(() => {
        const explorer = document.querySelector('#apartment-explorer');
        return explorer && explorer.getAttribute('aria-busy') !== 'true' &&
            !explorer.classList.contains('is-loading');
    }, 8000);
}

/** Run axe-core in the page against WCAG 2.0-2.2 A/AA rules. */
export async function runAxe(page) {
    const source = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

    return page.eval(`(async () => {
        // Let one-off entrance animations finish: contrast measured while
        // an element fades in is not what a reader sees.
        await Promise.all(document.getAnimations()
            .filter(animation => animation.effect?.getComputedTiming().iterations !== Infinity)
            .map(animation => animation.finished.catch(() => {})));

        if (!window.axe) { ${source}\n }
        const result = await axe.run(document, {
            runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] }
        });
        return result.violations.map(v =>
            v.id + ' (' + v.impact + '): ' + v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', '));
    })()`);
}
