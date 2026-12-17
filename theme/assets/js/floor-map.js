import { bedroomLabel, currency } from './format.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

const positions = [
    { x: 30,  y: 30,  w: 230, h: 160 },
    { x: 270, y: 30,  w: 260, h: 160 },
    { x: 540, y: 30,  w: 230, h: 160 },
    { x: 30,  y: 290, w: 230, h: 160 },
    { x: 270, y: 290, w: 240, h: 160 },
    { x: 520, y: 290, w: 250, h: 160 }
];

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

export function renderFloorMap(
    container,
    units,
    matchingUnits,
    selectedUnit,
    onSelect
) {
    container.replaceChildren();

    const matchingIds = new Set(
        matchingUnits.map(unit => unit.id)
    );

    units.forEach(unit => {
        const index = Number(unit.unit_number) % 100 - 1;
        const position = positions[index];

        if (!position) return;

        const { x, y, w, h } = position;
        const matches = matchingIds.has(unit.id);
        const selected = selectedUnit?.id === unit.id;

        const group = svgElement('g', {
            class: [
                'map-unit',
                `status-${unit.availability}`,
                selected ? 'is-selected' : '',
                matches ? '' : 'is-filtered'
            ].join(' '),
            role: 'button',
            tabindex: matches ? '0' : '-1',
            'aria-disabled': String(!matches),
            'aria-pressed': String(selected),
            'aria-label':
                `Unit ${unit.unit_number}, ${unit.availability}, ` +
                `${bedroomLabel(unit.bedrooms)}, ` +
                `${currency.format(unit.monthly_rent)} per month`
        });

        group.append(
            svgElement('title', {},
                `Unit ${unit.unit_number} - ${unit.availability}`),

            svgElement('rect', {
                x, y, width: w, height: h,
                rx: 4,
                class: 'unit-shape'
            }),

            svgElement('path', {
                d: `M ${x + w * 0.65} ${y}
                    V ${y + 48}
                    H ${x + w}`,
                class: 'unit-interior'
            }),

            svgElement('text', {
                x: x + w / 2,
                y: y + 72,
                class: 'unit-number'
            }, unit.unit_number),

            svgElement('text', {
                x: x + w / 2,
                y: y + 98,
                class: 'unit-label'
            }, unit.bedrooms === 0
                ? 'Studio'
                : `${unit.bedrooms} BR`),

            svgElement('text', {
                x: x + w / 2,
                y: y + 122,
                class: 'unit-status'
            }, unit.availability)
        );

        function selectUnit() {
            if (matches) onSelect(unit);
        }

        group.addEventListener('click', selectUnit);

        group.addEventListener('keydown', event => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                selectUnit();
            }
        });

        container.append(group);
    });
}
