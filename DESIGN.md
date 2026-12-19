---
name: WatchedSeerr
description: Sharp, instrument-grade media retention console for safe homelab triage and disk reclamation.
colors:
  canvas-light: "oklch(1 0 0)"
  canvas-dark: "oklch(0.145 0.008 326)"
  ink-light: "oklch(0.145 0.008 326)"
  ink-dark: "oklch(0.985 0 0)"
  surface-card-dark: "oklch(0.212 0.019 322.12)"
  primary-light: "oklch(0.212 0.019 322.12)"
  primary-dark: "oklch(0.922 0.005 325.62)"
  muted-light: "oklch(0.96 0.003 325.6)"
  muted-dark: "oklch(0.263 0.024 320.12)"
  muted-ink-light: "oklch(0.542 0.034 322.5)"
  muted-ink-dark: "oklch(0.711 0.019 323.02)"
  border-light: "oklch(0.922 0.005 325.62)"
  border-dark: "oklch(1 0 0 / 10%)"
  input-dark: "oklch(1 0 0 / 15%)"
  ring-light: "oklch(0.711 0.019 323.02)"
  ring-dark: "oklch(0.542 0.034 322.5)"
  status-safe-light: "oklch(0.596 0.145 163.225)"
  status-safe-dark: "oklch(0.765 0.177 163.223)"
  status-conflict-light: "oklch(0.666 0.179 58.318)"
  status-conflict-dark: "oklch(0.828 0.189 84.429)"
  status-new-light: "oklch(0.588 0.158 241.966)"
  status-new-dark: "oklch(0.746 0.16 232.661)"
  status-ghost-light: "oklch(0.586 0.222 17.585)"
  status-ghost-dark: "oklch(0.712 0.194 13.428)"
  status-special-light: "oklch(0.558 0.252 302.321)"
  status-special-dark: "oklch(0.74 0.19 302.321)"
  destructive-light: "oklch(0.577 0.245 27.325)"
  destructive-dark: "oklch(0.704 0.191 22.216)"
typography:
  brand-title:
    fontFamily: "Zen Dots, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  heading:
    fontFamily: "Fira Sans, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0em"
  body:
    fontFamily: "Fira Sans, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.625
    letterSpacing: "0em"
  label:
    fontFamily: "Fira Sans, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0.05em"
  micro:
    fontFamily: "Fira Sans, sans-serif"
    fontSize: "0.625rem"
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: "0em"
  mono:
    fontFamily: "Ubuntu Mono, monospace"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: "0em"
rounded:
  none: "0px"
  base-token: "0.625rem"
spacing:
  page-mobile: "12px"
  page-desktop: "24px"
  section-mobile: "16px"
  section-desktop: "24px"
  card-default: "16px"
  card-compact: "12px"
  control-gap: "6px"
components:
  button-primary:
    backgroundColor: "{colors.primary-light}"
    textColor: "{colors.canvas-light}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "0 10px"
    height: "32px"
  button-outline:
    backgroundColor: "{colors.canvas-light}"
    textColor: "{colors.ink-light}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "0 10px"
    height: "32px"
  button-destructive:
    backgroundColor: "{colors.destructive-light}"
    textColor: "{colors.destructive-light}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "0 10px"
    height: "32px"
  badge-status:
    rounded: "{rounded.none}"
    typography: "{typography.body}"
    padding: "2px 8px"
    height: "20px"
  input-default:
    backgroundColor: "{colors.canvas-light}"
    textColor: "{colors.ink-light}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "4px 10px"
    height: "32px"
  card-stat:
    backgroundColor: "{colors.canvas-light}"
    textColor: "{colors.ink-light}"
    rounded: "{rounded.none}"
    padding: "12px"
---

# Design System: WatchedSeerr

## Overview
**Creative North Star: "The Storage Radar"**

WatchedSeerr presents itself as a sharp, instrument-grade media retention console. Built on the shadcn/ui `base-lyra` preset over Base UI primitives, the interface strips away rounded softness and ambient drop shadows in favor of flat planes, hairline borders, and high-signal semantic color tints.

Every visual choice supports rapid, zero-doubt triage: a single mauve-neutral monochrome chrome keeps noise out of the way so retention states (`Safe`, `Conflict`, `New`, `Ghost`, and pinned `Whitelist` items) carry immediate optical priority. Technical data—disk sizes, TMDB IDs, watch percentages, and dates—aligns cleanly in `Ubuntu Mono` and `tabular-nums`.

The system avoids decorative brand accents, soft pill chrome, and lifted card shadows. Both light and dark modes (`defaultTheme="system"`, hotkey `D`) maintain identical structural sharpness and hairline discipline across desktop tables and mobile/PWA touch surfaces.

**Key Characteristics:**
- Strictly sharp 0px geometry across every control, badge, card, input, and progress bar.
- Flat, hairline-bordered layering with zero ambient drop shadows.
- Mauve-tinted monochrome chrome paired exclusively with semantic retention status tints.
- Compact, information-dense operator typography anchored by `Fira Sans`, `Ubuntu Mono`, and `Zen Dots`.
- Snappy, tactile motion (`cubic-bezier(0.23, 1, 0.32, 1)`) with full `prefers-reduced-motion` suppression.

## Colors
A restrained mauve-neutral monochrome foundation (OKLCH hue `322–326°`) where hue chroma enters only to signal retention state or destructive risk.

### Primary
- **Mauve Obsidian / Frost** (`--primary`: `oklch(0.212 0.019 322.12)` light / `oklch(0.922 0.005 325.62)` dark): Drives primary buttons, active nav indicators, progress fills, and the brand reticle tile.

### Neutral
- **Paper / Void Canvas** (`--background`: `oklch(1 0 0)` light / `oklch(0.145 0.008 326)` dark): Root page surface and translucent sticky header (`95%` opacity with backdrop blur).
- **Panel Surface** (`--card`, `--popover`: `oklch(1 0 0)` light / `oklch(0.212 0.019 322.12)` dark): Cards, dialogs, sheets, and floating menus.
- **Tonal Well** (`--secondary`, `--muted`, `--accent`: `oklch(0.96 0.003 325.6)` light / `oklch(0.263 0.024 320.12)` dark): Subtle hover fills, keycap backgrounds, progress tracks, and inactive surface wells.
- **Muted Ink** (`--muted-foreground`: `oklch(0.542 0.034 322.5)` light / `oklch(0.711 0.019 323.02)` dark): Secondary metadata, inactive nav items, placeholders, and table labels.
- **Hairline Border & Focus Ring** (`--border`: `oklch(0.922 0.005 325.62)` light / `oklch(1 0 0 / 10%)` dark; `--input`: `oklch(1 0 0 / 15%)` dark; `--ring`: `oklch(0.711 0.019 323.02)` light / `oklch(0.542 0.034 322.5)` dark): Defines structure, input frames, and keyboard focus outlines.

### Semantic Status
- **Safe** (`--status-success`: `oklch(0.596 0.145 163.225)` light / `oklch(0.765 0.177 163.223)` dark): Requester finished or abandoned; safe to reclaim.
- **Conflict** (`--status-warning`: `oklch(0.666 0.179 58.318)` light / `oklch(0.828 0.189 84.429)` dark): Active household or requester viewing inside the conflict window.
- **New** (`--status-info`: `oklch(0.588 0.158 241.966)` light / `oklch(0.746 0.16 232.661)` dark): Recently requested inside the grace period.
- **Ghost** (`--status-danger`: `oklch(0.586 0.222 17.585)` light / `oklch(0.712 0.194 13.428)` dark): Unplayed past the inactivity threshold with no conflict.
- **Special / Pinned** (`--status-special`: `oklch(0.558 0.252 302.321)` light / `oklch(0.74 0.19 302.321)` dark): AV1 codec badges, TV series stat card, and special-state indicators.
- **Destructive** (`--destructive`: `oklch(0.577 0.245 27.325)` light / `oklch(0.704 0.191 22.216)` dark): Purge actions, invalid states, and API error banners.

### Named Rules
**The Status-Only Chroma Rule.** Keep structural chrome strictly mauve-neutral. Reserve saturated color for retention status badges, stat card tints (`5%` resting / `10%` hover / `12%` active), and destructive warnings.
**The High-Contrast Scrollbar Rule.** Respect `prefers-contrast: more` by snapping scrollbar thumb/track to full-contrast foreground and background tokens.

## Typography
**Display / Brand Font:** `Zen Dots` (weight 400, uppercase, tight tracking `-0.025em`) — used solely for the `WatchedSeerr` wordmark in the navigation header to evoke a precision radar instrument.
**Body & UI Font:** `Fira Sans` (weights 300–700) — compact, high-legibility grotesque built for dense tables, badges, and status cards.
**Mono Font:** `Ubuntu Mono` (weights 400, 700) — for env vars, IDs, disk sizes, and technical metadata where fixed character width prevents horizontal jitter.

### Hierarchy
- **Brand Title** (`Zen Dots`, 400, `0.75rem` mobile / `0.875rem` desktop, tight tracking, uppercase): Header wordmark only.
- **Heading** (`Fira Sans`, 500, `0.875rem`, line-height `1.4`): Card titles and section headers.
- **Body / Control** (`Fira Sans`, 400–500, `0.75rem`, line-height `1.625` prose / compact in controls): Default UI copy, table rows, buttons, inputs, and default badges. Note coarse-pointer inputs automatically step up to `16px` on mobile to prevent iOS zoom.
- **Label / Sort Header** (`Fira Sans`, 600, `0.6875rem` / `--text-2xs`, uppercase, tracking `0.05em`): Column sort triggers, stat card titles, and small badges.
- **Micro** (`Fira Sans`, 500, `0.625rem` / `--text-3xs`): Compact `xs` badges and `xs` keycaps.
- **Mono** (`Ubuntu Mono`, 400–700, `0.75rem`): Technical strings, env keys, and numeric metrics paired with `tabular-nums`.

## Layout
- **Container:** Single centered column capped at `max-w-7xl`, flexing to fill viewport height (`min-h-dvh`).
- **Padding & Rhythm:** `12px` outer padding and `16px` vertical spacing on mobile; steps up to `24px` padding and `24px` spacing from `sm` (`640px`) upward.
- **Sticky Navigation Bar:** `sticky top-0 z-40` with safe-area notch clearance (`pt-safe-top` = `0.5rem + env(safe-area-inset-top)`, `pt-safe-top-sm` = `0.75rem + env(safe-area-inset-top)`). Auto-hides on downward scroll past `50px` and immediately reveals on scroll up or keyboard focus.
- **Viewport Behavior:** `viewportFit: "cover"`, `interactiveWidget: "resizes-content"`, `overscroll-behavior: none`, and `scrollbar-gutter: stable both-edges` to stop layout shift when switching between short and long lists.

## Elevation & Depth
WatchedSeerr uses a **flat, hairline-layered** depth model. There are no drop shadows on cards, buttons, badges, or inputs.

- **Base Plane:** `--background` (`canvas-light` / `canvas-dark`).
- **Recessed / Tinted Well:** `--muted` or status color at `5%` opacity (`10%` hover, `12%` active).
- **Framed Surface:** `1px` hairline border (`border-border`) or `1px` ring (`ring-1 ring-foreground/10`, tightening to `ring-foreground/20` when active).
- **Translucent Chrome:** Sticky header uses `bg-background/95` with `backdrop-blur` and a single bottom hairline border.

### Named Rules
**The Hairline Over Shadow Rule.** Separate surfaces with `1px` borders, `ring-1` outlines, and subtle tonal fills—never ambient box shadows.

## Shapes
Every interactive and container element uses **strictly sharp corners (`0px` / `rounded-none`)**.
- Although `--radius: 0.625rem` remains in `:root` from the base shadcn stylesheet, all UI primitives (`Button`, `Badge`, `Card`, `Input`, `Kbd`, `Progress`, and `Logo` outer square) explicitly override radius to `0px`.
- The lone circular forms are the radar reticle and iris paths inside the `Logo` SVG and fallback thin webkit scrollbar thumbs (`9999px`).

### Named Rules
**The Zero-Radius Console Rule.** Buttons, badges, cards, inputs, keycaps, progress tracks, and alert banners stay strictly square (`0px`).

## Components
All primitives derive from `@base-ui/react` styled with `class-variance-authority` and the `base-lyra` preset.

- **Navigation Header (`NavHeader`):** Compact sticky bar pairing the `32×32` radar `Logo` and `Zen Dots` wordmark with `Audit Queue` (`/`) and `Watch Matrix` (`/matrix`) links plus a `Toggle theme (D)` icon button. Active link displays `border-primary bg-primary/10 text-primary`; inactive uses `border-border text-muted-foreground`. Touch heights are `32px` mobile / `28px` desktop.
- **Buttons (`Button`):** Sharp, zero-radius triggers with tactile press compression (`active:scale-[0.97]`) and snappy `150ms` transitions (`cubic-bezier(0.23, 1, 0.32, 1)`). Variants: `default`, `outline`, `secondary`, `ghost`, `ghost-muted`, `destructive` (`10%` tint light / `20%` dark), `ghost-danger`, `sort` (uppercase `--text-2xs`), and `link`. Heights scale from `xs` (`28px` mobile / `24px` desktop) to `lg` (`40px` mobile / `36px` desktop).
- **Badges (`Badge`):** Square, hairline-framed status tags with optional `mono`, `uppercase`, and `truncate` props. Status variants apply a `30%` border, `10%` fill, and full-strength semantic text color. Heights: `default` (`20px`), `sm` (`18px`), `xs` (`16px`).
- **Cards (`Card`):** Flat `0px` containers with `ring-1 ring-foreground/10` and customizable `--card-spacing` (`16px` default, `12px` compact). `stat` variant pairs uppercase `--text-2xs` titles with status `tone` tints (`5%` resting, `10%` hover, `12%` active with `ring-foreground/20`).
- **Inputs (`Input`):** Square `32px` bordered fields (`border-input`) with transparent light fill / `input/30` dark fill, `surface="background"` option, and `search` / `search-kbd` horizontal padding presets. Coarse-pointer media query forces `16px` font size on touch devices.
- **Keycaps (`Kbd`):** Square muted hint chips (`20px` default, `18px` `sm`, `16px` `xs`) inverting automatically inside tooltips.
- **Progress (`Progress`):** Ultra-slim `4px` (`h-1`) flat track in `--muted` with solid `--primary` fill and `tabular-nums` value readout.
- **Logo (`Logo`):** `32×32` square `--primary` tile holding a dashed outer reticle, surveillance eye aperture, central iris, and 4 radar crosshairs in `--primary-foreground`.

## Do's and Don'ts

### Do:
- **Do** use semantic status tokens (`--status-success`, `--status-warning`, `--status-info`, `--status-danger`, `--status-special`) at `5%–12%` fills and `30%` borders for status badges and stat cards.
- **Do** keep corners strictly `0px` (`rounded-none`) across buttons, cards, badges, inputs, progress bars, and alerts.
- **Do** apply `tabular-nums` and `Ubuntu Mono` for technical IDs, disk sizes, percentages, and env variables.
- **Do** respect mobile ergonomics: `32px`+ mobile touch targets, `pt-safe-top` header clearance, and `16px` input font size under `(pointer: coarse)`.
- **Do** support both light and dark modes with `prefers-reduced-motion` and `prefers-contrast: more` media queries intact.

### Don't:
- **Don't** introduce drop shadows or soft rounded pills (`rounded-lg`, `rounded-full`) on primary UI controls or cards.
- **Don't** add decorative brand accent colors outside the mauve-neutral ramp and the 5 semantic status roles.
- **Don't** use `Zen Dots` for body copy, headings, tables, or buttons—reserve it strictly for the header brand wordmark.
- **Don't** remove keyboard focus rings (`focus-visible:ring-1 ring-ring/50` / `ring-2`) or scroll-reveal-on-focus behavior in the sticky header.
