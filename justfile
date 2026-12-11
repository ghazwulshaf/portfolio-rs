set dotenv-load := true
set shell := ["bash", "-euo", "pipefail", "-c"]
set positional-arguments := true

# The image tag this checkout releases (a project version tag such as v1.0.0, or a full git sha).
release := `cat RELEASE`
# The tag that is running now; falls back to RELEASE before the first deploy.
current := `cat .deploy/current 2>/dev/null || cat RELEASE`
compose := "TAG=" + current + " docker compose"

default:
    @just --list

# Pull the images, back up, migrate, start (health-waited) and record the release. Default: RELEASE.
deploy tag=release:
    #!/usr/bin/env bash
    set -euo pipefail
    mkdir -p .deploy
    TAG={{tag}} docker compose pull api web edge
    # A fresh host has no database yet: start it so the pre-deploy backup (empty then) can run.
    TAG={{tag}} docker compose up -d --wait db
    just backup
    # On a failed migration stop here: the old release keeps running.
    TAG={{tag}} docker compose run --rm api migrate
    TAG={{tag}} docker compose up -d --wait
    [ -f .deploy/current ] && cp .deploy/current .deploy/previous || true
    echo {{tag}} > .deploy/current
    echo "deployed {{tag}}; now run: just check"

# Redeploy the previous release; the schema stays (migrations are expand/contract).
rollback:
    #!/usr/bin/env bash
    set -euo pipefail
    [ -s .deploy/previous ] || { echo "no .deploy/previous: nothing to roll back to" >&2; exit 1; }
    TAG=$(cat .deploy/previous) docker compose up -d --wait
    cp .deploy/current .deploy/rolled-back-from
    cp .deploy/previous .deploy/current

# Post-deploy checks against the live hosts (DOMAIN and SITE_SCHEME from .env).
check:
    sh scripts/post-deploy-check.sh "$DOMAIN" "${SITE_SCHEME:-https}"

# Database dump + media archive in BACKUP_DIR; files older than BACKUP_KEEP_DAYS (14) are deleted.
backup:
    #!/usr/bin/env bash
    set -euo pipefail
    d="${BACKUP_DIR:-./backups}"; mkdir -p "$d"
    s="$(date -u +%Y%m%dT%H%M%SZ)-{{current}}"
    vol="${COMPOSE_PROJECT_NAME:-portfolio}_media"
    {{compose}} exec -T db pg_dump -U portfolio -Fc portfolio > "$d/$s.dump"
    # The api image is distroless (no tar): read the media volume through the db image (alpine).
    docker run --rm -v "$vol":/media:ro --entrypoint tar postgres:18-alpine -C /media -cf - . > "$d/$s.media.tar"
    [ -s "$d/$s.dump" ] && [ -s "$d/$s.media.tar" ] || { echo "backup $s is empty" >&2; exit 1; }
    find "$d" -maxdepth 1 -type f \( -name '*.dump' -o -name '*.media.tar' \) -mtime +"${BACKUP_KEEP_DAYS:-14}" -delete
    echo "$d/$s"

# Restore database and media from BACKUP_DIR/<stamp>.{dump,media.tar}; api and web stop meanwhile.
restore stamp:
    #!/usr/bin/env bash
    set -euo pipefail
    d="${BACKUP_DIR:-./backups}"
    vol="${COMPOSE_PROJECT_NAME:-portfolio}_media"
    [ -s "$d/{{stamp}}.dump" ] && [ -s "$d/{{stamp}}.media.tar" ] || { echo "missing backup files for {{stamp}}" >&2; exit 1; }
    {{compose}} stop api web
    {{compose}} exec -T db pg_restore -U portfolio -d portfolio --clean --if-exists --single-transaction < "$d/{{stamp}}.dump"
    docker run --rm -i -v "$vol":/media --entrypoint sh postgres:18-alpine -c 'find /media -mindepth 1 -delete && tar -C /media -xf -' < "$d/{{stamp}}.media.tar"
    {{compose}} start api web

# Create the admin account; the password is read from stdin (at least 12 characters).
admin-create username:
    {{compose}} exec -T api /usr/local/bin/api admin-create "$1"

ps:
    {{compose}} ps

logs:
    {{compose}} logs -f --tail=100

down:
    {{compose}} down
