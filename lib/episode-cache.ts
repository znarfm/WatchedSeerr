import type { AuditEpisodeItem } from "@/types"

export const EPISODE_CACHE_TTL_MS = 60_000
export const MAX_EPISODE_CACHE_SIZE = 200

export const episodeCache = new Map<
  string,
  { data: AuditEpisodeItem[]; expiresAt: number }
>()

export function clearEpisodeCache() {
  episodeCache.clear()
}
