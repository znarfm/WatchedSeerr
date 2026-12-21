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

export function getEpisodeCacheEntry(key: string) {
  const entry = episodeCache.get(key)
  if (!entry) return undefined
  if (Date.now() >= entry.expiresAt) {
    episodeCache.delete(key)
    return undefined
  }
  episodeCache.delete(key)
  episodeCache.set(key, entry)
  return entry
}

export function setEpisodeCacheEntry(
  key: string,
  data: AuditEpisodeItem[],
  ttlMs = EPISODE_CACHE_TTL_MS
) {
  if (episodeCache.has(key)) {
    episodeCache.delete(key)
  } else if (episodeCache.size >= MAX_EPISODE_CACHE_SIZE) {
    const oldestKey = episodeCache.keys().next().value
    if (oldestKey !== undefined) episodeCache.delete(oldestKey)
  }
  episodeCache.set(key, {
    data,
    expiresAt: Date.now() + ttlMs,
  })
}
