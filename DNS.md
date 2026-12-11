# DNS and post-deploy checks

One server, one `DOMAIN`. Caddy (the `edge` container) obtains a Let's Encrypt certificate for each host on the first request, so every record below must resolve to the server **before** the first `just deploy`; otherwise the ACME HTTP-01/TLS-ALPN-01 challenge fails and Let's Encrypt rate limits apply (5 failures per host per hour).

## Records to create at the registrar

Replace `203.0.113.10` / `2001:db8::10` with the server's public IPv4 / IPv6. Omit the `AAAA` rows if the server has no IPv6: a wrong `AAAA` record breaks certificate issuance.

| Type | Name | Value | TTL | Purpose |
|---|---|---|---|---|
| A | `@` | `203.0.113.10` | 300 | `https://DOMAIN` → web |
| AAAA | `@` | `2001:db8::10` | 300 | same, IPv6 |
| A | `api` | `203.0.113.10` | 300 | `https://api.DOMAIN` → API and `/media` |
| AAAA | `api` | `2001:db8::10` | 300 | same, IPv6 |
| A | `admin` | `203.0.113.10` | 300 | `https://admin.DOMAIN` → admin SPA |
| AAAA | `admin` | `2001:db8::10` | 300 | same, IPv6 |
| CNAME | `www` | `DOMAIN.` (i.e. `@`) | 300 | `https://www.DOMAIN` → 308 to `https://DOMAIN` |
| CAA | `@` | `0 issue "letsencrypt.org"` | 3600 | optional: only Let's Encrypt may issue for the domain and its subdomains |
| CAA | `@` | `0 iodef "mailto:you@example.com"` | 3600 | optional: where CAs report refused requests |

Raise the TTLs to 3600 once the deployment is stable. If the registrar does not allow a CNAME on `www` next to other records, use `A`/`AAAA` for `www` as well.

### Firewall

Open TCP 80 (ACME and the http→https redirect), TCP 443 and UDP 443 (HTTP/3). Nothing else is published: Postgres has no host port in the release stack.

### Verify DNS before deploying

```bash
for h in "$DOMAIN" "www.$DOMAIN" "api.$DOMAIN" "admin.$DOMAIN"; do
  printf '%-28s A=%s AAAA=%s\n' "$h" "$(dig +short A "$h" | tail -1)" "$(dig +short AAAA "$h" | tail -1)"
done
dig +short CAA "$DOMAIN"
```

All four hosts must show the server's address.

## Post-deploy check

After `just deploy` (and after every renewal-related incident):

```bash
just check                                        # production: DOMAIN and SITE_SCHEME from .env
sh scripts/post-deploy-check.sh "$DOMAIN"         # the same, from any machine with curl and openssl
sh scripts/post-deploy-check.sh portfolio.localhost http   # a local release stack (no certificates)
```

It runs every check, prints one line per check and exits non-zero if any failed:

| Group | Checks |
|---|---|
| 200 on every host | `/id` and `/en` (web; `/` redirects to a locale), `/health` and `/v1/projects` (api), `/` and an SPA deep link (admin); `www` answers 308 to the apex with the path kept |
| Certificates (https) | the chain verifies, the name matches each of the four hosts, more than 14 days left |
| Security headers | `nosniff`, `Referrer-Policy`, a CSP, zstd/gzip encoding, no `Server` header, HSTS (https) on web, api and admin; the web page carries its nonce CSP `<meta>` |
| Media | the first `/media/…` URL the API returns has `immutable` caching and `CSP: sandbox` (skipped on an empty site) |
| CORS | a preflight and a GET from `https://evil.example` get no `Access-Control-Allow-Origin`; the admin origin is allowed; a refresh POST from an unknown origin is refused |
| Admin noindex | `X-Robots-Tag: noindex` on `/` and `/login`; `robots.txt` is `Disallow: /`; the admin API answers 401 without a token |

The script needs only `curl`, `openssl` and POSIX `sh`, so it can also run from a laptop against the real host.
