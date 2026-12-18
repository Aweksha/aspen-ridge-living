"""Generate the Aspen Ridge contour-line motif (topographic lines).

Writes two colourways to theme/assets/images/:
  contours-light.svg  faint ivory lines, for pine backgrounds (hero, footer)
  contours-dark.svg   faint pine lines, for cream backgrounds (dividers, empty state)

The output is deterministic, so re-running produces identical files.
Run: python3 scripts/brand/contours.py
"""

import math
import random
from pathlib import Path

WIDTH, HEIGHT = 1200, 800
OUT = Path(__file__).resolve().parents[2] / 'theme' / 'assets' / 'images'

# Two summits, like a ridge seen from above.
PEAKS = [(820, 260, 15), (300, 600, 11)]


def blob(cx, cy, radius, seed, points=18):
    """A closed, smoothly wobbling ring as a cubic Bezier path."""
    rng = random.Random(seed)
    phases = [rng.uniform(0, math.tau) for _ in range(3)]
    ring = []
    for i in range(points):
        a = math.tau * i / points
        wobble = (0.10 * math.sin(2 * a + phases[0])
                  + 0.06 * math.sin(3 * a + phases[1])
                  + 0.03 * math.sin(5 * a + phases[2]))
        r = radius * (1 + wobble)
        ring.append((cx + r * math.cos(a) * 1.25, cy + r * math.sin(a)))

    # Catmull-Rom to Bezier for a smooth closed curve.
    d = f'M{ring[0][0]:.0f} {ring[0][1]:.0f}'
    n = len(ring)
    for i in range(n):
        p0, p1, p2, p3 = ring[i - 1], ring[i], ring[(i + 1) % n], ring[(i + 2) % n]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d += f' C{c1[0]:.0f} {c1[1]:.0f} {c2[0]:.0f} {c2[1]:.0f} {p2[0]:.0f} {p2[1]:.0f}'
    return d + 'Z'


def svg(stroke, opacity):
    paths = []
    for p, (cx, cy, rings) in enumerate(PEAKS):
        for i in range(1, rings + 1):
            width = 1.6 if i % 5 == 0 else 1  # every fifth line is an index contour
            paths.append(f'<path d="{blob(cx, cy, 26 * i, seed=p * 100 + i)}" stroke-width="{width}"/>')
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {WIDTH} {HEIGHT}" '
        f'preserveAspectRatio="xMidYMid slice">'
        f'<g fill="none" stroke="{stroke}" stroke-opacity="{opacity}" stroke-linejoin="round">'
        + ''.join(paths) +
        '</g></svg>\n'
    )


if __name__ == '__main__':
    (OUT / 'contours-light.svg').write_text(svg('#F7F5EF', 0.1))
    (OUT / 'contours-dark.svg').write_text(svg('#243D32', 0.08))
    print('Wrote contours-light.svg and contours-dark.svg to', OUT)
