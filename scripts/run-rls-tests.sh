#!/usr/bin/env bash
set -euo pipefail
DB_NAME="${FINNOVA_RLS_DB:-finnova_rls}"
PSQL=(sudo -u postgres psql -v ON_ERROR_STOP=1)
"${PSQL[@]}" -c "drop database if exists ${DB_NAME};"
"${PSQL[@]}" -c "create database ${DB_NAME};"
"${PSQL[@]}" -d "${DB_NAME}" -f supabase/tests/local_auth_storage_stub.sql
for migration in supabase/migrations/*.sql; do
  "${PSQL[@]}" -d "${DB_NAME}" -f "${migration}"
done
"${PSQL[@]}" -d "${DB_NAME}" -f supabase/tests/phase3_rls.sql
