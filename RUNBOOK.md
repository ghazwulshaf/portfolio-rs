# Runbook

Ubuntu host with Docker (compose v2) and [just](https://github.com/casey/just). This repository holds only operations; the application source, Dockerfiles, Caddyfile and CI live in the project repo (`github.com/ghazwulshaf/project-portfolio-rs`). Its CI builds the three images, tests them (e2e, Lighthouse, load gate) and pushes `ghcr.io/ghazwulshaf/portfolio-{api,web,edge}` tagged with the full git sha, plus the version (for example `v1.0.0`) for a `v*` tag.

The `RELEASE` file names the image tag this checkout deploys. A release here is a commit that changes `RELEASE`, tagged with the same version.

## 1. Install (once)

1. DNS records from [DNS.md](DNS.md); open TCP 80, TCP 443 and UDP 443.
2. `git clone git@github.com:ghazwulshaf/portfolio-rs.git /srv/portfolio && cd /srv/portfolio`.
3. `cp .env.example .env`. Set `DOMAIN`, `POSTGRES_PASSWORD`, a new `JWT_SECRET` (`openssl rand -base64 48`), and the three `PUBLIC_*_URL` as `https://…`. Keep `APP_ENV=production`, `INTERNAL_API_URL=http://api:8080`, `SITE_SCHEME=https` and an empty `FEATURES`. The API refuses to start with the example secret or http origins in production. Caddy obtains the certificates itself on the first request.
4. Registry access: if the GHCR packages are private, `docker login ghcr.io -u ghazwulshaf` with a token that has `read:packages`.

## 2. Deploy

```bash
git pull                 # RELEASE now names the new version
just deploy              # or: just deploy <tag>, a version or a full sha
just check               # all checks must pass
```

`just deploy` pulls the images and starts `db` (a fresh host has none yet). It then takes a backup (empty on a fresh host) and runs `api migrate`; if the migration fails it stops there and the old release keeps running. Next it starts the stack, waiting for every healthcheck, and records the tag in `.deploy/current`, moving the old value to `.deploy/previous`.

## 3. Admin bootstrap (once)

`printf '%s' "$PASSWORD" | just admin-create <username>`. The password needs at least 12 characters, and an existing user is refused. There is no default account and no seed in production; content is entered in the admin.

## 4. Backup timer (once)

`sudo cp systemd/portfolio-backup.{service,timer} /etc/systemd/system/`, adjust `User`, the paths and the `just` location in the service, then `sudo systemctl daemon-reload && sudo systemctl enable --now portfolio-backup.timer`. Check with `systemctl list-timers portfolio-backup.timer` and `journalctl -u portfolio-backup`. Copy `BACKUP_DIR` off the host: RPO 24 h assumes the host survives.

`just backup` writes `pg_dump -Fc` from the `db` container plus a tar of the media volume (read through the `postgres:alpine` image, since the api image is distroless). The files are `BACKUP_DIR/<UTC stamp>-<tag>.{dump,media.tar}`. It fails if either file is empty and deletes files older than `BACKUP_KEEP_DAYS` (14). It runs before every deploy and daily from the timer.

## 5. Restore

`just restore <stamp>` (stamp = file name without extension, e.g. `20261211T030000Z-v1.0.0`). It stops `api` and `web`, replaces the database in one transaction and the media volume, and starts them again. Measured: about 5 s for the seed data; a 10k-project database restores in under 1 s.

## 6. Rollback

`just rollback` redeploys `.deploy/previous` (health-waited) and keeps the data; measured: 16 s. Migrations are expand/contract, so no down-migration is needed. Fix data problems with `just restore <stamp>`.

## 7. Feature flags

None are active (`FEATURES` stays empty); a flag is removed in the release that finishes its feature.

## Drill status

The M16 local drill (release images, this compose file, http, seed data) covered a fresh deploy, a second deploy, backup, restore of data and media, rollback, and all four hosts answering. **Never exercised on a real host:** DNS and Let's Encrypt on four hosts, the systemd timer firing, a fresh Ubuntu install, GHCR pulls. Run steps 1–4 on the first real deployment.
