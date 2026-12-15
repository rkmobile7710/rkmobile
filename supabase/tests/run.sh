#!/usr/bin/env bash
# Spins up a throw-away local Postgres, applies every migration and runs the RLS/CRUD tests.
set -euo pipefail
cd "$(dirname "$0")/.."
PGBIN=/usr/lib/postgresql/16/bin
DIR=$(mktemp -d); PORT=54329
chmod 777 "$DIR"
su postgres -c "$PGBIN/initdb -D $DIR/data -A trust >/dev/null"
su postgres -c "$PGBIN/pg_ctl -D $DIR/data -o '-p $PORT -k /tmp' -l $DIR/log -w start >/dev/null"
trap 'su postgres -c "$PGBIN/pg_ctl -D $DIR/data -m immediate stop >/dev/null" || true; rm -rf "$DIR"' EXIT
PSQL="psql -h /tmp -p $PORT -U postgres -v ON_ERROR_STOP=1 -q"
$PSQL -c "create database rk" postgres
export PGDATABASE=rk
$PSQL -f tests/00_supabase_stubs.sql
for f in migrations/*.sql; do echo "applying $f"; $PSQL -f "$f"; done
$PSQL -f tests/01_rls_and_crud.sql
$PSQL -f tests/02_phase4.sql
$PSQL -f tests/03_phase5.sql
echo "ALL TESTS PASSED"
