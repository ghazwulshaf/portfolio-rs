set dotenv-load := true
set shell := ["bash", "-euo", "pipefail", "-c"]
set positional-arguments := true

# The release in this checkout (image tag and git tag), e.g. v1.0.0.
version := `cat VERSION`
# The release running now; falls back to VERSION before the first deploy.
current := `cat .deploy/current 2>/dev/null || cat VERSION`
compose := "TAG=" + current + " docker compose"

default:
    @just --list

# Local only: create .env from .env.local.example with fresh random secrets.
setup-local:
    #!/usr/bin/env bash
    set -euo pipefail
    [ ! -e .env ] || { echo ".env exists; remove it first to regenerate" >&2; exit 1; }
    sed -e "s/^POSTGRES_PASSWORD=.*/POSTGRES_PASSWORD=$(openssl rand -hex 24)/" \
        -e "s/^JWT_SECRET=.*/JWT_SECRET=$(openssl rand -hex 32)/" .env.local.example > .env
    echo "wrote .env (local, http://portfolio.localhost)"

# Check the artifacts against SHA256SUMS.
verify:
    sha256sum --quiet -c SHA256SUMS && echo "artifacts ok ({{version}})"

# Build the three runtime images from the artifacts, tagged with VERSION.
build: verify
    TAG={{version}} docker compose build

# Build, back up, migrate, start (health-waited) and record VERSION as the running release.
deploy: build
    #!/usr/bin/env bash
    set -euo pipefail
    mkdir -p .deploy
    # On a fresh host let compose create the media volume from the api image, so the api user owns it.
    # Otherwise the backup below would create it, owned by root, and uploads would fail.
    docker volume inspect "${COMPOSE_PROJECT_NAME:-portfolio-release}_media" >/dev/null 2>&1 \
        || TAG={{version}} docker compose up --no-start api
    # A fresh host has no database yet: start it so the pre-deploy backup (empty then) can run.
    TAG={{version}} docker compose up -d --wait db
    just backup
    # On a failed migration stop here: the old release keeps running.
    TAG={{version}} docker compose run --rm api migrate
    TAG={{version}} docker compose up -d --no-build --wait
    [ -f .deploy/current ] && [ "$(cat .deploy/current)" != "{{version}}" ] && cp .deploy/current .deploy/previous || true
    echo {{version}} > .deploy/current
    echo "running {{version}}; check with: just check"

# Start the previous release again from its images (kept locally); the schema stays (expand/contract).
rollback:
    #!/usr/bin/env bash
    set -euo pipefail
    [ -s .deploy/previous ] || { echo "no .deploy/previous: nothing to roll back to" >&2; exit 1; }
    TAG=$(cat .deploy/previous) docker compose up -d --no-build --wait
    cp .deploy/current .deploy/rolled-back-from
    cp .deploy/previous .deploy/current

# Post-deploy checks against DOMAIN (https on a host, http locally).
check:
    sh scripts/post-deploy-check.sh "$DOMAIN" "${SITE_SCHEME:-https}"

# Local only: sample content (the API refuses to seed in production).
seed:
    {{compose}} exec -T api /usr/local/bin/api seed

# Create the admin account; the password is read from stdin (at least 12 characters).
admin-create username:
    {{compose}} exec -T api /usr/local/bin/api admin-create "$1"

# Database dump + media archive in BACKUP_DIR; files older than BACKUP_KEEP_DAYS (14) are deleted.
backup:
    #!/usr/bin/env bash
    set -euo pipefail
    d="${BACKUP_DIR:-./backups}"; mkdir -p "$d"
    s="$(date -u +%Y%m%dT%H%M%SZ)-{{current}}"
    vol="${COMPOSE_PROJECT_NAME:-portfolio-release}_media"
    {{compose}} exec -T db pg_dump -U portfolio -Fc portfolio > "$d/$s.dump"
    # The api image is distroless (no tar): read the media volume through the db image (alpine).
    docker run --rm -v "$vol":/media:ro,nocopy --entrypoint tar postgres:18-alpine -C /media -cf - . > "$d/$s.media.tar"
    [ -s "$d/$s.dump" ] && [ -s "$d/$s.media.tar" ] || { echo "backup $s is empty" >&2; exit 1; }
    find "$d" -maxdepth 1 -type f \( -name '*.dump' -o -name '*.media.tar' \) -mtime +"${BACKUP_KEEP_DAYS:-14}" -delete
    echo "$d/$s"

# Restore database and media from BACKUP_DIR/<stamp>.{dump,media.tar}; api and web stop meanwhile.
restore stamp:
    #!/usr/bin/env bash
    set -euo pipefail
    d="${BACKUP_DIR:-./backups}"
    vol="${COMPOSE_PROJECT_NAME:-portfolio-release}_media"
    [ -s "$d/{{stamp}}.dump" ] && [ -s "$d/{{stamp}}.media.tar" ] || { echo "missing backup files for {{stamp}}" >&2; exit 1; }
    {{compose}} stop api web
    {{compose}} exec -T db pg_restore -U portfolio -d portfolio --clean --if-exists --single-transaction < "$d/{{stamp}}.dump"
    docker run --rm -i -v "$vol":/media:nocopy --entrypoint sh postgres:18-alpine -c 'find /media -mindepth 1 -delete && tar -C /media -xf -' < "$d/{{stamp}}.media.tar"
    {{compose}} up -d --no-build --wait

ps:
    {{compose}} ps

logs:
    {{compose}} logs -f --tail=100

# Stop the stack; data volumes stay.
down:
    {{compose}} down
