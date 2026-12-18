#!/usr/bin/env bash
#
# Publish a static export of the site to the gh-pages branch.
#
# Usage: scripts/deploy-pages.sh [base-url]
#   default base URL: https://aweksha.github.io/aspen-ridge-living/
#
# Needs the WordPress site running locally (the export renders it), Node 22
# and push access to origin. GitHub Pages must serve the gh-pages branch
# (see docs/deployment.md). The main branch and working tree are not changed:
# the export is committed from a temporary worktree.

set -euo pipefail

REPO="$(cd "$(dirname "$0")/.." && pwd)"
BASE="${1:-https://aweksha.github.io/aspen-ridge-living/}"
OUT="$REPO/dist/site"
BRANCH=gh-pages

cd "$REPO"

SOURCE_REF="$(git describe --always --dirty)"
if [[ "$SOURCE_REF" == *-dirty ]]; then
    echo "Note: the working tree has uncommitted changes; the deploy is labelled $SOURCE_REF."
fi

echo "==> Exporting for $BASE"
node scripts/export-static.mjs --base "$BASE" --out "$OUT"

WORKTREE="$(mktemp -d)"
cleanup() { git worktree remove --force "$WORKTREE" 2>/dev/null || rm -rf "$WORKTREE"; }
trap cleanup EXIT

echo "==> Preparing $BRANCH"
git fetch --quiet origin "$BRANCH" 2>/dev/null || true

if git show-ref --verify --quiet "refs/remotes/origin/$BRANCH"; then
    git worktree add --quiet -B "$BRANCH" "$WORKTREE" "origin/$BRANCH"
else
    git worktree add --quiet --orphan -b "$BRANCH" "$WORKTREE"
fi

rsync -a --delete --exclude .git "$OUT/" "$WORKTREE/"

cd "$WORKTREE"
git add -A

if git diff --cached --quiet; then
    echo "No changes to deploy."
    exit 0
fi

git commit --quiet -m "Deploy static export of $SOURCE_REF"
git push --quiet origin "$BRANCH"

echo "==> Deployed $(git rev-parse --short HEAD) to $BRANCH"
echo "Site: $BASE (GitHub Pages can take a minute to update)"
