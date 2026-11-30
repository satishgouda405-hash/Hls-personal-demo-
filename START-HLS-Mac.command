#!/bin/sh
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  printf 'Install Node.js 22.12 or newer, then try again. See README.md.\n'
  read -r unused
  exit 1
fi
node scripts/launch.mjs
