#!/usr/bin/env bash
#
# Check that seeding and floor plan import can be rerun without changes.
#
# Usage: scripts/test-idempotency.sh /path/to/wordpress
# Run after scripts/setup.sh, from a shell with wp on PATH.

set -uo pipefail

REPO="$(cd "$(dirname "$0")/.." && pwd)"
WP_PATH="${1:?usage: scripts/test-idempotency.sh /path/to/wordpress}"

wp() { command wp --path="$WP_PATH" "$@"; }

pass=0
fail=0

check() {
    local name="$1" condition="$2"

    if eval "$condition"; then
        printf 'PASS  %s\n' "$name"
        pass=$((pass + 1))
    else
        printf 'FAIL  %s\n' "$name"
        fail=$((fail + 1))
    fi
}

counts() {
    printf '%s/%s/%s' \
        "$(wp post list --post_type=unit --post_status=any --format=count)" \
        "$(wp term list amenity --format=count)" \
        "$(wp post list --post_type=attachment --meta_key=_aspen_floor_plan_key --format=count)"
}

before="$(counts)"
seed="$(wp eval-file "$REPO/scripts/seed-units.php" 2>&1)"
plans="$(wp eval-file "$REPO/scripts/import-floor-plans.php" 2>&1)"
after="$(counts)"

echo "units/amenities/plans before: $before, after: $after"
echo

check "12 units, 7 amenities and 6 floor plans exist" '[[ "$after" == "12/7/6" ]]'
check "counts unchanged by a rerun" '[[ "$before" == "$after" ]]'
check "seed rerun created nothing" '[[ "$seed" == *"Created: 0. Skipped: 12."* ]]'
check "plan rerun imported and replaced nothing" '[[ "$plans" == *"Imported: 0. Replaced: 0."* ]]'
check "plan rerun reassigned nothing" '[[ "$plans" == *"Assigned: 0. Unchanged: 12."* ]]'

echo
echo "$pass passed, $fail failed"

[[ "$fail" -eq 0 ]]
