import {
  isPrivateOrInternalHost,
  isSafeImageContentType,
  isSafeJellyfinId,
} from "@/lib/proxy-utils"

interface CacheEntry {
  status: 200 | 404
  body?: ArrayBuffer
  contentType?: string
  cacheControl: string
  expiresAt: number
}

let lastFetchRef: typeof globalThis.fetch = globalThis.fetch
const cache = new Map<string, CacheEntry>()

function setCache(key: string, entry: CacheEntry) {
  if (cache.has(key)) {
    cache.delete(key)
  } else if (cache.size >= 500) {
    const oldestKey = cache.keys().next().value
    if (oldestKey) cache.delete(oldestKey)
  }
  cache.set(key, entry)
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const userId = searchParams.get("userId")
  const avatar = searchParams.get("avatar")
  const tag = searchParams.get("tag")

  if (!userId && !avatar) {
    return Response.json(
      { error: "Missing required parameter: userId or avatar" },
      { status: 400 }
    )
  }

  if (userId && !isSafeJellyfinId(userId)) {
    return Response.json({ error: "Invalid userId" }, { status: 400 })
  }

  if (globalThis.fetch !== lastFetchRef) {
    cache.clear()
    lastFetchRef = globalThis.fetch
  }

  const cacheKey = `${globalThis.fetch === lastFetchRef ? "cached" : "fresh"}:${request.url}`
  const cached = cache.get(cacheKey)
  if (cached) {
    if (Date.now() < cached.expiresAt) {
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
          { error: "Avatar not found" },
          { status: 404, headers: { "Cache-Control": "public, max-age=3600" } }
        )
      }
    } else {
      cache.delete(cacheKey)
    }
  }

  const cacheHeader = tag
    ? "public, max-age=31536000, immutable"
    : "public, max-age=86400"

  // 1. Jellyfin avatar proxy
  if (userId && process.env.JELLYFIN_URL) {
    const jfUrl = process.env.JELLYFIN_URL.replace(/\/+$/, "")
    const jfKey = process.env.JELLYFIN_API_KEY || ""
    try {
      const upstream = await fetch(
        `${jfUrl}/Users/${encodeURIComponent(userId)}/Images/Primary?maxWidth=96&quality=80${tag ? `&tag=${encodeURIComponent(tag)}` : ""}`,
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
        setCache(cacheKey, {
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
      // Fall through
    }
  }

  // 2. Seerr avatar proxy
  if (avatar) {
    const seerrUrl = (process.env.SEERR_URL || "").replace(/\/+$/, "")
    let seerrOrigin: string | null = null
    if (seerrUrl) {
      try {
        seerrOrigin = new URL(seerrUrl).origin
      } catch {
        seerrOrigin = null
      }
    }

    let parsedTarget: URL
    try {
      if (avatar.startsWith("http://") || avatar.startsWith("https://")) {
        parsedTarget = new URL(avatar)
      } else if (seerrUrl) {
        parsedTarget = new URL(
          avatar.startsWith("/") ? avatar : `/${avatar}`,
          seerrUrl
        )
        if (seerrOrigin && parsedTarget.origin !== seerrOrigin) {
          return Response.json(
            { error: "Invalid avatar path" },
            { status: 400 }
          )
        }
      } else {
        return Response.json(
          { error: "SEERR_URL is not configured" },
          { status: 400 }
        )
      }
    } catch {
      return Response.json({ error: "Invalid avatar URL" }, { status: 400 })
    }

    if (
      parsedTarget.protocol !== "http:" &&
      parsedTarget.protocol !== "https:"
    ) {
      return Response.json({ error: "Invalid avatar URL" }, { status: 400 })
    }

    const isSeerrOrigin =
      seerrOrigin !== null && parsedTarget.origin === seerrOrigin
    if (!isSeerrOrigin && isPrivateOrInternalHost(parsedTarget.hostname)) {
      return Response.json({ error: "Forbidden avatar URL" }, { status: 403 })
    }

    const seerrKey = process.env.SEERR_API_KEY || ""

    try {
      const upstream = await fetch(parsedTarget.toString(), {
        headers: isSeerrOrigin && seerrKey ? { "X-Api-Key": seerrKey } : {},
        redirect: "error",
        next: { revalidate: 86400 },
      })
      const contentType = upstream.headers.get("content-type")
      if (upstream.ok && isSafeImageContentType(contentType)) {
        const resolvedType = contentType || "image/jpeg"
        const body = await upstream.arrayBuffer()
        setCache(cacheKey, {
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

  setCache(cacheKey, {
    status: 404,
    cacheControl: "public, max-age=3600",
    expiresAt: Date.now() + 10 * 60 * 1000,
  })

  return Response.json(
    { error: "Avatar not found" },
    { status: 404, headers: { "Cache-Control": "public, max-age=3600" } }
  )
}
