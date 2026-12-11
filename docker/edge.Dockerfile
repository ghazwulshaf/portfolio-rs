# Caddy edge: TLS, routing, headers, /media from the volume, and the prebuilt admin SPA (admin/).
FROM caddy:2-alpine
RUN apk add --no-cache libcap \
    && setcap cap_net_bind_service=+ep /usr/bin/caddy \
    && adduser -D -u 10001 caddyuser \
    && mkdir -p /data /config && chown -R caddyuser /data /config
COPY edge/Caddyfile /etc/caddy/Caddyfile
COPY edge/admin-csp-hash /etc/caddy/admin-csp-hash
COPY admin /srv/admin
USER caddyuser
ENV XDG_DATA_HOME=/data XDG_CONFIG_HOME=/config
CMD ["sh", "-c", "ADMIN_CSP_HASH=$(cat /etc/caddy/admin-csp-hash) exec caddy run --config /etc/caddy/Caddyfile --adapter caddyfile"]
