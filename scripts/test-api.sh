#!/usr/bin/env bash
#
# Regression tests for the Aspen Ridge REST API (aspen/v1).
#
# Expected counts match the dataset created by scripts/seed-units.php.
# Usage: scripts/test-api.sh [base-url]
#   default base URL: http://aspen-ridge-living.local

set -u

BASE="${1:-${ASPEN_BASE_URL:-http://aspen-ridge-living.local}}"
API="${BASE%/}/wp-json/aspen/v1"

pass=0
fail=0

# check <description> <path> <expected status> [expected count | expected unit_number]
check() {
    local name="$1" path="$2" want_status="$3" want_value="${4:-}"
    local body status value

    body="$(curl -s --max-time 10 -w $'\n%{http_code}' "$API$path")"
    status="${body##*$'\n'}"
    body="${body%$'\n'*}"

    if [[ "$status" != "$want_status" ]]; then
        printf 'FAIL  %-34s expected HTTP %s, got %s\n' "$name" "$want_status" "$status"
        fail=$((fail + 1))
        return
    fi

    if [[ -n "$want_value" ]]; then
        value="$(printf '%s' "$body" | python3 -c '
import json, sys
data = json.load(sys.stdin)
print(data["count"] if "count" in data else data.get("unit_number", ""))
' 2>/dev/null)"

        if [[ "$value" != "$want_value" ]]; then
            printf 'FAIL  %-34s expected %s, got %s\n' "$name" "$want_value" "${value:-unparseable}"
            fail=$((fail + 1))
            return
        fi
    fi

    printf 'PASS  %-34s HTTP %s%s\n' "$name" "$status" "${want_value:+ ($want_value)}"
    pass=$((pass + 1))
}

echo "Testing $API"
echo

check "All units"                 "/units"                                   200 12
check "Floor 1"                   "/units?floor=1"                           200 6
check "Floor 2"                   "/units?floor=2"                           200 6
check "Available"                 "/units?availability=available"            200 7
check "Reserved"                  "/units?availability=reserved"             200 2
check "Occupied"                  "/units?availability=occupied"             200 3
check "Two bedrooms"              "/units?bedrooms=2"                        200 4
check "Studios"                   "/units?bedrooms=0"                        200 2
check "Budget (max \$2,000)"      "/units?max_rent=2000"                     200 6
check "Combined filters"          "/units?floor=2&availability=available&max_rent=2500" 200 3
check "Single unit 101"           "/units/101"                               200 101
check "Missing unit (404)"        "/units/999"                               404
check "Invalid floor (400)"       "/units?floor=3"                           400
check "Invalid status (400)"      "/units?availability=vacant"               400
check "Negative rent (400)"       "/units?max_rent=-1"                       400

echo
echo "$pass passed, $fail failed"

[[ "$fail" -eq 0 ]]
