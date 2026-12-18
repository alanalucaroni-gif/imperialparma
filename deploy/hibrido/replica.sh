#!/bin/sh
set -eu
umask 077
export PGPASSFILE=/var/lib/postgresql/data/.pgpass
printf '127.0.0.1:15433:replication:imperial_replica:%s\n' "$REPL_KEY" > "$PGPASSFILE"
unset REPL_KEY
if [ ! -f "$PGDATA/PG_VERSION" ]; then
  tmp=$(mktemp -d /var/lib/postgresql/data/inicial.XXXXXXXX)
  trap 'rm -rf "$tmp"' EXIT
  pg_basebackup -d "host=127.0.0.1 port=15433 user=imperial_replica passfile=$PGPASSFILE application_name=imperial_cloud" -D "$tmp" -X stream -R -w
  test -f "$tmp/standby.signal"
  test ! -e "$PGDATA"
  mv "$tmp" "$PGDATA"
  trap - EXIT
fi
test -f "$PGDATA/standby.signal" || exit 1
exec postgres -D "$PGDATA" -c hot_standby=on -c listen_addresses=127.0.0.1 -p 15434
