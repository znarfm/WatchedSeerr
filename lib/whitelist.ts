import { db } from "@/db"
import { whitelist, type WhitelistItem } from "@/db/schema"
import { and, eq, or } from "drizzle-orm"

export function getWhitelistedItems(): WhitelistItem[] {
  try {
    return db.select().from(whitelist).all()
  } catch {
    return []
  }
}

export function getWhitelistedIds(): Set<string> {
  try {
    const rows = db.select({ id: whitelist.id }).from(whitelist).all()
    return new Set(rows.map((r) => r.id))
  } catch {
    return new Set()
  }
}

export function getWhitelistedMediaKeys(): Set<string> {
  try {
    const rows = db
      .select({ tmdbId: whitelist.tmdbId, mediaType: whitelist.mediaType })
      .from(whitelist)
      .all()
    return new Set(rows.map((r) => `${r.mediaType}:${r.tmdbId}`))
  } catch {
    return new Set()
  }
}

export function isItemWhitelisted(id: string): boolean {
  try {
    const row = db.select().from(whitelist).where(eq(whitelist.id, id)).get()
    return !!row
  } catch {
    return false
  }
}

export function isMediaWhitelisted(
  id: string,
  tmdbId: number,
  mediaType: "movie" | "tv"
): boolean {
  try {
    const row = db
      .select()
      .from(whitelist)
      .where(
        or(
          eq(whitelist.id, id),
          and(eq(whitelist.tmdbId, tmdbId), eq(whitelist.mediaType, mediaType))
        )
      )
      .get()
    return !!row
  } catch {
    // Fail closed on DB error before destructive mutations
    return true
  }
}

export function toggleWhitelistItem(params: {
  id: string
  tmdbId: number
  title: string
  mediaType: "movie" | "tv"
  reason?: string
}): boolean {
  const existing = db
    .select()
    .from(whitelist)
    .where(eq(whitelist.id, params.id))
    .get()

  if (existing) {
    db.delete(whitelist).where(eq(whitelist.id, params.id)).run()
    return false
  }

  db.insert(whitelist)
    .values({
      id: params.id,
      tmdbId: params.tmdbId,
      title: params.title,
      mediaType: params.mediaType,
      reason: params.reason,
      createdAt: new Date(),
    })
    .run()

  return true
}
