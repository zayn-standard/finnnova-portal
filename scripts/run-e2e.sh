#!/usr/bin/env bash
set -euo pipefail

if supabase status >/dev/null 2>&1; then
  SUPABASE=(supabase)
elif sudo supabase status >/dev/null 2>&1; then
  SUPABASE=(sudo supabase)
else
  SUPABASE=(sudo supabase)
fi

if ! "${SUPABASE[@]}" status >/dev/null 2>&1; then
  sudo iptables-legacy -P FORWARD ACCEPT || true
  "${SUPABASE[@]}" start
fi

eval "$("${SUPABASE[@]}" status -o env | sed 's/^/export /')"
export NEXT_PUBLIC_SUPABASE_URL="${API_URL}"
export NEXT_PUBLIC_SUPABASE_ANON_KEY="${ANON_KEY}"
export SUPABASE_SERVICE_ROLE_KEY="${SERVICE_ROLE_KEY}"
export MAILPIT_URL="${MAILPIT_URL:-http://127.0.0.1:54324}"
export PLAYWRIGHT_BASE_URL="${PLAYWRIGHT_BASE_URL:-http://localhost:3010}"
export FINNOVA_ADMIN_EMAILS="${FINNOVA_ADMIN_EMAILS:-bootstrap-admin@e2e.finnova.test}"
export NEXT_PUBLIC_FINNOVA_MAILING_ADDRESS="${NEXT_PUBLIC_FINNOVA_MAILING_ADDRESS:-Business mailing address configured for enrollment}"
export ISO_PII_ENCRYPTION_KEY="${ISO_PII_ENCRYPTION_KEY:-finnova-e2e-iso-pii-key}"
unset RESEND_API_KEY || true
unset FINNOVA_DEMO_MODE || true

"${SUPABASE[@]}" migration up
rm -f /tmp/finnova-e2e-totp.json
node scripts/seed-e2e.mjs
npx playwright test "$@"
