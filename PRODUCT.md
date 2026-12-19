# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Solo homelab/NAS admin managing a household Jellyfin and Seerr media server. Operates the app to reclaim disk space safely without deleting titles the requester or other household members still want or are actively watching.

## Product Purpose

WatchedSeerr bridges Seerr media requests with live Jellyfin playback history so the admin can audit retention status, spot inactive or completed media, verify household viewing conflicts, and manually purge files from Radarr/Sonarr with confidence. Success means fast, accurate retention triage and zero accidental deletions.

## Positioning

Reconciles split Jellyfin and Seerr user identities into household-level playback status per requested title—explicitly distinguishing safe-to-purge titles from active household conflicts and aborted playback starts (ignoring Jellyfin's raw `PlayCount` when `PlaybackPositionTicks === 0`). Unlike automated retention daemons, deletion is strictly human-reviewed.

## Operating Context

- Single-instance, self-hosted web app (Docker Compose, Proxmox LXC, or baremetal) with SQLite persistence (`./data/watchedseerr.db`).
- Deployed behind the operator's reverse proxy or VPN with no built-in authentication.
- Used alongside Jellyfin, Seerr, Radarr, and Sonarr; external references link to IMDb and Letterboxd.
- Triage happens on both desktop and mobile/PWA (`display: standalone`), including on-the-go checks triggered by optional scheduled Discord audit alerts (`POST /api/cron`).

## Capabilities and Constraints

- **Core workflows:**
  - Retention audit queue (`/`) classifying media into `Safe`, `New`, `Conflict`, and `Ghost` statuses.
  - TV series expansion with per-season/episode watch progress, quality, and disk size aggregation.
  - Watch Matrix (`/matrix`) showing household user × title playback state.
  - Detail sheet with safe purging (unmonitors in Radarr/Sonarr and deletes local files by default, with optional full removal).
  - Whitelist pinning to block purging of specific movies or shows.
  - Optional Discord webhook summaries via `/api/cron` protected by `CRON_SECRET`.
- **Hard constraints:**
  - Manual triage only — never auto-delete media.
  - Single-admin, no built-in auth (assumes reverse proxy/VPN boundary).
  - Mobile/PWA triage is a first-class workflow alongside desktop.
  - `DISABLE_DELETE` kill-switch prevents destructive actions when enabled.
  - 60-second in-memory audit cache invalidated on refresh, whitelist toggle, or purge.
- **Canonical terminology:** `Safe` (requester finished or abandoned; no active household viewing), `New` (unplayed inside `ghostThresholdDays`, default 30d), `Conflict` (non-requester or requester actively watching / played within `conflictThresholdDays`, default 60d), `Ghost` (unplayed past `ghostThresholdDays` with no household conflict), `Whitelist` (pinned against purge).

## Brand Commitments

- **Name:** WatchedSeerr
- **Voice:** Terse, direct operator voice—scannable labels and clear destructive-action warnings over marketing copy.
- **Existing assets:**
  - App icons: `public/icon.svg`, `public/icon-192.png`, `public/icon-512.png`, `public/apple-touch-icon.png`
  - Service icons: `public/jellyfin.svg`, `public/seerr.svg`, `public/radarr.svg`, `public/sonarr.svg`, `public/imdb.svg`, `public/letterboxd.svg`

## Evidence on Hand

- Functional app and specs in `app/`, `components/`, `db/`, and `specs/01-architecture-and-data-layer.md` through `specs/06-detail-sheet-and-mobile-ux.md`.
- Deployment and cron docs in `docs/deployment.md` and `docs/proxmox-cron.md`.
- Unit tests in `tests/`.
- No testimonials, pricing, public marketing claims, or multi-tenant deployment evidence exist; do not fabricate them.

## Product Principles

1. **Human in the loop before deletion.** Surface clear evidence (requester, household conflict, disk size, last played) and require explicit manual confirmation to purge.
2. **Trustworthy playback signals.** Guard against false positives (such as Jellyfin's aborted-start `PlayCount` or collapsed boxset items) so `Safe` actually means safe.
3. **One-glance retention triage.** Status classifications, household viewing state, and reclaimable storage should scan immediately on desktop and mobile alike.
4. **Stay lightweight and self-contained.** Single-admin SQLite + reverse-proxy deployment with zero unnecessary multi-user auth or SaaS overhead.

## Accessibility & Inclusion

- Standard WCAG AA contrast and full keyboard navigation across triage tables, watch matrix, dialogs, and detail sheets.
