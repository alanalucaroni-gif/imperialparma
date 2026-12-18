#!/bin/sh
(
set -eu
psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" <<'SQL'
\getenv repl_key REPL_KEY
CREATE ROLE imperial_replica WITH LOGIN REPLICATION PASSWORD :'repl_key';
\getenv read_key READ_KEY
CREATE ROLE imperial_leitura WITH LOGIN PASSWORD :'read_key';
SQL
echo 'host replication imperial_replica 0.0.0.0/0 scram-sha-256' >> "$PGDATA/pg_hba.conf"
)
