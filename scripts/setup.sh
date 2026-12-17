#!/usr/bin/env bash
#
# Set up Aspen Ridge Living on a WordPress install.
#
# Usage: scripts/setup.sh /path/to/wordpress
#
# Needs php, wp (WP-CLI), composer, node and npm on PATH. With Local, run it
# from the site's "Open site shell" terminal. Safe to rerun: links are only
# created when missing, and seeding and floor plan import skip existing data.

set -euo pipefail

REPO="$(cd "$(dirname "$0")/.." && pwd)"
WP_PATH="${1:-}"

step() { printf '\n==> %s\n' "$*"; }
fail() { printf 'Error: %s\n' "$*" >&2; exit 1; }

[[ -n "$WP_PATH" ]] || fail "usage: scripts/setup.sh /path/to/wordpress"
[[ -f "$WP_PATH/wp-config.php" ]] || fail "$WP_PATH has no wp-config.php"
WP_PATH="$(cd "$WP_PATH" && pwd)"

for command in php wp composer node npm; do
    command -v "$command" >/dev/null || fail "$command is not on PATH (use Local's site shell)"
done

wp() { command wp --path="$WP_PATH" "$@"; }

wp core is-installed || fail "WordPress at $WP_PATH is not installed yet"

step "Installing PHP dependencies (Timber, Twig)"
composer install --working-dir="$REPO/theme" --no-dev --no-interaction --prefer-dist

step "Building theme assets"
(cd "$REPO/theme" && npm ci --no-audit --no-fund && npm run build)

link() {
    local source="$1" target="$2"

    if [[ -L "$target" ]]; then
        [[ "$(readlink "$target")" == "$source" ]] \
            || fail "$target links somewhere else; remove it first"
        echo "linked: $target"
    elif [[ -e "$target" ]]; then
        fail "$target exists and is not a link; move it aside first"
    else
        ln -s "$source" "$target"
        echo "created link: $target -> $source"
    fi
}

step "Linking theme and plugin into wp-content"
link "$REPO/theme" "$WP_PATH/wp-content/themes/aspen-ridge-living"
link "$REPO/plugin" "$WP_PATH/wp-content/plugins/aspen-ridge-core"

step "Activating plugins and theme"
if ! wp plugin is-installed advanced-custom-fields; then
    wp plugin install advanced-custom-fields
fi
wp plugin activate advanced-custom-fields aspen-ridge-core
wp theme activate aspen-ridge-living

step "Setting permalinks"
wp rewrite structure '/%postname%/'
wp rewrite flush

step "Seeding apartment inventory"
wp eval-file "$REPO/scripts/seed-units.php"

step "Importing floor plans"
wp eval-file "$REPO/scripts/import-floor-plans.php"

step "Done"
echo "Published units: $(wp post list --post_type=unit --post_status=publish --format=count)"
echo "Site: $(wp option get home)"
