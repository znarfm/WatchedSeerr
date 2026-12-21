export { cn } from "cn"
import type {
  AuditEpisodeItem,
  AuditMediaItem,
  UserPlaybackState,
} from "@/types"

export function formatMediaSize(bytes?: number | null): string {
  if (bytes === undefined || bytes === null || bytes <= 0) return ""
  const gb = bytes / (1024 * 1024 * 1024)
  if (gb < 1) {
    return `${(bytes / (1024 * 1024)).toFixed(0)} MB`
  }
  if (gb >= 1024) {
    return `${(gb / 1024).toFixed(2)} TB`
  }
  return `${gb.toFixed(1)} GB`
}

export const CONFLICT_STATUS_LABELS: Record<
  "safe" | "new" | "conflict" | "ghost" | "empty",
  string
> = {
  safe: "Safe to Purge",
  new: "New / Unwatched",
  conflict: "Active Conflict",
  ghost: "Ghost Request",
  empty: "Empty Series",
}

export function getStatusLabel(
  status: "safe" | "new" | "conflict" | "ghost" | "empty"
): string {
  return CONFLICT_STATUS_LABELS[status]
}
export function isDeleteDisabled(): boolean {
  const envVal =
    typeof process !== "undefined" && process?.env
      ? (process.env.DISABLE_DELETE ??
        process.env.NEXT_PUBLIC_DELETE_DISABLED ??
        process.env.DELETE_DISABLED)
      : undefined

  if (typeof envVal === "boolean") return envVal
  if (typeof envVal === "string") {
    return ["true", "1", "yes", "on"].includes(envVal.toLowerCase().trim())
  }
  return false
}

export function isEmptySeries(item: {
  mediaType?: string
  sizeBytes?: number | null
}): boolean {
  return item.mediaType === "tv" && (!item.sizeBytes || item.sizeBytes <= 0)
}

export function calculateDaysAgo(dateStr?: string): number | null {
  if (!dateStr) return null
  const date = new Date(dateStr)
  if (isNaN(date.getTime())) return null
  const diffMs = Date.now() - date.getTime()
  return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)))
}

export function buildEpisodeSubRows(
  item: AuditMediaItem,
  episodes: AuditEpisodeItem[]
): {
  subRows: AuditMediaItem[]
  seriesDaysSinceLastPlayed: number | null
  requesterLastPlayedDate?: string
  householdLastPlayedDates: Map<string, string>
} {
  let seriesMostRecentDate: string | undefined
  let seriesMostRecentMs = -Infinity
  let reqLatestDate: string | undefined = item.requesterState.lastPlayedDate
  let reqLatestMs = reqLatestDate ? Date.parse(reqLatestDate) : -Infinity
  const hhLatestDates = new Map<string, string>()
  const hhLatestMs = new Map<string, number>()

  const subRows: AuditMediaItem[] = episodes.map((ep) => {
    const sNum = String(ep.seasonNumber).padStart(2, "0")
    const eNum = String(ep.episodeNumber).padStart(2, "0")

    const epRequesterState: UserPlaybackState = {
      userId: ep.requesterState?.userId || item.requesterState.userId,
      username: ep.requesterState?.username || item.requesterState.username,
      isRequester: !!item.requester.username,
      status: ep.requesterState?.status ?? ep.status,
      progressPercent: ep.requesterState?.progressPercent ?? ep.progressPercent,
      lastPlayedDate: ep.requesterState?.lastPlayedDate ?? ep.lastPlayedDate,
      playCount:
        ep.requesterState?.playCount ?? (ep.status === "completed" ? 1 : 0),
    }

    const epHouseholdStates: UserPlaybackState[] =
      ep.householdStates && ep.householdStates.length > 0
        ? ep.householdStates
        : item.householdStates.map((h) => ({
            ...h,
            status: "unplayed",
            progressPercent: 0,
            lastPlayedDate: undefined,
            playCount: 0,
          }))

    if (epRequesterState.lastPlayedDate) {
      const ms = Date.parse(epRequesterState.lastPlayedDate)
      if (
        !reqLatestDate ||
        (!isNaN(ms) && (isNaN(reqLatestMs) || ms > reqLatestMs))
      ) {
        reqLatestDate = epRequesterState.lastPlayedDate
        reqLatestMs = ms
      }
    }

    for (const h of epHouseholdStates) {
      if (h.lastPlayedDate) {
        const curMs = hhLatestMs.get(h.userId)
        const ms = Date.parse(h.lastPlayedDate)
        if (
          curMs === undefined ||
          (!isNaN(ms) && (isNaN(curMs) || ms > curMs))
        ) {
          hhLatestDates.set(h.userId, h.lastPlayedDate)
          hhLatestMs.set(h.userId, ms)
        }
      }
    }

    let epMostRecentPlayedDate: string | undefined =
      epRequesterState.lastPlayedDate
    let epMostRecentPlayedMs = epMostRecentPlayedDate
      ? Date.parse(epMostRecentPlayedDate)
      : -Infinity
    for (const h of epHouseholdStates) {
      if (h.lastPlayedDate) {
        const ms = Date.parse(h.lastPlayedDate)
        if (
          !epMostRecentPlayedDate ||
          (!isNaN(ms) &&
            (isNaN(epMostRecentPlayedMs) || ms > epMostRecentPlayedMs))
        ) {
          epMostRecentPlayedDate = h.lastPlayedDate
          epMostRecentPlayedMs = ms
        }
      }
    }

    if (epMostRecentPlayedDate) {
      if (
        !seriesMostRecentDate ||
        (!isNaN(epMostRecentPlayedMs) &&
          (isNaN(seriesMostRecentMs) ||
            epMostRecentPlayedMs > seriesMostRecentMs))
      ) {
        seriesMostRecentDate = epMostRecentPlayedDate
        seriesMostRecentMs = epMostRecentPlayedMs
      }
    }

    const daysSinceLastPlayed = calculateDaysAgo(epMostRecentPlayedDate)

    return {
      id: ep.id,
      requestId: item.requestId,
      tmdbId: item.tmdbId,
      jellyfinItemId: ep.episodeId,
      title: `S${sNum}E${eNum}: ${ep.name}`,
      mediaType: "tv" as const,
      requestedAt: item.requestedAt,
      requester: item.requester,
      requesterState: epRequesterState,
      householdStates: epHouseholdStates,
      daysSinceLastPlayed,
      conflictStatus: epHouseholdStates.some((h) => h.status === "in_progress")
        ? "conflict"
        : ep.status === "in_progress"
          ? "conflict"
          : ep.status === "completed"
            ? "safe"
            : "ghost",
      conflictReason: `Episode status: ${ep.status}`,
      isWhitelisted: item.isWhitelisted,
      episodes: [ep],
      sizeBytes: ep.sizeBytes,
      quality: ep.quality,
      qualityFull: ep.qualityFull,
    }
  })

  const seriesDaysSinceLastPlayed =
    calculateDaysAgo(seriesMostRecentDate) ?? item.daysSinceLastPlayed

  return {
    subRows,
    seriesDaysSinceLastPlayed,
    requesterLastPlayedDate: reqLatestDate,
    householdLastPlayedDates: hhLatestDates,
  }
}

const graphemeSegmenter =
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
    : null

export function getUserInitials(name?: string | null): string {
  const trimmed = (name ?? "").trim()
  if (!trimmed) return "?"
  if (graphemeSegmenter) {
    const segments = Array.from(
      graphemeSegmenter.segment(trimmed),
      (s) => s.segment
    )
    return segments.slice(0, 2).join("").toUpperCase()
  }
  return Array.from(trimmed).slice(0, 2).join("").toUpperCase()
}

const itemCountFormatter = new Intl.NumberFormat()

export function formatItemCount(count: number): string {
  const formatted = itemCountFormatter.format(count)
  return count === 1 ? `${formatted} item` : `${formatted} items`
}

export function buildPosterProxyUrl(
  item: Pick<
    AuditMediaItem,
    | "jellyfinItemId"
    | "jellyfinImageTag"
    | "posterPath"
    | "tmdbId"
    | "mediaType"
  >,
  width?: number
): string | null {
  if (item.jellyfinItemId) {
    const widthParam = width ? `&w=${width}` : ""
    const tagParam = item.jellyfinImageTag
      ? `&tag=${encodeURIComponent(item.jellyfinImageTag)}`
      : ""
    return `/api/proxy/poster?jellyfinItemId=${item.jellyfinItemId}${widthParam}${tagParam}`
  }
  if (item.posterPath) {
    return `/api/proxy/poster?posterPath=${encodeURIComponent(item.posterPath)}`
  }
  if (item.tmdbId) {
    return `/api/proxy/poster?tmdbId=${item.tmdbId}&mediaType=${item.mediaType}`
  }
  return null
}

export function deriveRequesterOptions(items: AuditMediaItem[]): {
  uniqueRequesters: string[]
  hasUnrequested: boolean
} {
  const requesters = new Set<string>()
  let hasUnrequested = false
  for (const item of items) {
    if (item.requester?.username) {
      requesters.add(item.requester.username)
    } else {
      hasUnrequested = true
    }
  }
  return {
    uniqueRequesters: Array.from(requesters).sort((a, b) => a.localeCompare(b)),
    hasUnrequested,
  }
}
