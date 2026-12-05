#!/bin/sh
set -e
BASE=http://127.0.0.1:3000

echo "=== 1. HOME ==="
wget -qO /tmp/home.html -S "$BASE/" 2>/tmp/home.hdr
CODE=$(awk '/HTTP\//{c=$2} END{print c}' /tmp/home.hdr)
echo "HTTP $CODE"
grep -o '??-??-??????' /tmp/home.html | head -n1
grep -o '/p/[a-z0-9]*' /tmp/home.html | sort -u

echo "=== 2. AUTH DEMO ==="
wget -qO /tmp/auth.json -S --header='Content-Type: application/json' --post-data='{}' "$BASE/api/auth/demo" 2>/tmp/auth.hdr
cat /tmp/auth.hdr
echo
cat /tmp/auth.json
echo
COOKIE=$(awk 'BEGIN{IGNORECASE=1} /^  Set-Cookie:/{sub(/^  Set-Cookie: /,""); print; exit}' /tmp/auth.hdr | cut -d';' -f1)
echo "COOKIE=$COOKIE"

echo "=== 3. PROPOSALS WITH SESSION ==="
wget -qO- --header="Cookie: $COOKIE" "$BASE/api/proposals" | head -c 900
echo

echo "=== 4. PUBLIC PROPOSAL PAGE ==="
wget -qO /tmp/p.html -S "$BASE/p/w8pdrdu6" 2>/tmp/p.hdr
CODE=$(awk '/HTTP\//{c=$2} END{print c}' /tmp/p.hdr)
echo "HTTP $CODE"
grep -o '?????????? ???????? ??? ??????-?????' /tmp/p.html | head -n1
grep -o '???????????' /tmp/p.html | head -n1

echo "=== 5. TRACK OPEN ==="
wget -qO- --header='Content-Type: application/json' --post-data='{"event":"OPEN"}' "$BASE/api/p/w8pdrdu6/track"
echo

echo "=== 6. SETTINGS ==="
wget -qO- --header="Cookie: $COOKIE" "$BASE/api/settings"
echo

echo "=== 7. TEST TELEGRAM (expect skipped without token) ==="
wget -qO- --header='Content-Type: application/json' --header="Cookie: $COOKIE" --post-data='{}' "$BASE/api/settings/test-telegram"
echo

echo "=== 8. UNAUTH PROPOSALS (expect 401) ==="
set +e
wget -qO- "$BASE/api/proposals" 2>/tmp/unauth.err
echo "exit=$?"
cat /tmp/unauth.err
set -e

echo "=== SMOKE DONE ==="
