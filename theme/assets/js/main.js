import { fetchUnits } from './api.js';
import { filterUnits } from './filters.js';
import { renderFloorMap } from './floor-map.js';

const explorer = document.querySelector('#apartment-explorer');

const currency = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0
});

function element(tag, className, text) {
    const node = document.createElement(tag);

    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;

    return node;
}

function isSafeUrl(value) {
    try {
        const url = new URL(value, window.location.origin);
        return url.protocol === 'http:' || url.protocol === 'https:';
    } catch {
        return false;
    }
}

function unitLink(unit, className, text) {
    if (!isSafeUrl(unit.permalink)) return null;

    const link = element('a', className, text);
    link.href = unit.permalink;

    return link;
}

async function initializeExplorer() {
    const form = document.querySelector('#unit-filters');
    const map = document.querySelector('#map-units');
    const details = document.querySelector('#unit-details');
    const results = document.querySelector('#unit-results');
    const count = document.querySelector('#inventory-count');
    const floorTitle = document.querySelector('#floor-title');
    const floorButtons = explorer.querySelectorAll('[data-floor]');

    const state = {
        units: [],
        floor: 1,
        selected: null
    };

    function renderDetails(unit) {
        details.replaceChildren();

        if (!unit) {
            details.append(
                element('h3', '', 'No apartment selected'),
                element('p', '', 'Choose a matching apartment.')
            );
            return;
        }

        const heading = element('div', 'unit-detail-heading');

        heading.append(
            element('span', `unit-badge status-${unit.availability}`,
                unit.availability),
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

        details.append(
            heading,
            price,
            specs,
            element('h4', '', 'Apartment features'),
            amenities
        );

        const link = unitLink(unit, 'button unit-detail-link',
            `View Unit ${unit.unit_number} details`);

        if (link) details.append(link);
    }

    function selectUnit(unit, focusMap = false) {
        state.selected = unit;
        render();

        if (focusMap) {
            const selectedShape =
                map.querySelector('.is-selected');

            selectedShape?.focus();
        }
    }

    function renderResults(units) {
        results.replaceChildren();

        if (!units.length) {
            results.append(
                element('p', 'empty-state',
                    'No apartments match your filters. Try another floor or reset your filters.')
            );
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
                    unit.availability),

                element('strong', '', `Unit ${unit.unit_number}`),

                element('span', '',
                    unit.bedrooms === 0
                        ? 'Studio'
                        : `${unit.bedrooms} bedrooms`),

                element('span', '',
                    `${currency.format(unit.monthly_rent)} / month`)
            );

            select.addEventListener('click', () => {
                selectUnit(unit, true);
            });

            card.append(select);

            const link = unitLink(unit, 'unit-result-link', 'View details');

            if (link) {
                link.setAttribute('aria-label',
                    `View Unit ${unit.unit_number} details`);
                card.append(link);
            }

            results.append(card);
        });
    }

    function render() {
        const filters = Object.fromEntries(
            new FormData(form)
        );

        const floorUnits = state.units.filter(
            unit => Number(unit.floor) === state.floor
        );

        const matching = filterUnits(
            state.units,
            state.floor,
            filters
        );

        if (!matching.some(unit => unit.id === state.selected?.id)) {
            state.selected = matching[0] || null;
        }

        floorTitle.textContent = `Floor ${state.floor}`;

        count.textContent =
            `${matching.length} of ${floorUnits.length} apartments match`;

        floorButtons.forEach(button => {
            button.setAttribute('aria-pressed',
                String(Number(button.dataset.floor) === state.floor));
        });

        renderFloorMap(
            map,
            floorUnits,
            matching,
            state.selected,
            unit => selectUnit(unit, true)
        );

        renderDetails(state.selected);
        renderResults(matching);
    }

    floorButtons.forEach(button => {
        button.addEventListener('click', () => {
            state.floor = Number(button.dataset.floor);
            state.selected = null;
            render();
        });
    });

    form.addEventListener('submit', event => {
        event.preventDefault();
    });

    form.addEventListener('change', render);

    form.addEventListener('reset', () => {
        requestAnimationFrame(render);
    });

    try {
        state.units = await fetchUnits(explorer.dataset.api);

        // Unit pages link back with ?unit=101 to reopen that apartment.
        const requested = new URLSearchParams(window.location.search)
            .get('unit');
        const initial = state.units.find(
            unit => unit.unit_number === requested
        );

        if (initial) {
            state.floor = Number(initial.floor);
            state.selected = initial;
        }

        render();
    } catch (error) {
        count.textContent = 'Apartment inventory could not be loaded.';

        details.replaceChildren(
            element('p', '', 'Please refresh the page to try again.')
        );

        console.error(error);
    }
}

if (explorer) {
    initializeExplorer();
}
