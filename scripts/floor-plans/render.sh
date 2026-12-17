#!/usr/bin/env bash
#
# Rasterize the floor plan SVGs to PNG with headless Chrome.
# The ACF floor_plan_image field accepts raster images only.
#
# Usage: scripts/floor-plans/render.sh
# Override the browser with CHROME=/path/to/chrome.

set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
PROFILE="$(mktemp -d)"
trap 'rm -rf "$PROFILE"' EXIT

mkdir -p "$DIR/png"

for svg in "$DIR"/svg/*.svg; do
    name="$(basename "$svg" .svg)"

    "$CHROME" \
        --headless \
        --disable-gpu \
        --hide-scrollbars \
        --no-first-run \
        --user-data-dir="$PROFILE" \
        --window-size=1600,1200 \
        --screenshot="$DIR/png/$name.png" \
        "file://$svg" >/dev/null 2>&1

    echo "rendered png/$name.png"
done
