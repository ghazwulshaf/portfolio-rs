# Runbook (hosting)

Ubuntu host with Docker (compose v2) and [just](https://github.com/casey/just). Nothing is compiled on the host: `just deploy` verifies the artifacts against `SHA256SUMS`, builds the three small runtime images from them (tagged with `VERSION`), and starts the stack.

## 1. Install (once)

1. DNS records from [DNS.md](DNS.md); open TCP 80, TCP 443 and UDP 443.
2. `git clone git@github.com:ghazwulshaf/portfolio-rs.git /srv/portfolio && cd /srv/portfolio`.
3. `cp .env.example .env`. Set `DOMAIN`, `POSTGRES_PASSWORD`, a new `JWT_SECRET` (`openssl rand -base64 48`) and the three `PUBLIC_*_URL` as `https://…`. Keep `APP_ENV=production`, `INTERNAL_API_URL=http://api:8080`, `SITE_SCHEME=https` and an empty `FEATURES`. The API refuses to start with an example secret, http origins, or a rate-limit multiplier in production. Caddy obtains the certificates itself on the first request.

## 2. Deploy

```bash
git pull
just deploy      # verify, build images, back up, migrate, start (health-waited)
just check       # all checks must pass
```

If the migration fails, `deploy` stops and the old release keeps running. It records `VERSION` in `.deploy/current` and moves the previous value to `.deploy/previous`.

## 3. Admin bootstrap (once)

`printf '%s' "$PASSWORD" | just admin-create <username>`. The password needs at least 12 characters, and an existing user is refused. There is no default account and no seed in production; content is entered in the admin.

## 4. Backup timer (once)

`sudo cp systemd/portfolio-backup.{service,timer} /etc/systemd/system/`, adjust `User`, the paths and the `just` location in the service, then `sudo systemctl daemon-reload && sudo systemctl enable --now portfolio-backup.timer`. Check with `systemctl list-timers portfolio-backup.timer` and `journalctl -u portfolio-backup`. Copy `BACKUP_DIR` off the host: RPO 24 h assumes the host survives.

`just backup` writes `pg_dump -Fc` plus a tar of the media volume to `BACKUP_DIR/<UTC stamp>-<version>.{dump,media.tar}`, fails if either is empty and deletes files older than `BACKUP_KEEP_DAYS` (14). It also runs before every deploy.

## 5. Restore

`just restore <stamp>` (stamp = file name without extension, e.g. `20261212T030000Z-v1.0.0`). It stops `api` and `web`, replaces the database in one transaction and the media volume, and starts them again.

## 6. Rollback

`just rollback` starts the images of `.deploy/previous` (kept on the host from the earlier `just deploy`), health-waited, and keeps the data. Migrations are expand/contract, so no down-migration is needed. After a rollback, do not run `just deploy` again until `VERSION` is fixed (`git checkout` the earlier release, or pull a corrected one).

## 7. Upgrade

`git pull` brings the new artifacts and `VERSION`; `just deploy` as above. A `git checkout vX.Y.Z` of an older tag followed by `just deploy` also works, since the schema only grows.

## Local run

`just setup-local && just deploy` runs the same stack over http on `*.localhost` (see README).

## Status

Verified locally: a fresh deploy from the artifacts, `just check`, backup, restore and rollback. **Never exercised on a real host:** DNS and Let's Encrypt, the systemd timer, a fresh Ubuntu install.
