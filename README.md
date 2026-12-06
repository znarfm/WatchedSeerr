<p align="center">
  <img src="public/icon.svg" alt="WatchedSeerr" width="72" height="72" />
</p>

<h1 align="center">WatchedSeerr</h1>

<p align="center">
  Media lifecycle auditor bridging Seerr requests with Jellyfin playback history for safe retention triage and disk reclamation.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4" />
  <img src="https://img.shields.io/badge/SQLite-Drizzle-C5F74F?style=flat-square&logo=sqlite&logoColor=black" alt="SQLite & Drizzle" />
  <img src="https://img.shields.io/badge/TanStack_Table-9-FF4154?style=flat-square&logo=reactquery&logoColor=white" alt="TanStack Table" />
  <img src="https://img.shields.io/badge/Docker-Ready-2496ED?style=flat-square&logo=docker&logoColor=white" alt="Docker" />
</p>

---

## Features

- **Retention Triage** — Classifies requested media by playback state across all household members.
- **TV Episode Expansion** — Inspect per-season/episode watch progress, quality, and disk size.
- **Watch Matrix (`/matrix`)** — Grid of every household user's progress per title.
- **Safe Purging** — Unmonitors in Radarr/Sonarr and deletes local files by default, with optional full removal and a `DISABLE_DELETE` kill-switch.
- **Whitelist** — Pin movies or shows so they can never be purged.
- **Discord Alerts** — Optional `/api/cron` endpoint sends audit summaries to Discord.

## Status Badges

|     | Status       | Meaning                                                       |
| --- | ------------ | ------------------------------------------------------------- |
| 🟢  | **Safe**     | Requester finished or abandoned; no active household viewing. |
| 🔵  | **New**      | Recently requested; still inside the grace window.            |
| 🟡  | **Conflict** | Another household member is actively watching.                |
| 🔴  | **Ghost**    | Unplayed past the inactivity threshold.                       |

## Deployment

### Docker Compose

```bash
cp .env.example .env
# Edit .env with your Jellyfin, Seerr, and optional Radarr/Sonarr credentials
docker compose up -d --build
```

Persists the SQLite database to `./data/watchedseerr.db`. See [docs/deployment.md](docs/deployment.md) for Proxmox LXC and baremetal setups.

### Scheduled Audit (Optional)

```bash
# Daily at 4 AM
0 4 * * * curl -s -X POST http://localhost:3000/api/cron -H "Authorization: Bearer YOUR_CRON_SECRET"
```

See [docs/proxmox-cron.md](docs/proxmox-cron.md) for details.

---

## Development

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

```bash
pnpm lint                                  # Oxlint
pnpm typecheck                             # TypeScript
./node_modules/.bin/tsx --test tests/*.test.ts  # Unit tests
```
