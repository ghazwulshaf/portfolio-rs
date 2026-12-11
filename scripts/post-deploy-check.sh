#!/bin/sh
# Post-deploy checks against a running stack (see deploy/DNS.md).
# Usage: deploy/post-deploy-check.sh <domain> [https|http]
# http is for the local release stack only: certificate and HSTS checks are skipped.
set -u
D="${1:?usage: post-deploy-check.sh <domain> [https|http]}"
S="${2:-https}"
WEB="$S://$D"; API="$S://api.$D"; ADMIN="$S://admin.$D"; WWW="$S://www.$D"
EVIL="https://evil.example"
fail=0

ok() { echo "ok   $*"; }
bad() { echo "FAIL $*"; fail=1; }
# Response headers only, lower-cased names, CR stripped.
hdrs() { curl -sS -o /dev/null -D - --max-time 15 "$@" 2>/dev/null | tr -d '\r' | sed 's/^\([^:]*\):/\L\1:/'; }
code() { curl -sS -o /dev/null -w '%{http_code}' --max-time 15 "$@" 2>/dev/null; }
has() { printf '%s\n' "$1" | grep -qi "$2"; }

echo "== 200 on every host"
for url in "$WEB/id" "$WEB/en" "$API/health" "$API/v1/projects?lang=en" "$ADMIN/" "$ADMIN/projects"; do
  c=$(code "$url"); [ "$c" = 200 ] && ok "200 $url" || bad "$url returned ${c:-no response}"
done
r=$(curl -sS -o /dev/null -w '%{http_code} %{redirect_url}' --max-time 15 "$WEB/" 2>/dev/null)
case "$r" in 30[1278]\ "$WEB/id"|30[1278]\ "$WEB/en"|30[1278]\ /id|30[1278]\ /en) ok "/ redirects to a locale";; *) bad "/: got '$r'";; esac
r=$(curl -sS -o /dev/null -w '%{http_code} %{redirect_url}' --max-time 15 "$WWW/en/about" 2>/dev/null)
[ "$r" = "308 $WEB/en/about" ] && ok "www redirects 308 to $WEB" || bad "www: got '$r', want '308 $WEB/en/about'"

if [ "$S" = https ]; then
  echo "== certificates (valid, matching host, > 14 days left)"
  for h in "$D" "www.$D" "api.$D" "admin.$D"; do
    if echo | openssl s_client -connect "$h:443" -servername "$h" -verify_hostname "$h" -verify_return_error 2>/dev/null \
        | openssl x509 -noout -checkend 1209600 >/dev/null 2>&1; then
      ok "certificate $h"
    else
      bad "certificate $h invalid, wrong host or expiring within 14 days"
    fi
  done
fi

echo "== security headers"
# Caddy compresses bodies of 512 bytes or more, so each URL here has a real body.
for url in "$WEB/en" "$API/v1/site?lang=en" "$ADMIN/"; do
  h=$(hdrs -H 'Accept-Encoding: zstd, gzip' "$url")
  has "$h" '^x-content-type-options: nosniff' || bad "nosniff missing on $url"
  has "$h" '^referrer-policy: ' || bad "Referrer-Policy missing on $url"
  has "$h" '^content-security-policy: ' || bad "CSP missing on $url"
  has "$h" '^content-encoding: \(zstd\|gzip\)' || bad "no zstd/gzip on $url"
  has "$h" '^server: ' && bad "Server header leaked on $url"
  [ "$S" = https ] && { has "$h" '^strict-transport-security: max-age=[1-9]' || bad "HSTS missing on $url"; }
  ok "headers checked $url"
done
# The web CSP (with nonce) is a <meta> in the page.
curl -sS --max-time 15 "$WEB/en" | grep -q "http-equiv=\"Content-Security-Policy\"[^>]*nonce-" \
  && ok "web nonce CSP in page" || bad "web nonce CSP meta missing"

echo "== media cache (first media URL in the public API, if any)"
m=$(curl -sS --max-time 15 "$API/v1/projects?lang=en&per_page=12" | grep -o "\"[^\"]*/media/[^\"]*\"" | head -1 | tr -d '"')
if [ -n "$m" ]; then
  h=$(hdrs "$m")
  has "$h" '^cache-control: .*immutable' && has "$h" "^content-security-policy: .*sandbox" \
    && ok "media immutable + sandbox $m" || bad "media headers wrong on $m"
else
  echo "skip no media referenced yet"
fi

echo "== CORS"
pre() { hdrs -X OPTIONS -H "Origin: $1" -H 'Access-Control-Request-Method: POST' \
  -H 'Access-Control-Request-Headers: content-type' "$API/v1/auth/refresh"; }
has "$(pre "$EVIL")" '^access-control-allow-origin:' && bad "CORS allows $EVIL" || ok "CORS rejects unknown origin"
has "$(hdrs -H "Origin: $EVIL" "$API/v1/site?lang=en")" '^access-control-allow-origin:' \
  && bad "CORS allows $EVIL on GET" || ok "CORS GET rejects unknown origin"
has "$(pre "$ADMIN")" "^access-control-allow-origin: $ADMIN\$" && ok "CORS allows $ADMIN" || bad "CORS refuses $ADMIN"
c=$(code -X POST -H "Origin: $EVIL" "$API/v1/auth/refresh")
[ "$c" = 403 ] || [ "$c" = 401 ] && ok "refresh from unknown origin refused ($c)" || bad "refresh from unknown origin returned $c"

echo "== admin is noindex"
for url in "$ADMIN/" "$ADMIN/login"; do
  has "$(hdrs "$url")" '^x-robots-tag: noindex' && ok "noindex $url" || bad "X-Robots-Tag missing on $url"
done
curl -sS --max-time 15 "$ADMIN/robots.txt" | grep -q '^Disallow: /$' && ok "admin robots.txt disallows all" || bad "admin robots.txt"
c=$(code "$API/v1/admin/projects"); [ "$c" = 401 ] && ok "admin API needs a token (401)" || bad "admin API returned $c without a token"

[ "$fail" = 0 ] && echo "ALL CHECKS PASSED" || echo "SOME CHECKS FAILED"
exit "$fail"
