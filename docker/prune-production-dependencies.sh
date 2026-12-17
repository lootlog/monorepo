#!/bin/sh
# Reduces a production install to what the service and its migration command load.
#
# Bundling all runtime entry points into a throwaway directory proves every static
# import resolves and lists the packages it reaches. Every other package is
# removed, except those shipping native binaries, which their loaders require
# through computed paths that a bundler cannot follow. Inside the packages
# that stay, TypeScript sources, declarations, source maps and documentation
# go too: the runtime loads only compiled JavaScript.
#
# Usage: prune-production-dependencies.sh <app directory> <entry point>

set -eu

app_directory="$1"
entry_point="$2"
packages="$PWD/node_modules/.bun"

resolve_check="$(mktemp -d)"
(
  cd "$app_directory"
  set -- "$entry_point"
  for migration in scripts/migrate.ts src/database/migrate.ts src/database/drizzle/migrate.ts; do
    if [ -f "$migration" ]; then
      set -- "$@" "$migration"
    fi
  done
  bun build "$@" --target=bun --ignore-dce-annotations --outdir="$resolve_check/out" --metafile="$resolve_check/meta.json" >/dev/null
)
grep -o 'node_modules/\.bun/[^/"]*' "$resolve_check/meta.json" | sed 's|^node_modules/\.bun/||' | sort -u > "$resolve_check/reachable"

for package in "$packages"/*; do
  name="${package##*/}"
  [ "$name" = node_modules ] && continue
  grep -qxF "$name" "$resolve_check/reachable" && continue
  find "$package" -type f \( -name '*.node' -o -name '*.so' -o -name '*.so.*' \) | grep -q . && continue
  rm -rf "$package"
done

rm -rf "$resolve_check"

find "$packages" -type f \( \
  -name '*.ts' -o -name '*.mts' -o -name '*.cts' -o \
  -name '*.map' -o -name '*.tsbuildinfo' -o \
  -iname 'README*' -o -iname 'CHANGELOG*' -o \
  -name 'AGENTS.md' -o -name 'CLAUDE.md' \
  \) -delete
find "$packages" -depth -type d -empty -delete

# The TypeScript 7 Go binary is flagged by Trivy.
if find node_modules -type f -path '*@typescript*' -name tsc | grep -q .; then
  echo "A TypeScript binary survived the production prune" >&2
  exit 1
fi
