#!/usr/bin/env python3
"""
Generate original schematic floor plans for Aspen Ridge Living.

Each layout is drawn once with the exterior (window) wall at the top and
the corridor entry at the bottom. Units north of the central corridor in
the explorer map (x01-x03) use that orientation; units south of it
(x04-x06) use a mirrored copy so the entry still faces the corridor.

Usage: python3 scripts/floor-plans/generate.py
Writes SVG files to scripts/floor-plans/svg/.
"""

from pathlib import Path
from xml.sax.saxutils import escape

OUT = Path(__file__).resolve().parent / 'svg'

CANVAS_W, CANVAS_H = 1200, 900
PLAN_H = 520
BALCONY_D = 70
CORRIDOR_D = 56

PINE = '#243D32'
CHARCOAL = '#252824'
MUTED = '#62685F'
FIXTURE = '#7c857a'
WET = '#eef1ec'
PAPER = '#FFFFFF'
FONT = "Helvetica, Arial, sans-serif"

EXT_WALL = 16
INT_WALL = 6


class Plan:
    def __init__(self, width, corridor_south):
        self.w = width
        self.flip = not corridor_south
        self.ox = (CANVAS_W - width) / 2
        top_extra = CORRIDOR_D if self.flip else BALCONY_D
        self.oy = 170 + top_extra
        self.layers = {name: [] for name in
                       ('floor', 'walls', 'openings', 'doors', 'fixtures', 'labels')}

    # Coordinate transform: local plan units to canvas units.
    def X(self, x):
        return round(self.ox + x, 1)

    def Y(self, y):
        return round(self.oy + (PLAN_H - y if self.flip else y), 1)

    def rect_coords(self, x, y, w, h):
        y1, y2 = self.Y(y), self.Y(y + h)
        return self.X(x), min(y1, y2), w, abs(y2 - y1)

    def add(self, layer, markup):
        self.layers[layer].append(markup)

    def rect(self, layer, x, y, w, h, **attrs):
        cx, cy, cw, ch = self.rect_coords(x, y, w, h)
        extra = ' '.join(f'{k.replace("_", "-")}="{v}"' for k, v in attrs.items())
        self.add(layer, f'<rect x="{cx}" y="{cy}" width="{cw}" height="{ch}" {extra}/>')

    def line(self, layer, x1, y1, x2, y2, **attrs):
        extra = ' '.join(f'{k.replace("_", "-")}="{v}"' for k, v in attrs.items())
        self.add(layer, f'<line x1="{self.X(x1)}" y1="{self.Y(y1)}" '
                        f'x2="{self.X(x2)}" y2="{self.Y(y2)}" {extra}/>')

    def circle(self, layer, x, y, r, **attrs):
        extra = ' '.join(f'{k.replace("_", "-")}="{v}"' for k, v in attrs.items())
        self.add(layer, f'<circle cx="{self.X(x)}" cy="{self.Y(y)}" r="{r}" {extra}/>')

    def text(self, x, y, label, size=17, weight=600, color=CHARCOAL, spacing=1.5):
        lines = label.split('\n')
        start = -(len(lines) - 1) * size * 0.6
        for i, part in enumerate(lines):
            dy = start + i * size * 1.2
            self.add('labels',
                     f'<text x="{self.X(x)}" y="{round(self.Y(y) + dy, 1)}" '
                     f'font-size="{size}" font-weight="{weight}" fill="{color}" '
                     f'letter-spacing="{spacing}" text-anchor="middle" '
                     f'dominant-baseline="middle">{escape(part)}</text>')

    # Architecture ---------------------------------------------------------

    def room(self, x, y, w, h, wet=False):
        self.rect('floor', x, y, w, h, fill=WET if wet else PAPER)
        self.rect('walls', x, y, w, h, fill='none', stroke=PINE,
                  stroke_width=INT_WALL)

    def wall(self, x1, y1, x2, y2):
        self.line('walls', x1, y1, x2, y2, stroke=PINE,
                  stroke_width=INT_WALL, stroke_linecap='square')

    def gap(self, wall, a, b, at, exterior=False, fill=PAPER):
        t = (EXT_WALL if exterior else INT_WALL) + 4
        if wall == 'h':
            self.rect('openings', a, at - t / 2, b - a, t, fill=fill)
        else:
            self.rect('openings', at - t / 2, a, t, b - a, fill=fill)

    def door(self, wall, a, b, at, swing, hinge='start', exterior=False):
        """Hinged door in a horizontal ('h') or vertical ('v') wall.

        a..b is the opening along the wall, `at` the wall position and
        `swing` (+1/-1) the direction the leaf opens into.
        """
        self.gap(wall, a, b, at, exterior)
        width = b - a
        h_pos, free = (a, b) if hinge == 'start' else (b, a)

        if wall == 'h':
            hinge_pt = (h_pos, at)
            leaf_end = (h_pos, at + swing * width)
            jamb = (free, at)
        else:
            hinge_pt = (at, h_pos)
            leaf_end = (at + swing * width, h_pos)
            jamb = (at, free)

        hx, hy = self.X(hinge_pt[0]), self.Y(hinge_pt[1])
        lx, ly = self.X(leaf_end[0]), self.Y(leaf_end[1])
        jx, jy = self.X(jamb[0]), self.Y(jamb[1])

        cross = (lx - hx) * (jy - hy) - (ly - hy) * (jx - hx)
        sweep = 1 if cross > 0 else 0

        self.add('doors', f'<line x1="{hx}" y1="{hy}" x2="{lx}" y2="{ly}" '
                          f'stroke="{PINE}" stroke-width="3"/>')
        self.add('doors', f'<path d="M {lx} {ly} A {width} {width} 0 0 {sweep} {jx} {jy}" '
                          f'fill="none" stroke="{FIXTURE}" stroke-width="1.5" '
                          f'stroke-dasharray="5 4"/>')

    def slider(self, wall, a, b, at):
        """Bypass sliding closet doors."""
        self.gap(wall, a, b, at)
        mid = (a + b) / 2
        if wall == 'h':
            self.rect('doors', a, at - 4, mid - a + 6, 4, fill=PINE)
            self.rect('doors', mid - 6, at, b - mid + 6, 4, fill=PINE)
        else:
            self.rect('doors', at - 4, a, 4, mid - a + 6, fill=PINE)
            self.rect('doors', at, mid - 6, 4, b - mid + 6, fill=PINE)

    def window(self, a, b):
        """Window in the exterior wall at y = 0."""
        t = EXT_WALL
        self.rect('openings', a, -t / 2, b - a, t, fill=PAPER, stroke=PINE,
                  stroke_width=2)
        self.line('openings', a, 0, b, 0, stroke=PINE, stroke_width=1.5)

    def glass_door(self, a, b):
        """Sliding glass door in the exterior wall to the balcony."""
        t = EXT_WALL
        mid = (a + b) / 2
        self.rect('openings', a, -t / 2, b - a, t, fill=PAPER)
        self.rect('doors', a, -5, mid - a + 8, 5, fill='none', stroke=PINE,
                  stroke_width=2)
        self.rect('doors', mid - 8, 0, b - mid + 8, 5, fill='none', stroke=PINE,
                  stroke_width=2)

    def balcony(self, a, b):
        self.rect('floor', a, -BALCONY_D, b - a, BALCONY_D, fill='#f3f1ea')
        self.add('walls', '<g stroke="{c}" stroke-width="3" fill="none" '
                          'stroke-dasharray="10 6">'.format(c=PINE))
        self.line('walls', a, 0, a, -BALCONY_D)
        self.line('walls', a, -BALCONY_D, b, -BALCONY_D)
        self.line('walls', b, -BALCONY_D, b, 0)
        self.add('walls', '</g>')
        self.text((a + b) / 2, -BALCONY_D / 2, 'BALCONY', size=14)

    def entry(self, a, b):
        self.door('h', a, b, PLAN_H, swing=-1, exterior=True)
        self.text((a + b) / 2, PLAN_H + CORRIDOR_D / 2 + 4, '▲ ENTRY',
                  size=13, color=PINE)

    # Fixtures -------------------------------------------------------------

    def fixture_rect(self, x, y, w, h, rx=2, fill=PAPER):
        cx, cy, cw, ch = self.rect_coords(x, y, w, h)
        self.add('fixtures', f'<rect x="{cx}" y="{cy}" width="{cw}" height="{ch}" '
                             f'rx="{rx}" fill="{fill}" stroke="{FIXTURE}" stroke-width="2"/>')

    def bed(self, x, y, w, h):
        """Bed with its headboard against the wall at local y."""
        self.fixture_rect(x, y, w, h, rx=4)
        pw = (w - 30) / 2
        self.fixture_rect(x + 10, y + 10, pw, 34, rx=6)
        self.fixture_rect(x + 20 + pw, y + 10, pw, 34, rx=6)
        self.line('fixtures', x, y + 70, x + w, y + 70, stroke=FIXTURE,
                  stroke_width=1.5)

    def sofa(self, x, y, w, h=50):
        self.fixture_rect(x, y, w, h, rx=6)
        self.fixture_rect(x + 8, y, w - 16, 14, rx=3)

    def counter(self, x, y, w, h):
        self.fixture_rect(x, y, w, h, rx=0, fill='#fafaf7')

    def sink(self, x, y, w=50, h=36):
        self.fixture_rect(x, y, w, h, rx=8)

    def range_top(self, x, y, size=60):
        self.fixture_rect(x, y, size, size, rx=2)
        for dx in (0.3, 0.7):
            for dy in (0.3, 0.7):
                self.circle('fixtures', x + size * dx, y + size * dy, size * 0.12,
                            fill='none', stroke=FIXTURE, stroke_width=1.5)

    def fridge(self, x, y, w=64, h=66):
        self.fixture_rect(x, y, w, h, rx=2)
        self.text(x + w / 2, y + h / 2, 'REF', size=11, weight=500,
                  color=MUTED, spacing=1)

    def tub(self, x, y, w, h):
        self.fixture_rect(x, y, w, h, rx=4)
        self.fixture_rect(x + 8, y + 8, w - 16, h - 16, rx=14)

    def toilet(self, x, y, against='top'):
        """Toilet with its tank against the wall at local y (top) or below."""
        if against == 'top':
            self.fixture_rect(x - 18, y, 36, 14, rx=2)
            self.add_ellipse(x, y + 34, 15, 20)
        else:
            self.fixture_rect(x - 18, y - 14, 36, 14, rx=2)
            self.add_ellipse(x, y - 34, 15, 20)

    def add_ellipse(self, x, y, rx, ry):
        self.add('fixtures', f'<ellipse cx="{self.X(x)}" cy="{self.Y(y)}" '
                             f'rx="{rx}" ry="{ry}" fill="{PAPER}" '
                             f'stroke="{FIXTURE}" stroke-width="2"/>')

    def washer_dryer(self, x, y, w):
        r = min(w / 4 - 4, 18)
        self.circle('fixtures', x + w * 0.27, y, r, fill=PAPER, stroke=FIXTURE,
                    stroke_width=2)
        self.circle('fixtures', x + w * 0.73, y, r, fill=PAPER, stroke=FIXTURE,
                    stroke_width=2)

    # Output ---------------------------------------------------------------

    def svg(self, title, subtitle, description):
        w = self.w
        self.rect('walls', 0, 0, w, PLAN_H, fill='none', stroke=PINE,
                  stroke_width=EXT_WALL)

        # Corridor band outside the entry wall.
        self.rect('floor', -40, PLAN_H + 8, w + 80, CORRIDOR_D - 8, fill='#e8ebe2')
        self.text(w - 70, PLAN_H + CORRIDOR_D / 2 + 4, 'CORRIDOR', size=13,
                  color=MUTED)

        north_y = 70
        body = ''.join(
            f'<g id="{name}">{"".join(items)}</g>'
            for name, items in self.layers.items()
        )

        return f'''<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200" viewBox="0 0 {CANVAS_W} {CANVAS_H}" font-family="{FONT}" role="img" aria-labelledby="plan-title plan-desc">
<title id="plan-title">{escape(title)}</title>
<desc id="plan-desc">{escape(description)}</desc>
<rect width="{CANVAS_W}" height="{CANVAS_H}" fill="#F7F5EF"/>
<text x="60" y="68" font-size="15" letter-spacing="3" fill="{MUTED}">ASPEN RIDGE LIVING · BUILDING A</text>
<text x="60" y="108" font-size="32" font-family="Georgia, serif" fill="{PINE}">{escape(title)}</text>
<text x="60" y="140" font-size="16" fill="{MUTED}">{escape(subtitle)}</text>
<g transform="translate(1110 {north_y})" fill="{PINE}">
<circle r="26" fill="none" stroke="{PINE}" stroke-width="2"/>
<path d="M 0 -18 L 9 10 L 0 4 L -9 10 Z"/>
<text y="-34" font-size="14" font-weight="700" text-anchor="middle">N</text>
</g>
{body}
<text x="60" y="{CANVAS_H - 36}" font-size="14" fill="{MUTED}">Illustrative schematic for a fictional property. Not drawn to scale; dimensions and finishes vary by unit.</text>
</svg>
'''


# Layouts ------------------------------------------------------------------

def studio(corridor_south):
    p = Plan(720, corridor_south)
    p.room(480, 300, 240, 220, wet=True)          # bath
    p.room(480, 200, 100, 100, wet=True)          # laundry
    p.room(580, 200, 140, 100)                    # closet
    p.door('v', 360, 430, 480, swing=1)
    p.slider('h', 492, 568, 200)
    p.slider('h', 592, 708, 200)
    p.window(110, 330)
    p.window(400, 620)
    p.entry(30, 110)

    p.bed(40, 20, 170, 220)
    p.sofa(270, 150, 180)
    p.counter(200, 460, 270, 60)
    p.sink(250, 472)
    p.range_top(380, 460)
    p.fridge(126, 454)
    p.tub(600, 300, 120, 220)
    p.toilet(530, 520, against='bottom')
    p.sink(495, 310, 60, 40)
    p.washer_dryer(480, 250, 100)

    p.text(300, 300, 'LIVING / SLEEPING')
    p.text(335, 420, 'KITCHEN')
    p.text(540, 430, 'BATH', size=15)
    p.text(650, 250, 'CLOSET', size=13)
    p.text(530, 288, 'W/D', size=11, weight=500, color=MUTED)
    return p


def one_bed(corridor_south):
    p = Plan(820, corridor_south)
    p.room(0, 0, 340, 300)                        # bedroom
    p.room(0, 300, 170, 80)                       # closet
    p.room(0, 380, 230, 140, wet=True)            # bath
    p.room(340, 420, 100, 100, wet=True)          # laundry
    p.door('h', 250, 325, 300, swing=-1, hinge='end')
    p.slider('h', 14, 156, 300)
    p.door('v', 405, 475, 230, swing=-1, hinge='end')
    p.slider('h', 352, 428, 420)
    p.window(80, 260)
    p.window(380, 520)
    p.balcony(540, 790)
    p.glass_door(570, 760)
    p.entry(250, 325)

    p.bed(80, 12, 180, 210)
    p.sofa(470, 230, 210)
    p.tub(10, 390, 90, 125)
    p.toilet(125, 520, against='bottom')
    p.sink(106, 392, 50, 38)
    p.counter(440, 460, 310, 60)
    p.sink(500, 472)
    p.range_top(620, 460)
    p.fridge(752, 454)
    p.washer_dryer(340, 480, 100)

    p.text(170, 260, 'BEDROOM')
    p.text(85, 340, 'CLOSET', size=13)
    p.text(285, 400, 'ENTRY', size=14)
    p.text(580, 150, 'LIVING')
    p.text(600, 410, 'KITCHEN')
    p.text(181, 400, 'BATH', size=14)
    p.text(390, 440, 'W/D', size=11, weight=500, color=MUTED)
    return p


def two_bed(corridor_south):
    p = Plan(900, corridor_south)
    p.room(0, 0, 320, 290)                        # primary bedroom
    p.room(0, 290, 170, 230, wet=True)            # primary bath
    p.room(170, 290, 150, 130)                    # walk-in closet
    p.room(640, 0, 260, 290)                      # bedroom 2
    p.room(780, 290, 120, 50)                     # closet 2
    p.room(760, 340, 140, 180, wet=True)          # bath 2
    p.room(640, 440, 120, 80, wet=True)           # laundry
    p.door('h', 20, 85, 290, swing=1)
    p.door('h', 210, 280, 290, swing=1, hinge='end')
    p.door('v', 200, 270, 320, swing=-1, hinge='end')
    p.door('h', 660, 730, 290, swing=-1)
    p.slider('h', 792, 888, 290)
    p.door('v', 360, 420, 760, swing=1)
    p.slider('h', 652, 748, 440)
    p.window(60, 260)
    p.window(700, 860)
    p.balcony(350, 610)
    p.glass_door(380, 590)
    p.entry(210, 290)

    p.bed(60, 12, 190, 210)
    p.bed(710, 12, 150, 200)
    p.sofa(380, 230, 200)
    p.tub(10, 400, 90, 115)
    p.toilet(130, 290)
    p.sink(100, 470, 56, 40)
    p.tub(772, 442, 123, 73)
    p.toilet(872, 340)
    p.counter(330, 460, 230, 60)
    p.sink(370, 472)
    p.range_top(480, 460)
    p.fridge(566, 454)
    p.washer_dryer(640, 485, 120)

    p.text(150, 252, 'PRIMARY\nBEDROOM', size=16)
    p.text(100, 348, 'BATH', size=15)
    p.text(245, 390, 'WALK-IN\nCLOSET', size=11)
    p.text(480, 150, 'LIVING')
    p.text(480, 415, 'KITCHEN')
    p.text(790, 250, 'BEDROOM 2')
    p.text(700, 365, 'HALL', size=12, color=MUTED)
    p.text(830, 412, 'BATH', size=14)
    p.text(700, 460, 'W/D', size=11, weight=500, color=MUTED)
    return p


def three_bed(corridor_south):
    p = Plan(1000, corridor_south)
    p.room(0, 0, 320, 290)                        # primary bedroom
    p.room(0, 290, 170, 230, wet=True)            # primary bath
    p.room(170, 290, 150, 130)                    # walk-in closet
    p.room(620, 0, 190, 280)                      # bedroom 2
    p.room(810, 0, 190, 280)                      # bedroom 3
    p.room(850, 370, 150, 150, wet=True)          # bath 2
    p.room(740, 420, 110, 100, wet=True)          # laundry
    p.room(620, 420, 120, 100)                    # storage
    p.door('h', 20, 85, 290, swing=1)
    p.door('h', 210, 280, 290, swing=1, hinge='end')
    p.door('v', 200, 270, 320, swing=-1, hinge='end')
    p.door('h', 740, 800, 280, swing=-1, hinge='end')
    p.door('h', 930, 990, 280, swing=-1, hinge='end')
    p.door('h', 860, 920, 370, swing=1)
    p.slider('h', 752, 838, 420)
    p.slider('h', 632, 728, 420)
    p.window(60, 260)
    p.window(650, 780)
    p.window(840, 970)
    p.balcony(345, 600)
    p.glass_door(370, 580)
    p.entry(210, 290)

    p.bed(60, 12, 190, 210)
    p.bed(655, 12, 120, 190)
    p.bed(845, 12, 120, 190)
    p.sofa(370, 230, 200)
    p.tub(10, 400, 90, 115)
    p.toilet(130, 290)
    p.sink(100, 470, 56, 40)
    p.tub(862, 458, 132, 57)
    p.toilet(972, 370)
    p.counter(330, 460, 210, 60)
    p.sink(360, 472)
    p.range_top(460, 460)
    p.fridge(546, 454)
    p.washer_dryer(740, 480, 110)

    p.text(150, 252, 'PRIMARY\nBEDROOM', size=16)
    p.text(100, 348, 'BATH', size=15)
    p.text(245, 390, 'WALK-IN\nCLOSET', size=11)
    p.text(470, 150, 'LIVING')
    p.text(470, 415, 'KITCHEN')
    p.text(685, 230, 'BEDROOM 2', size=15)
    p.text(872, 230, 'BEDROOM 3', size=15)
    p.text(730, 345, 'HALL', size=12, color=MUTED)
    p.text(932, 438, 'BATH', size=13)
    p.text(680, 470, 'STORAGE', size=11, weight=500, color=MUTED)
    p.text(795, 445, 'W/D', size=11, weight=500, color=MUTED)
    return p


ORIENTATION = {
    True: ('corridor-south', 'Entry from the corridor on the south side'),
    False: ('corridor-north', 'Entry from the corridor on the north side'),
}

LAYOUTS = [
    ('studio', studio, 'Typical Studio Layout', 'Studio · 1 bath', [True],
     'studio apartment with one bathroom',
     'an open living and sleeping area with a window wall, a kitchen along '
     'the entry wall, a bathroom with tub, a closet and a laundry closet'),
    ('one-bedroom', one_bed, 'Typical 1-Bedroom Layout', '1 bedroom · 1 bath',
     [True, False], '1-bedroom, 1-bath apartment',
     'a bedroom with a reach-in closet, a bathroom with tub, an entry hall, '
     'an open living area and kitchen, a laundry closet and a private balcony'),
    ('two-bedroom', two_bed, 'Typical 2-Bedroom Layout', '2 bedrooms · 2 baths',
     [True, False], '2-bedroom, 2-bath apartment',
     'a primary bedroom with its own bathroom and walk-in closet, a second '
     'bedroom with a closet, a second bathroom, an open living area and '
     'kitchen, a laundry closet and a private balcony'),
    ('three-bedroom', three_bed, 'Typical 3-Bedroom Layout',
     '3 bedrooms · 2 baths', [False], '3-bedroom, 2-bath apartment',
     'a primary bedroom with its own bathroom and walk-in closet, two further '
     'bedrooms off a hall, a second bathroom, storage, a laundry closet, an '
     'open living area and kitchen and a private balcony'),
]


def main():
    OUT.mkdir(exist_ok=True)

    for key, build, title, subtitle, orientations, kind, features in LAYOUTS:
        for south in orientations:
            suffix, entry_note = ORIENTATION[south]
            description = (f'Illustrative floor plan of a typical {kind}: '
                           f'{features}. {entry_note}.')
            plan = build(south)
            path = OUT / f'{key}-{suffix}.svg'
            path.write_text(plan.svg(title, f'{subtitle} · {entry_note}',
                                     description))
            print(f'wrote {path.relative_to(OUT.parent.parent.parent)}')


if __name__ == '__main__':
    main()
