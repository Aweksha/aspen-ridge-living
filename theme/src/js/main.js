import { fetchUnits } from './api.js';
import { filterUnits } from './filters.js';
import { renderFloorMap } from './floor-map.js';
import {
    bedroomLabel,
    currency,
    isSafeUrl,
    statusLabel
} from './format.js';

const explorer = document.querySelector('#apartment-explorer');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// Filters are remembered for the browser tab, so "View on floor map" from
// a unit page returns to the same filtered view.
const FILTER_KEY = 'aspen-explorer-filters';

function readStoredFilters() {
    try {
        return JSON.parse(sessionStorage.getItem(FILTER_KEY)) || {};
    } catch {
        return {};
    }
}

function storeFilters(filters) {
    try {
        sessionStorage.setItem(FILTER_KEY, JSON.stringify(filters));
    } catch {
        // Storage can be unavailable (private mode); filters just reset.
    }
}

function element(tag, className, text) {
    const node = document.createElement(tag);

    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;

    return node;
}

function button(className, text, onClick) {
    const node = element('button', className, text);
    node.type = 'button';
    node.addEventListener('click', onClick);

    return node;
}

function unitLink(unit, className, text) {
    if (!isSafeUrl(unit.permalink)) return null;

    const link = element('a', className, text);
    link.href = unit.permalink;

    return link;
}

function initializeExplorer() {
    const form = document.querySelector('#unit-filters');
    const map = document.querySelector('#map-units');
    const details = document.querySelector('#unit-details');
    const results = document.querySelector('#unit-results');
    const count = document.querySelector('#inventory-count');
    const floorTitle = document.querySelector('#floor-title');
    const floorButtons = explorer.querySelectorAll('[data-floor]');
    const floorSelector = explorer.querySelector('.floor-selector');
    const announcer = document.querySelector('#explorer-announcer');
    const mapScroll = explorer.querySelector('.map-scroll');

    const state = {
        status: 'loading',
        units: [],
        floor: 1,
        selected: null,
        pulseId: null
    };

    // Id of the unit the details panel last showed (undefined before the
    // first render, so the initial content does not animate in).
    let shownId;

    function currentFilters() {
        return Object.fromEntries(new FormData(form));
    }

    function setFloor(floor) {
        state.floor = floor;
        state.selected = null;
        render();
    }

    // Short screen reader message; the details panel itself is not live,
    // so a selection is not read out in full.
    function announce(message) {
        if (!announcer) return;

        announcer.textContent = '';
        requestAnimationFrame(() => {
            announcer.textContent = message;
        });
    }

    function selectUnit(unit, focusMap = false) {
        state.selected = unit;
        state.pulseId = unit.id;
        render();
        state.pulseId = null;

        announce(`Unit ${unit.unit_number} selected: ` +
            `${bedroomLabel(unit.bedrooms)}, ${unit.availability}, ` +
            `${currency.format(unit.monthly_rent)} per month.`);

        if (focusMap) {
            map.querySelector('.is-selected')?.focus();
        }
    }

    function renderFloorPlan(unit) {
        if (!unit.floor_plan_image || !isSafeUrl(unit.floor_plan_image)) {
            return null;
        }

        const figure = element('figure', 'unit-detail-plan is-loading');
        const image = element('img');

        // A placeholder holds the plan's space until the image arrives.
        const loaded = () => figure.classList.remove('is-loading');
        image.addEventListener('load', loaded, { once: true });
        image.addEventListener('error', loaded, { once: true });

        image.src = unit.floor_plan_image;

        if (unit.floor_plan_srcset) {
            image.srcset = unit.floor_plan_srcset;
            image.sizes = '(max-width: 1024px) 90vw, 360px';
        }
        image.alt = unit.floor_plan_alt ||
            `Illustrative floor plan for Unit ${unit.unit_number}`;
        image.loading = 'lazy';
        image.decoding = 'async';

        figure.append(
            image,
            element('figcaption', '', 'Illustrative layout. Not drawn to scale.')
        );

        return figure;
    }

    function renderDetails(unit, matchingCount) {
        details.replaceChildren();

        if (!unit) {
            details.append(
                element('h3', '', 'No apartment selected'),
                element('p', '', matchingCount === 0
                    ? `Nothing on Floor ${state.floor} matches your filters yet.`
                    : 'Choose a matching apartment on the map.')
            );
            return;
        }

        const heading = element('div', 'unit-detail-heading');

        heading.append(
            element('span', `unit-badge status-${unit.availability}`,
                statusLabel(unit.availability)),
            element('h3', '', `Unit ${unit.unit_number}`),
            element('p', '', `Building A · Floor ${unit.floor}`)
        );

        const price = element('p', 'unit-price',
            `${currency.format(unit.monthly_rent)} / month`);

        const specs = element('dl', 'unit-specs');

        [
            ['Bedrooms', unit.bedrooms === 0 ? 'Studio' : unit.bedrooms],
            ['Bathrooms', unit.bathrooms],
            ['Square feet', unit.square_footage.toLocaleString()]
        ].forEach(([label, value]) => {
            const item = element('div');

            item.append(
                element('dt', '', label),
                element('dd', '', String(value))
            );

            specs.append(item);
        });

        const amenities = element('ul', 'unit-amenities');

        unit.amenities.forEach(amenity => {
            amenities.append(element('li', '', amenity));
        });

        details.append(heading, price,
            element('p', 'unit-price-note', 'Sample rent for a fictional property.'));

        const plan = renderFloorPlan(unit);
        if (plan) details.append(plan);

        details.append(
            specs,
            element('h4', '', 'Apartment features'),
            amenities
        );

        const link = unitLink(unit, 'button unit-detail-link',
            `View Unit ${unit.unit_number} details`);

        if (link) details.append(link);
    }

    // Crossfade the panel when it switches to a different unit, so the eye
    // follows the change instead of seeing a hard cut.
    function transitionDetails() {
        const id = state.selected?.id ?? null;

        if (shownId !== undefined && id !== shownId && !reducedMotion.matches &&
            typeof details.animate === 'function') {
            details.getAnimations().forEach(animation => animation.cancel());
            details.animate([
                { opacity: 0, filter: 'blur(4px)', transform: 'translateY(6px)' },
                { opacity: 1, filter: 'blur(0)', transform: 'none' }
            ], { duration: 280, easing: 'cubic-bezier(.2, .7, .2, 1)' });
        }

        shownId = id;
    }

    function renderEmpty(filters) {
        const otherFloor = state.floor === 1 ? 2 : 1;
        const otherMatches = filterUnits(state.units, otherFloor, filters).length;

        const box = element('div', 'explorer-message');
        const actions = element('div', 'explorer-message-actions');

        actions.append(
            button('button button-outline', 'Reset filters', () => form.reset())
        );

        if (otherMatches > 0) {
            actions.append(button('button',
                `See ${otherMatches} on Floor ${otherFloor}`,
                () => setFloor(otherFloor)));
        }

        box.append(
            element('h4', '', 'No apartments match'),
            element('p', '', otherMatches > 0
                ? `Nothing on Floor ${state.floor} fits these filters, but Floor ${otherFloor} has ${otherMatches}.`
                : 'No apartment in the building fits these filters. Try a higher budget or fewer filters.'),
            actions
        );

        results.replaceChildren(box);
    }

    function renderResults(units, filters) {
        results.replaceChildren();

        if (!units.length) {
            renderEmpty(filters);
            return;
        }

        units.forEach(unit => {
            const selected = state.selected?.id === unit.id;
            const card = element('article',
                selected ? 'unit-result is-selected' : 'unit-result');

            const select = element('button', 'unit-result-select');
            select.type = 'button';
            select.setAttribute('aria-pressed', String(selected));

            select.append(
                element('span',
                    `unit-badge status-${unit.availability}`,
                    statusLabel(unit.availability)),
                element('strong', '', `Unit ${unit.unit_number}`),
                element('span', '', bedroomLabel(unit.bedrooms)),
                element('span', '',
                    `${currency.format(unit.monthly_rent)} / month`)
            );

            select.addEventListener('click', () => {
                selectUnit(unit, true);
            });

            card.append(select);

            const link = unitLink(unit, 'unit-result-link', 'View details');

            if (link) {
                // Visible text stays first so the accessible name contains it.
                link.append(element('span', 'visually-hidden',
                    ` for Unit ${unit.unit_number}`));
                card.append(link);
            }

            results.append(card);
        });
    }

    function render() {
        if (state.status !== 'ready') return;

        const filters = currentFilters();

        const floorUnits = state.units.filter(
            unit => Number(unit.floor) === state.floor
        );

        const matching = filterUnits(state.units, state.floor, filters);

        if (!matching.some(unit => unit.id === state.selected?.id)) {
            state.selected = matching[0] || null;
        }

        floorTitle.textContent = `Floor ${state.floor}`;

        count.textContent =
            `${matching.length} of ${floorUnits.length} apartments on Floor ${state.floor} match`;

        floorButtons.forEach(floorButton => {
            floorButton.setAttribute('aria-pressed',
                String(Number(floorButton.dataset.floor) === state.floor));
        });

        // Drives the sliding highlight behind the pressed floor button.
        if (floorSelector) floorSelector.dataset.active = String(state.floor);

        renderFloorMap(
            map,
            floorUnits,
            matching,
            state.selected,
            unit => selectUnit(unit, true),
            { pulseId: state.pulseId }
        );

        renderDetails(state.selected, matching.length);
        transitionDetails();
        renderResults(matching, filters);
    }

    function renderLoading() {
        state.status = 'loading';
        explorer.setAttribute('aria-busy', 'true');
        explorer.classList.add('is-loading');
        count.textContent = 'Loading apartments…';
        map.replaceChildren();

        const skeleton = element('div', 'skeleton');
        skeleton.setAttribute('aria-hidden', 'true');
        skeleton.append(
            element('span', 'skeleton-line is-short'),
            element('span', 'skeleton-line is-title'),
            element('span', 'skeleton-line'),
            element('span', 'skeleton-block')
        );
        details.replaceChildren(skeleton);

        results.replaceChildren(...Array.from({ length: 3 }, () => {
            const card = element('div', 'unit-result is-skeleton');
            card.setAttribute('aria-hidden', 'true');
            return card;
        }));
    }

    function renderError(restoreFocus) {
        state.status = 'error';
        explorer.removeAttribute('aria-busy');
        explorer.classList.remove('is-loading');
        count.textContent = 'Apartment inventory could not be loaded.';
        map.replaceChildren();
        results.replaceChildren();

        const box = element('div', 'explorer-message is-error');
        box.setAttribute('role', 'alert');

        const actions = element('div', 'explorer-message-actions');
        const retry = button('button', 'Try again', load);
        actions.append(retry);

        box.append(
            element('h3', '', 'Apartment availability could not load'),
            element('p', '',
                'We could not load the apartment inventory. Check your connection and try again.'),
            actions
        );

        details.replaceChildren(box);
        if (restoreFocus) retry.focus({ preventScroll: true });
    }

    async function load() {
        // Keep focus on the retry button when a retry fails again.
        const retrying = details.contains(document.activeElement);

        renderLoading();

        try {
            const units = await fetchUnits(explorer.dataset.api);

            state.units = units;
            state.status = 'ready';
            explorer.removeAttribute('aria-busy');
            explorer.classList.remove('is-loading');

            // Unit pages link back with ?apartment=101 to reopen that unit.
            // (?unit= is reserved: WordPress treats it as a unit post query.)
            const requested = new URLSearchParams(window.location.search)
                .get('apartment');
            const initial = units.find(
                unit => unit.unit_number === requested
            );

            restoreFilters(initial);

            if (initial) {
                state.floor = Number(initial.floor);
                state.selected = initial;
            }

            render();
        } catch (error) {
            console.error(error);
            renderError(retrying);
        }
    }

    // Put back this tab's last filters, unless they would hide the unit a
    // link asked for; then the link wins and the filters start clear.
    function restoreFilters(requested) {
        const stored = readStoredFilters();
        const names = ['bedrooms', 'availability', 'max_rent'];

        names.forEach(name => {
            const field = form.elements[name];
            const value = String(stored[name] ?? '');

            if (field && [...field.options].some(option => option.value === value)) {
                field.value = value;
            }
        });

        if (requested &&
            !filterUnits(state.units, Number(requested.floor), currentFilters())
                .some(unit => unit.id === requested.id)) {
            form.reset();
            storeFilters({});
        }
    }

    floorButtons.forEach(floorButton => {
        floorButton.addEventListener('click', () => {
            setFloor(Number(floorButton.dataset.floor));
        });
    });

    form.addEventListener('submit', event => {
        event.preventDefault();
    });

    form.addEventListener('change', () => {
        storeFilters(currentFilters());
        render();
    });

    form.addEventListener('reset', () => {
        requestAnimationFrame(() => {
            storeFilters({});
            render();
        });
    });

    // The map region is a tab stop only when it actually scrolls.
    if (mapScroll && 'ResizeObserver' in window) {
        new ResizeObserver(() => {
            const scrollable = mapScroll.scrollWidth > mapScroll.clientWidth + 1;

            if (scrollable) {
                mapScroll.setAttribute('tabindex', '0');
            } else {
                mapScroll.removeAttribute('tabindex');
            }
        }).observe(mapScroll);
    }

    load();
}

if (explorer) {
    initializeExplorer();
}
