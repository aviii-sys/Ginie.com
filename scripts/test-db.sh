#!/usr/bin/env bash
# Runs the database security tests against a throwaway local Postgres.
#
#   npm run test:db
#
# Needs PostgreSQL 15+ client and server tools on PATH (initdb, pg_ctl, psql).
# The cluster listens on 127.0.0.1 only, uses trust auth, and is deleted on exit.
#
# Environment overrides:
#   GINIE_PG_PORT  port to listen on (default 54329)
#   GINIE_PG_DIR   working directory for the cluster (default: a new mktemp dir)
#   GINIE_PG_KEEP  set to keep the working directory after the run

set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PORT="${GINIE_PG_PORT:-54329}"
WORKDIR="${GINIE_PG_DIR:-$(mktemp -d)}"
DATA="$WORKDIR/data"

for tool in initdb pg_ctl psql; do
  command -v "$tool" >/dev/null || { echo "error: $tool not found on PATH" >&2; exit 1; }
done

cleanup() {
  pg_ctl -D "$DATA" -m immediate stop >/dev/null 2>&1 || true
  if [ -z "${GINIE_PG_KEEP:-}" ]; then rm -rf "$WORKDIR"; fi
}
trap cleanup EXIT

mkdir -p "$WORKDIR"
rm -rf "$DATA"
initdb -D "$DATA" -U postgres --auth=trust --no-instructions >/dev/null
pg_ctl -D "$DATA" -l "$WORKDIR/postgres.log" -w \
  -o "-p $PORT -c listen_addresses=127.0.0.1 -c unix_socket_directories=''" start >/dev/null

export PGHOST=127.0.0.1 PGPORT="$PORT" PGUSER=postgres PGDATABASE=postgres
run_sql() { psql -q -X -v ON_ERROR_STOP=1 --single-transaction -f "$1"; }

echo "Applying Supabase stand-in"
run_sql "$ROOT/supabase/tests/bootstrap.sql"

HAS_PG_CRON="$(psql -X -tAc "SELECT count(*) FROM pg_available_extensions WHERE name = 'pg_cron'")"
for f in "$ROOT"/supabase/migrations/*.sql; do
  if grep -qiE '^\s*CREATE EXTENSION[^;]*pg_cron' "$f" && [ "$HAS_PG_CRON" = "0" ]; then
    echo "Skipping $(basename "$f") (pg_cron is not installed locally)"
    continue
  fi
  echo "Applying $(basename "$f")"
  run_sql "$f"
done

echo "Running security tests"
GINIE_DB_TESTS=1 npx vitest run --config "$ROOT/vitest.db.config.ts"

# Reversibility: roll every migration that has a rollback back (newest first),
# check the original (insecure) policies are really restored, re-apply them
# (oldest first), and run the whole suite again.
DOWNS=()
while IFS= read -r f; do DOWNS+=("$f"); done < <(ls "$ROOT"/supabase/rollbacks/*.down.sql 2>/dev/null | sort -r)

for down in ${DOWNS[@]+"${DOWNS[@]}"}; do
  echo "Rolling back: $(basename "$down")"
  run_sql "$down"
done

if [ ${#DOWNS[@]} -gt 0 ]; then
  RESTORED="$(psql -X -tAc "SELECT count(*) FROM pg_policies WHERE policyname IN ('Users can view all profiles', 'Users can insert own role', 'Participants can rate', 'Job images are publicly accessible')")"
  if [ "$RESTORED" != "4" ]; then
    echo "error: rollback did not restore the original policies" >&2
    exit 1
  fi
  echo "Rollback restored the original policies"
fi

for (( i=${#DOWNS[@]}-1; i>=0; i-- )); do
  up="$ROOT/supabase/migrations/$(basename "${DOWNS[$i]}" .down.sql).sql"
  echo "Re-applying $(basename "$up")"
  run_sql "$up"
done

if compgen -G "$ROOT/supabase/rollbacks/*.down.sql" >/dev/null; then
  echo "Running security tests again after rollback + re-apply"
  GINIE_DB_TESTS=1 npx vitest run --config "$ROOT/vitest.db.config.ts"
fi

echo "Database tests passed"
