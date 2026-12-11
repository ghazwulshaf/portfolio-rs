# Runtime image from the prebuilt binary in bin/api (built by the project repo for this VERSION).
FROM busybox:1.37 AS dirs
RUN mkdir -p /out/media

FROM gcr.io/distroless/cc-debian12:nonroot
COPY bin/api /usr/local/bin/api
COPY --from=dirs --chown=65532:65532 /out/media /data/media
USER nonroot
EXPOSE 8080
ENTRYPOINT ["/usr/local/bin/api"]
CMD ["serve"]
