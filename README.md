# portfolio-rs (rilis siap deploy)

Repo ini berisi **hasil build** aplikasi portofolio, bukan source. Source, Dockerfile build, dan CI ada di repo project [`project-portfolio-rs`](https://github.com/ghazwulshaf/project-portfolio-rs). Versi di repo ini selalu sama dengan tag di sana (lihat `VERSION`, `BUILD_INFO`).

Isi artefak (Linux x86_64, glibc):

| Path | Isi |
|---|---|
| `bin/api` | binary API (Axum), migrasi database tertanam |
| `bin/web` | binary SSR (Leptos) |
| `web/site/` | aset web: wasm, JS, CSS, font |
| `admin/` | SPA admin hasil `trunk build --release` |
| `edge/Caddyfile`, `edge/admin-csp-hash` | konfigurasi Caddy dan hash CSP admin |
| `SHA256SUMS` | checksum semua artefak; `just verify` memeriksanya |
| `docker/*.Dockerfile` | Dockerfile runtime saja (tanpa toolchain Rust) |
| `compose.yaml`, `.env.example`, `.env.local.example` | satu compose untuk lokal dan hosting |
| `justfile`, `scripts/`, `systemd/` | operasi: deploy, rollback, backup, restore, check |
| [DNS.md](DNS.md), [RUNBOOK.md](RUNBOOK.md) | record DNS dan runbook hosting |

Prasyarat: Docker (compose v2) dan [just](https://github.com/casey/just). Tidak perlu Rust, Node, atau registry.

## Lokal

```bash
just setup-local                         # .env dengan rahasia acak, http://portfolio.localhost
just deploy                              # verifikasi, build image dari artefak, migrasi, start
just seed                                # data contoh
printf '%s' 'password-minimal-12' | just admin-create admin
just check
```

Buka `http://portfolio.localhost`, `http://api.portfolio.localhost`, `http://admin.portfolio.localhost` (di WSL2: dari browser Windows). Port 80 harus bebas.

## Hosting

Ringkas: buat record DNS ([DNS.md](DNS.md)), `cp .env.example .env` lalu isi nilai produksi, `just deploy`, `just check`. Langkah lengkap, admin pertama, timer backup, restore, dan rollback: [RUNBOOK.md](RUNBOOK.md).

## Rilis berikutnya

1. Di repo project: tag `vX.Y.Z`.
2. Bangun artefak dari tag itu dan ganti isi repo ini (`scripts/export-release.sh vX.Y.Z <path-repo-ini>` di repo project; perintah yang dipakai tercatat di `BUILD_INFO`).
3. Commit, tag `vX.Y.Z`, push. Di server: `git pull && just deploy`.
