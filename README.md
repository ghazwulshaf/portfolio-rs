# portfolio-rs (deploy dan rilis)

Repo operasional untuk men-deploy portofolio ke server produksi. Repo ini **tidak** berisi source. Aplikasi, Dockerfile, Caddyfile dan CI ada di repo project [`project-portfolio-rs`](https://github.com/ghazwulshaf/project-portfolio-rs). CI di sana membangun, menguji dan mendorong image ke GHCR; repo ini hanya menarik image itu berdasarkan tag.

| File | Isi |
|---|---|
| `RELEASE` | Tag image yang di-deploy checkout ini (versi seperti `v1.0.0`, atau sha git lengkap) |
| `compose.yaml` | Stack produksi: `db` (PostgreSQL 18), `api`, `web`, `edge` (Caddy, TLS otomatis) dari `ghcr.io/ghazwulshaf/portfolio-*` |
| `.env.example` | Templat konfigurasi produksi; salin ke `.env` di server |
| `justfile` | `deploy`, `rollback`, `check`, `backup`, `restore`, `admin-create`, `ps`, `logs`, `down` |
| [RUNBOOK.md](RUNBOOK.md) | Instalasi, deploy, bootstrap admin, timer backup, restore, rollback |
| [DNS.md](DNS.md) | Record DNS di registrar dan post-deploy check |
| `scripts/post-deploy-check.sh` | Cek HTTPS, sertifikat, header keamanan, CORS, admin noindex |
| `systemd/` | Unit timer backup harian |
| [CHANGELOG.md](CHANGELOG.md) | Riwayat rilis yang di-deploy |

## Deploy singkat

```bash
git pull && just deploy && just check
```

## Membuat rilis

1. Di repo project: buat tag `vX.Y.Z` dan push; tunggu CI selesai mendorong `portfolio-{api,web,edge}:vX.Y.Z`.
2. Di repo ini: ubah `RELEASE` menjadi `vX.Y.Z`, tambahkan entri di `CHANGELOG.md`, commit, beri tag `vX.Y.Z`, push.
3. Di server: `git pull && just deploy && just check`.
