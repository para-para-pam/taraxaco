#!/bin/sh
# Cloudflare Pages publishes dist/ only when this command succeeds.
set -eu

cd "$(dirname "$0")/.."

pnpm install --frozen-lockfile
pnpm check
