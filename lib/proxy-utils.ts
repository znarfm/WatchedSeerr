const SAFE_JELLYFIN_ID_RE = /^[A-Za-z0-9_-]+$/
const SAFE_TMDB_POSTER_PATH_RE = /^\/?[A-Za-z0-9_-]+\.(?:jpg|jpeg|png|webp)$/i

const SAFE_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
])

export function isSafeJellyfinId(id: string): boolean {
  return SAFE_JELLYFIN_ID_RE.test(id)
}

export function isSafeTmdbPosterPath(path: string): boolean {
  return SAFE_TMDB_POSTER_PATH_RE.test(path)
}

export function isSafeImageContentType(contentType: string | null): boolean {
  if (!contentType) return false
  const mime = contentType.split(";")[0]?.trim().toLowerCase()
  return SAFE_IMAGE_MIME_TYPES.has(mime)
}

/**
 * Rejects loopback, private, link-local, and internal hostnames to prevent SSRF.
 */
export function isPrivateOrInternalHost(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, "").toLowerCase()
  if (
    host === "localhost" ||
    host === "0.0.0.0" ||
    host === "::" ||
    host === "::0" ||
    host === "::1" ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return true
  }

  // IPv6 private/link-local (fc00::/7, fe80::/10, ::ffff: mapped IPv4)
  if (host.includes(":")) {
    if (
      host.startsWith("fc") ||
      host.startsWith("fd") ||
      host.startsWith("fe8") ||
      host.startsWith("fe9") ||
      host.startsWith("fea") ||
      host.startsWith("feb") ||
      host.startsWith("::ffff:")
    ) {
      return true
    }
    return false
  }

  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host)
  if (!ipv4Match) return false

  const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])]
  if (a === 0 || a === 10 || a === 127) return true
  if (a === 169 && b === 254) return true
  if (a === 172 && b >= 16 && b <= 31) return true
  if (a === 192 && b === 168) return true
  if (a === 198 && (b === 18 || b === 19)) return true
  if (a === 100 && b >= 64 && b <= 127) return true
  return false
}

export interface ProxyImageCacheEntry {
  status: 200 | 404
  body?: ArrayBuffer
  contentType?: string
  cacheControl: string
  expiresAt: number
}

export function createProxyImageCache(options: {
  maxEntries: number
  maxBytes: number
}) {
  const { maxEntries, maxBytes } = options
  const cache = new Map<string, ProxyImageCacheEntry>()
  let totalBytes = 0

  const entryBytes = (entry: ProxyImageCacheEntry) =>
    entry.body ? entry.body.byteLength : 0

  return {
    get(key: string): ProxyImageCacheEntry | undefined {
      const entry = cache.get(key)
      if (!entry) return undefined
      if (Date.now() >= entry.expiresAt) {
        cache.delete(key)
        totalBytes -= entryBytes(entry)
        return undefined
      }
      cache.delete(key)
      cache.set(key, entry)
      return entry
    },
    set(key: string, entry: ProxyImageCacheEntry) {
      const existing = cache.get(key)
      if (existing) {
        totalBytes -= entryBytes(existing)
        cache.delete(key)
      }

      const bytes = entryBytes(entry)
      if (bytes > maxBytes) return

      while (
        cache.size >= maxEntries ||
        (totalBytes + bytes > maxBytes && cache.size > 0)
      ) {
        const oldestKey = cache.keys().next().value
        if (oldestKey === undefined) break
        const oldest = cache.get(oldestKey)
        if (oldest) totalBytes -= entryBytes(oldest)
        cache.delete(oldestKey)
      }

      cache.set(key, entry)
      totalBytes += bytes
    },
    clear() {
      cache.clear()
      totalBytes = 0
    },
  }
}
