import { currency, statusLabel } from './format.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const COLUMNS = 3;

// Unit x01-x03 sit north of the central corridor, x04-x06 south of it.
const positions = [
    { x: 30,  y: 30,  w: 230, h: 160 },
    { x: 270, y: 30,  w: 260, h: 160 },
    { x: 540, y: 30,  w: 230, h: 160 },
    { x: 30,  y: 290, w: 230, h: 160 },
    { x: 270, y: 290, w: 240, h: 160 },
    { x: 520, y: 290, w: 250, h: 160 }
];

// Arrow keys move by grid position: [column step, row step].
const DIRECTIONS = {
    ArrowRight: [1, 0],
    ArrowLeft: [-1, 0],
    ArrowDown: [0, 1],
    ArrowUp: [0, -1]
};

// Last render per map, so units whose filter state changed can animate
// from their previous look instead of snapping.
const previousRender = new WeakMap();

function svgElement(tag, attributes = {}, text = '') {
    const element = document.createElementNS(SVG_NS, tag);

    Object.entries(attributes).forEach(([key, value]) => {
        element.setAttribute(key, value);
    });

    if (text) {
        element.textContent = text;
    }

    return element;
}

function positionIndex(unit) {
    return Number(unit.unit_number) % 100 - 1;
}

function shortBedrooms(count) {
    const bedrooms = Number(count);

    if (bedrooms === 0) return 'Studio';

    return `${bedrooms} bed${bedrooms === 1 ? '' : 's'}`;
}

/**
 * Next focusable unit from `index` in a direction, skipping units that
 * do not match the filters. Returns null at the edge of the floor.
 */
function neighbour(groups, index, [dx, dy]) {
    let column = index % COLUMNS + dx;
    let row = Math.floor(index / COLUMNS) + dy;

    while (column >= 0 && column < COLUMNS && row >= 0 && row < 2) {
        const candidate = groups.get(row * COLUMNS + column);

        if (candidate) return candidate;

        column += dx;
        row += dy;
    }

    return null;
}

export function renderFloorMap(
    container,
    units,
    matchingUnits,
    selectedUnit,
    onSelect,
    { pulseId = null } = {}
) {
    container.replaceChildren();

    const matchingIds = new Set(
        matchingUnits.map(unit => unit.id)
    );

    const floor = units[0]?.floor;
    const previous = previousRender.get(container);
    const before = previous?.floor === floor ? previous.matching : null;
    const changed = [];

    previousRender.set(container, { floor, matching: matchingIds });

    // Roving tabindex: one tab stop for the map, on the selected unit
    // when it matches, otherwise the first matching unit.
    const tabStopId = matchingIds.has(selectedUnit?.id)
        ? selectedUnit.id
        : matchingUnits
            .filter(unit => positions[positionIndex(unit)])
            .sort((a, b) => positionIndex(a) - positionIndex(b))[0]?.id;

    // Focusable groups by grid position, for arrow-key movement.
    const groups = new Map();

    units.forEach(unit => {
        const index = positionIndex(unit);
        const position = positions[index];

        if (!position) return;

        const { x, y, w, h } = position;
        const matches = matchingIds.has(unit.id);
        const selected = selectedUnit?.id === unit.id;
        const bedrooms = shortBedrooms(unit.bedrooms);
        const status = statusLabel(unit.availability);

        // Start a unit whose filter state changed in its old state; it
        // moves to the new one after insertion, so CSS can transition.
        const wasMatching = before ? before.has(unit.id) : matches;

        const attributes = {
            class: [
                'map-unit',
                `status-${unit.availability}`,
                selected ? 'is-selected' : '',
                wasMatching ? '' : 'is-filtered'
            ].filter(Boolean).join(' '),
            role: 'button',
            'aria-pressed': String(selected),
            // Contains the visible text ("101 Available 1 bed") as one run,
            // so speech input users can say what they see (WCAG 2.5.3).
            // Small screens hide the later lines, leaving a prefix of it.
            'aria-label':
                `Unit ${unit.unit_number} ${status} ${bedrooms}` +
                (matches ? '' : ' Outside filters') +
                `, ${currency.format(unit.monthly_rent)} per month`
        };

        if (matches) {
            attributes.tabindex = unit.id === tabStopId ? '0' : '-1';
        } else {
            attributes['aria-disabled'] = 'true';
        }

        const group = svgElement('g', attributes);

        // Each label ends in a space (collapsed when drawn) so the text
        // reads "101 Available 1 bed" rather than "101Available1 bed".
        group.append(
            svgElement('rect', {
                x: x - 6, y: y - 6, width: w + 12, height: h + 12,
                rx: 8,
                class: 'unit-focus-ring'
            }),

            svgElement('rect', {
                x, y, width: w, height: h,
                rx: 4,
                class: 'unit-shape'
            }),

            svgElement('path', {
                d: `M ${x + w * 0.65} ${y} V ${y + 48} H ${x + w}`,
                class: 'unit-interior'
            }),

            svgElement('text', {
                x: x + w / 2,
                y: y + 66,
                class: 'unit-number'
            }, `${unit.unit_number} `),

            svgElement('text', {
                x: x + w / 2,
                y: y + 92,
                class: 'unit-status'
            }, `${status} `),

            svgElement('text', {
                x: x + w / 2,
                y: y + 118,
                class: 'unit-label'
            }, `${bedrooms} `)
        );

        // Says on the tile itself why it is dimmed.
        if (!matches) {
            group.append(svgElement('text', {
                x: x + w / 2,
                y: y + 142,
                class: 'unit-filter-note'
            }, 'Outside filters'));
        }

        // One soft ring confirms a new selection.
        if (selected && unit.id === pulseId) {
            group.append(svgElement('rect', {
                x, y, width: w, height: h,
                rx: 4,
                class: 'unit-pulse'
            }));
        }

        if (matches) {
            groups.set(index, group);

            group.addEventListener('click', () => onSelect(unit));

            group.addEventListener('keydown', event => {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onSelect(unit);
                    return;
                }

                let target = null;

                if (DIRECTIONS[event.key]) {
                    target = neighbour(groups, index, DIRECTIONS[event.key]);
                } else if (event.key === 'Home' || event.key === 'End') {
                    const ordered = [...groups.keys()].sort((a, b) => a - b);
                    const key = event.key === 'Home'
                        ? ordered[0]
                        : ordered[ordered.length - 1];
                    target = groups.get(key);
                } else {
                    return;
                }

                event.preventDefault();

                if (target && target !== group) {
                    group.setAttribute('tabindex', '-1');
                    target.setAttribute('tabindex', '0');
                    target.focus();
                }
            });
        }

        container.append(group);

        if (wasMatching !== matches) changed.push([matches, group]);
    });

    if (changed.length) {
        // Commit the old state's styles, then switch to the new state.
        container.getBoundingClientRect();
        changed.forEach(([matches, group]) => {
            group.classList.toggle('is-filtered', !matches);
        });
    }
}
