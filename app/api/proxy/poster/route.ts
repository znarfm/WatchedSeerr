import {
  createProxyImageCache,
  isSafeImageContentType,
  isSafeJellyfinId,
  isSafeTmdbPosterPath,
} from "@/lib/proxy-utils"

const MAX_POSTER_CACHE_BYTES = 64 * 1024 * 1024

let lastFetchRef: typeof globalThis.fetch = globalThis.fetch
const cache = createProxyImageCache({
  maxEntries: 500,
  maxBytes: MAX_POSTER_CACHE_BYTES,
})

export async function GET(request: Request) {
  const parsedUrl = new URL(request.url)
  const { searchParams } = parsedUrl
  const tmdbId = searchParams.get("tmdbId")
  const jellyfinItemId = searchParams.get("jellyfinItemId")
  const posterPath = searchParams.get("posterPath")
  const w = Math.min(800, Math.max(64, Number(searchParams.get("w")) || 240))
  const tag = searchParams.get("tag")

  if (!jellyfinItemId && !posterPath && !tmdbId) {
    return Response.json(
      {
        error:
          "Missing required parameter: jellyfinItemId, posterPath, or tmdbId",
      },
      { status: 400 }
    )
  }

  if (jellyfinItemId && !isSafeJellyfinId(jellyfinItemId)) {
    return Response.json({ error: "Invalid jellyfinItemId" }, { status: 400 })
  }

  if (posterPath && !isSafeTmdbPosterPath(posterPath)) {
    return Response.json({ error: "Invalid posterPath" }, { status: 400 })
  }

  if (globalThis.fetch !== lastFetchRef) {
    cache.clear()
    lastFetchRef = globalThis.fetch
  }

  const cacheKey = `${globalThis.fetch === lastFetchRef ? "cached" : "fresh"}:${parsedUrl.pathname}${parsedUrl.search}`
  const cached = cache.get(cacheKey)
  if (cached) {
    if (cached.status === 200 && cached.body) {
      return new Response(cached.body, {
        status: 200,
        headers: {
          "Content-Type": cached.contentType || "image/jpeg",
          "Cache-Control": cached.cacheControl,
          "X-Content-Type-Options": "nosniff",
        },
      })
    }
    if (cached.status === 404) {
      return Response.json(
        { error: "Poster not found" },
        { status: 404, headers: { "Cache-Control": "public, max-age=3600" } }
      )
    }
  }

  const cacheHeader = tag
    ? "public, max-age=31536000, immutable"
    : "public, max-age=86400, stale-while-revalidate=604800"

  // 1. Try Jellyfin if item ID is provided
  if (jellyfinItemId && process.env.JELLYFIN_URL) {
    const jfUrl = process.env.JELLYFIN_URL.replace(/\/+$/, "")
    const jfKey = process.env.JELLYFIN_API_KEY || ""
    try {
      const upstream = await fetch(
        `${jfUrl}/Items/${encodeURIComponent(jellyfinItemId)}/Images/Primary?maxWidth=${w}&quality=80${tag ? `&tag=${encodeURIComponent(tag)}` : ""}`,
        {
          headers: jfKey
            ? { Authorization: `MediaBrowser Token="${jfKey}"` }
            : {},
          next: { revalidate: 86400 },
        }
      )
      const contentType = upstream.headers.get("content-type")
      if (upstream.ok && isSafeImageContentType(contentType)) {
        const resolvedType = contentType || "image/jpeg"
        const body = await upstream.arrayBuffer()
        cache.set(cacheKey, {
          status: 200,
          body,
          contentType: resolvedType,
          cacheControl: cacheHeader,
          expiresAt: Date.now() + 24 * 60 * 60 * 1000,
        })
        return new Response(body, {
          status: 200,
          headers: {
            "Content-Type": resolvedType,
            "Cache-Control": cacheHeader,
            "X-Content-Type-Options": "nosniff",
          },
        })
      }
    } catch {
      // Fall through to TMDB CDN
    }
  }

  // 2. Fall back to TMDB CDN if posterPath is known
  const path = posterPath?.startsWith("/") ? posterPath : `/${posterPath || ""}`
  if (posterPath) {
    try {
      const upstream = await fetch(`https://image.tmdb.org/t/p/w300${path}`, {
        next: { revalidate: 86400 },
      })
      const contentType = upstream.headers.get("content-type")
      if (upstream.ok && isSafeImageContentType(contentType)) {
        const resolvedType = contentType || "image/jpeg"
        const body = await upstream.arrayBuffer()
        cache.set(cacheKey, {
          status: 200,
          body,
          contentType: resolvedType,
          cacheControl: cacheHeader,
          expiresAt: Date.now() + 24 * 60 * 60 * 1000,
        })
        return new Response(body, {
          status: 200,
          headers: {
            "Content-Type": resolvedType,
            "Cache-Control": cacheHeader,
            "X-Content-Type-Options": "nosniff",
          },
        })
      }
    } catch {
      // Return 404 below
    }
  }

  cache.set(cacheKey, {
    status: 404,
    cacheControl: "public, max-age=3600",
    expiresAt: Date.now() + 10 * 60 * 1000,
  })

  return Response.json(
    { error: "Poster not found" },
    { status: 404, headers: { "Cache-Control": "public, max-age=3600" } }
  )
}
