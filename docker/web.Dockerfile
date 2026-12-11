# Runtime image from the prebuilt SSR binary (bin/web) and its assets (web/site).
FROM gcr.io/distroless/cc-debian12:nonroot
WORKDIR /app
COPY bin/web /app/web
COPY web/site /app/site
ENV LEPTOS_OUTPUT_NAME=web LEPTOS_SITE_ROOT=/app/site LEPTOS_SITE_PKG_DIR=pkg \
    LEPTOS_SITE_ADDR=0.0.0.0:3000 LEPTOS_ENV=PROD
USER nonroot
EXPOSE 3000
ENTRYPOINT ["/app/web"]
