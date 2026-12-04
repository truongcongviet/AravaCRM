#!/bin/sh
# Opens psql on the project's Supabase database (session pooler, IPv4).
# Usage: scripts/db.sh -f supabase/migrations/0001_init.sql
cd "$(dirname "$0")/.." || exit 1
set -a && . ./.env.local && set +a
PGPASSWORD="$SUPABASE_DB_PASSWORD" PGCONNECT_TIMEOUT=15 exec psql \
  "host=aws-0-ap-northeast-1.pooler.supabase.com port=5432 dbname=postgres user=postgres.qsfpzljulmnthemxydgf sslmode=require" \
  -v ON_ERROR_STOP=1 "$@"
