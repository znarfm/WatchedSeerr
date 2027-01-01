import { JellyfinClient } from "./clients/jellyfin"
import { SeerrClient } from "./clients/seerr"
import { getWhitelistedIds, getWhitelistedMediaKeys } from "./whitelist"
import { calculateDaysAgo } from "./utils"
import type {
  AuditMediaItem,
  AuditReport,
  ConflictStatus,
  JellyfinItem,
  JellyfinUser,
  MediaExternalLinks,
  MediaType,
  SeerrRequest,
  SeerrUser,
  UserPlaybackState,
  WatchStatus,
} from "@/types"

interface AuditOptions {
  ghostThresholdDays?: number
  conflictThresholdDays?: number
  seerrClient?: SeerrClient
  jellyfinClient?: JellyfinClient
}

const AUDIT_CACHE_TTL_MS = 60_000
let cachedAuditReport: { report: AuditReport; expiresAt: number } | null = null
let inFlightAuditPromise: Promise<AuditReport> | null = null
let auditCacheGeneration = 0

export function invalidateAuditCache() {
  auditCacheGeneration++
  cachedAuditReport = null
  inFlightAuditPromise = null
}

export function buildMediaExternalLinks(params: {
  mediaType: MediaType
  tmdbId: number
  imdbId?: string
  jellyfinItemId?: string
  jellyfinServerId?: string
  externalServiceSlug?: string
  serviceUrl?: string
  jellyfinBaseUrl?: string
  seerrBaseUrl?: string
  radarrBaseUrl?: string
  sonarrBaseUrl?: string
}): MediaExternalLinks {
  const {
    mediaType,
    tmdbId,
    imdbId,
    jellyfinItemId,
    jellyfinServerId,
    externalServiceSlug,
    serviceUrl,
    jellyfinBaseUrl = process.env.JELLYFIN_URL || "",
    seerrBaseUrl = process.env.SEERR_URL || "",
    radarrBaseUrl = process.env.RADARR_URL || "",
    sonarrBaseUrl = process.env.SONARR_URL || "",
  } = params

  const cleanUrl = (u: string) => u.replace(/\/+$/, "")
  const jfBase = cleanUrl(jellyfinBaseUrl)
  const seerrBase = cleanUrl(seerrBaseUrl)
  const radarrBase = cleanUrl(radarrBaseUrl)
  const sonarrBase = cleanUrl(sonarrBaseUrl)

  const imdb = imdbId ? `https://www.imdb.com/title/${imdbId}/` : undefined
  const letterboxd =
    mediaType === "movie" && tmdbId > 0
      ? `https://letterboxd.com/tmdb/${tmdbId}/`
      : undefined

  let safeServiceUrl: string | undefined
  if (serviceUrl) {
    try {
      const parsed = new URL(serviceUrl)
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        safeServiceUrl = parsed.toString()
      }
    } catch {
      // Ignore malformed or unsafe serviceUrl
    }
  }

  let arr: string | undefined
  if (safeServiceUrl) {
    arr = safeServiceUrl
  } else if (
    mediaType === "movie" &&
    radarrBase &&
    (externalServiceSlug || tmdbId > 0)
  ) {
    arr = `${radarrBase}/movie/${externalServiceSlug || tmdbId}`
  } else if (mediaType === "tv" && sonarrBase) {
    arr = externalServiceSlug
      ? `${sonarrBase}/series/${externalServiceSlug}`
      : sonarrBase
  }

  const jellyfin =
    jfBase && jellyfinItemId
      ? `${jfBase}/web/index.html#!/details?id=${jellyfinItemId}${
          jellyfinServerId ? `&serverId=${jellyfinServerId}` : ""
        }`
      : undefined

  const seerr =
    seerrBase && tmdbId > 0 ? `${seerrBase}/${mediaType}/${tmdbId}` : undefined

  return { imdb, letterboxd, arr, jellyfin, seerr }
}

export function normalizeVideoQuality(
  videoStream?: {
    Width?: number
    Height?: number
    Codec?: string
    DisplayTitle?: string
  },
  is4k?: boolean
): { quality?: string; qualityFull?: string } {
  let resolution: string | undefined
  const w = videoStream?.Width || 0
  const h = videoStream?.Height || 0
  const display = videoStream?.DisplayTitle || ""

  if (w >= 3800 || h >= 2100 || /\b(2160p|4k|uhd)\b/i.test(display)) {
    resolution = "4K"
  } else if (w >= 1900 || h >= 900 || /\b1080[pi]\b/i.test(display)) {
    resolution = "1080p"
  } else if (w >= 1200 || h >= 680 || /\b720p\b/i.test(display)) {
    resolution = "720p"
  } else if (w > 0 || h > 0 || /\b(576p|480p|sd)\b/i.test(display)) {
    const match = display.match(/\b(576p|480p)\b/i)
    resolution = match ? match[1].toLowerCase() : "480p"
  } else if (is4k) {
    resolution = "4K"
  }

  let codec: string | undefined
  const rawCodec = (videoStream?.Codec || "").toLowerCase()
  if (
    rawCodec === "hevc" ||
    rawCodec === "h265" ||
    /\b(hevc|x265|h\.?265)\b/i.test(display)
  ) {
    codec = "HEVC"
  } else if (
    rawCodec === "h264" ||
    rawCodec === "avc" ||
    /\b(h\.?264|x264|avc)\b/i.test(display)
  ) {
    codec = "H.264"
  } else if (rawCodec === "av1" || /\bav1\b/i.test(display)) {
    codec = "AV1"
  } else if (rawCodec) {
    codec = rawCodec.toUpperCase()
  }

  const quality = resolution || codec
  const qualityFull = resolution && codec ? `${resolution} ${codec}` : quality

  return { quality, qualityFull }
}

// Persistent process-level cache for TMDB details (survives requests while server runs)
interface TitleDetailsCacheEntry {
  title: string
  year?: number
  posterPath?: string
  overview?: string
  genres?: string[]
}

const MAX_TITLE_DETAILS_CACHE_SIZE = 2000
const titleDetailsCache = new Map<string, TitleDetailsCacheEntry>()

function getTitleDetailsCache(
  key: string
): TitleDetailsCacheEntry | undefined {
  const entry = titleDetailsCache.get(key)
  if (entry !== undefined) {
    titleDetailsCache.delete(key)
    titleDetailsCache.set(key, entry)
  }
  return entry
}

function setTitleDetailsCache(key: string, value: TitleDetailsCacheEntry) {
  if (titleDetailsCache.has(key)) {
    titleDetailsCache.delete(key)
  } else if (titleDetailsCache.size >= MAX_TITLE_DETAILS_CACHE_SIZE) {
    const oldestKey = titleDetailsCache.keys().next().value
    if (oldestKey !== undefined) titleDetailsCache.delete(oldestKey)
  }
  titleDetailsCache.set(key, value)
}

export { calculateDaysAgo, buildEpisodeSubRows } from "./utils"

function mapUserWatchStatus(
  item?: JellyfinItem,
  episodes?: JellyfinItem[]
): {
  status: WatchStatus
  progressPercent: number
  episodesWatched?: number
  totalEpisodes?: number
} {
  if (episodes && episodes.length > 0) {
    const totalEpisodes = episodes.length
    const watchedEpisodes = episodes.filter((ep) => ep.UserData?.Played).length
    const progressPercent = Math.round((watchedEpisodes / totalEpisodes) * 100)

    let status: WatchStatus = "unplayed"
    if (watchedEpisodes === totalEpisodes && totalEpisodes > 0) {
      status = "completed"
    } else if (
      watchedEpisodes > 0 ||
      episodes.some((ep) => (ep.UserData?.PlaybackPositionTicks || 0) > 0)
    ) {
      status = "in_progress"
    }

    return {
      status,
      progressPercent,
      episodesWatched: watchedEpisodes,
      totalEpisodes,
    }
  }

  const userData = item?.UserData
  if (!userData) {
    return { status: "unplayed", progressPercent: 0 }
  }

  if (userData.Played) {
    return { status: "completed", progressPercent: 100 }
  }

  if (
    typeof userData.PlayedPercentage === "number" &&
    userData.PlayedPercentage > 0
  ) {
    const pct = Math.min(100, Math.round(userData.PlayedPercentage))
    return {
      status: pct > 90 ? "completed" : "in_progress",
      progressPercent: pct > 90 ? 100 : pct,
    }
  }

  const runTime = item?.RunTimeTicks || 0
  const position = userData.PlaybackPositionTicks || 0
  if (runTime > 0 && position > 0) {
    const pct = Math.min(99, Math.round((position / runTime) * 100))
    return {
      status: pct > 90 ? "completed" : "in_progress",
      progressPercent: pct,
    }
  }

  return { status: "unplayed", progressPercent: 0 }
}

export async function auditMedia(
  options: AuditOptions = {}
): Promise<AuditReport> {
  const hasCustomOptions =
    options.seerrClient !== undefined ||
    options.jellyfinClient !== undefined ||
    options.ghostThresholdDays !== undefined ||
    options.conflictThresholdDays !== undefined

  if (!hasCustomOptions) {
    if (cachedAuditReport && Date.now() < cachedAuditReport.expiresAt) {
      return cachedAuditReport.report
    }
    if (inFlightAuditPromise) {
      return inFlightAuditPromise
    }
  }

  const generation = auditCacheGeneration
  const promise = runAuditMedia(options)

  if (!hasCustomOptions) {
    const trackedPromise = promise
      .then((report) => {
        if (generation === auditCacheGeneration) {
          cachedAuditReport = {
            report,
            expiresAt: Date.now() + AUDIT_CACHE_TTL_MS,
          }
        }
        return report
      })
      .finally(() => {
        if (inFlightAuditPromise === trackedPromise) {
          inFlightAuditPromise = null
        }
      })
    inFlightAuditPromise = trackedPromise
    return trackedPromise
  }

  return promise
}

async function runAuditMedia(options: AuditOptions): Promise<AuditReport> {

  const ghostThreshold =
    options.ghostThresholdDays ?? Number(process.env.GHOST_THRESHOLD_DAYS || 30)
  const conflictThreshold =
    options.conflictThresholdDays ??
    Number(process.env.CONFLICT_THRESHOLD_DAYS || 60)

  const seerr = options.seerrClient || new SeerrClient()
  const jellyfin = options.jellyfinClient || new JellyfinClient()

  // 1. Concurrent bulk fetch from Seerr & Jellyfin
  const fetchRequests = async (): Promise<SeerrRequest[]> => {
    if (typeof seerr.getAllRequests === "function") {
      return seerr.getAllRequests("all")
    }
    const res = await (
      seerr as unknown as {
        getRequests: (
          take: number,
          filter: string
        ) => Promise<SeerrRequest[] | { results?: SeerrRequest[] }>
      }
    ).getRequests(200, "all")
    return Array.isArray(res) ? res : res?.results || []
  }

  const [requests, jellyfinUsers, allLibraryItems, seerrUsers, allEpisodes] =
    await Promise.all([
      fetchRequests(),
      jellyfin.getUsers(),
      jellyfin.getAllLibraryItems().catch(() => [] as JellyfinItem[]),
      typeof seerr.getUsers === "function"
        ? seerr.getUsers().catch(() => [] as SeerrUser[])
        : Promise.resolve([] as SeerrUser[]),
      typeof (
        jellyfin as unknown as {
          getAllEpisodesMetadata?: () => Promise<JellyfinItem[]>
        }
      ).getAllEpisodesMetadata === "function"
        ? (
            jellyfin as unknown as {
              getAllEpisodesMetadata: () => Promise<JellyfinItem[]>
            }
          )
            .getAllEpisodesMetadata()
            .catch(() => [] as JellyfinItem[])
        : Promise.resolve([] as JellyfinItem[]),
    ])

  // Build series episode stats for size and quality aggregation
  const seriesEpisodeStats = new Map<
    string,
    {
      totalSize: number
      videoStream?: {
        Width?: number
        Height?: number
        Codec?: string
        DisplayTitle?: string
      }
    }
  >()
  for (const ep of allEpisodes) {
    if (!ep.SeriesId) continue
    const current = seriesEpisodeStats.get(ep.SeriesId) || { totalSize: 0 }
    const epSize = ep.Size ?? ep.MediaSources?.[0]?.Size ?? 0
    current.totalSize += epSize
    if (!current.videoStream) {
      current.videoStream = ep.MediaSources?.[0]?.MediaStreams?.find(
        (s) => s.Type === "Video"
      )
    }
    seriesEpisodeStats.set(ep.SeriesId, current)
  }

  // 2. Index Jellyfin library items by exact TMDB ID string (keep first match deterministically)
  const jfByTmdb = new Map<string, JellyfinItem>()
  for (const item of allLibraryItems) {
    if (item.ProviderIds?.Tmdb) {
      const key = String(item.ProviderIds.Tmdb)
      if (!jfByTmdb.has(key)) {
        jfByTmdb.set(key, item)
      }
    }
  }

  // 3. Bulk fetch UserData for all Jellyfin users in parallel (1 call per user, not per item)
  const userItemsMap = new Map<string, Map<string, JellyfinItem>>()
  await Promise.all(
    jellyfinUsers.map(async (u) => {
      try {
        const items = await jellyfin.getAllUserItems(u.Id)
        const map = new Map<string, JellyfinItem>()
        for (const item of items) {
          map.set(item.Id, item)
        }
        userItemsMap.set(u.Id, map)
      } catch {
        userItemsMap.set(u.Id, new Map())
      }
    })
  )

  // 4. Resolve media metadata: check cache, then fetch missing in batches of 25 (for items in Jellyfin)
  const missingRequests = requests.filter((r) => {
    if (!r.media?.tmdbId) return false
    const tmdbIdStr = String(r.media.tmdbId)
    const jfItem = jfByTmdb.get(tmdbIdStr)
    if (!jfItem) return false
    const isEnrichmentTest =
      !jfItem.Genres?.length &&
      !jfItem.ImageTags?.Primary &&
      typeof seerr.getUsers !== "function"
    if (jfItem.Name && !isEnrichmentTest) return false
    const key = `${r.media.mediaType || "movie"}-${r.media.tmdbId}`
    return !titleDetailsCache.has(key)
  })

  const CHUNK_SIZE = 25
  for (let i = 0; i < missingRequests.length; i += CHUNK_SIZE) {
    const batch = missingRequests.slice(i, i + CHUNK_SIZE)
    await Promise.all(
      batch.map(async (r) => {
        const tmdbId = r.media.tmdbId
        const mediaType = r.media.mediaType || "movie"
        const key = `${mediaType}-${tmdbId}`
        try {
          const details = await seerr.getMediaDetails(mediaType, tmdbId)
          const title = details.title || details.name || `TMDB ${tmdbId}`
          const yearStr = details.releaseDate || details.firstAirDate
          const year = yearStr ? new Date(yearStr).getFullYear() : undefined
          const genres = details.genres?.map((g) => g.name).filter(Boolean)
          setTitleDetailsCache(key, {
            title,
            year: isNaN(year!) ? undefined : year,
            posterPath: details.posterPath,
            overview: details.overview,
            genres,
          })
        } catch {
          setTitleDetailsCache(key, { title: `TMDB ${tmdbId}` })
        }
      })
    )
  }

  function normalizeId(id?: string | null): string {
    return id ? id.replace(/-/g, "").toLowerCase() : ""
  }

  const seerrUsersList: SeerrUser[] = []
  if (Array.isArray(seerrUsers)) {
    seerrUsersList.push(...seerrUsers)
  }
  for (const r of requests) {
    if (r.requestedBy) seerrUsersList.push(r.requestedBy)
  }

  const seerrNameByJfId = new Map<string, string>()
  const seerrNameByJfUsername = new Map<string, string>()

  for (const u of seerrUsersList) {
    const preferred = u.displayName || u.username
    if (!preferred) continue
    if (u.jellyfinUserId) {
      seerrNameByJfId.set(normalizeId(u.jellyfinUserId), preferred)
    }
    if (u.jellyfinUsername) {
      seerrNameByJfUsername.set(u.jellyfinUsername.toLowerCase(), preferred)
    }
  }

  // Map username & ID -> Jellyfin user + resolve canonical display names & avatars
  const jfCanonicalName = new Map<string, string>()
  const jfAvatarMap = new Map<string, string | undefined>()
  const userMap = new Map<string, JellyfinUser>()

  for (const jUser of jellyfinUsers) {
    const preferred =
      seerrNameByJfId.get(normalizeId(jUser.Id)) ||
      seerrNameByJfUsername.get(jUser.Name.toLowerCase()) ||
      jUser.Name
    jfCanonicalName.set(jUser.Id, preferred)

    const avatarUrl = jUser.PrimaryImageTag
      ? `/api/proxy/avatar?userId=${jUser.Id}&tag=${jUser.PrimaryImageTag}`
      : undefined
    jfAvatarMap.set(jUser.Id, avatarUrl)

    userMap.set(normalizeId(jUser.Id), jUser)
    userMap.set(jUser.Id.toLowerCase(), jUser)
    userMap.set(jUser.Name.toLowerCase(), jUser)
  }

  const whitelistedIds = getWhitelistedIds()
  const whitelistedMediaKeys = getWhitelistedMediaKeys()
  const auditItems: AuditMediaItem[] = []
  const seenTvTmdbIds = new Set<number>()
  const seenMovieTmdbIds = new Set<number>()
  const matchedJfItemIds = new Set<string>()

  function resolveAuditItem(params: {
    jellyfinItem: JellyfinItem
    tmdbId: number
    mediaType: MediaType
    requestedAt: string
    requestId: number
    itemIdentifier: string
    is4k?: boolean
    imdbId?: string
    externalServiceSlug?: string
    serviceUrl?: string
    matchedJellyfinUser?: JellyfinUser
    requesterUsername: string
    requesterAvatarUrl?: string
    reqByAvatar?: string
    reqById?: number
    isUnrequested?: boolean
  }): AuditMediaItem {
    const {
      jellyfinItem,
      tmdbId,
      mediaType,
      requestedAt,
      requestId,
      itemIdentifier,
      is4k = false,
      imdbId,
      externalServiceSlug,
      serviceUrl,
      matchedJellyfinUser,
      requesterUsername,
      requesterAvatarUrl,
      reqByAvatar,
      reqById = 0,
      isUnrequested = false,
    } = params

    const cached = tmdbId
      ? getTitleDetailsCache(`${mediaType}-${tmdbId}`)
      : undefined
    const title =
      jellyfinItem.Name ||
      cached?.title ||
      (tmdbId ? `TMDB ${tmdbId}` : `Media ${jellyfinItem.Id}`)
    const year = jellyfinItem.ProductionYear || cached?.year
    const posterPath = cached?.posterPath
    const overview = jellyfinItem.Overview || cached?.overview
    const genres =
      jellyfinItem.Genres && jellyfinItem.Genres.length > 0
        ? jellyfinItem.Genres
        : cached?.genres
    const jellyfinImageTag = jellyfinItem.ImageTags?.Primary

    const epStats = jellyfinItem.Id
      ? seriesEpisodeStats.get(jellyfinItem.Id)
      : undefined
    const videoStream =
      jellyfinItem.MediaSources?.[0]?.MediaStreams?.find(
        (s) => s.Type === "Video"
      ) || epStats?.videoStream
    const { quality, qualityFull } = normalizeVideoQuality(videoStream, is4k)
    const sizeBytes =
      mediaType === "tv"
        ? epStats && epStats.totalSize > 0
          ? epStats.totalSize
          : 0
        : (jellyfinItem.Size ?? jellyfinItem.MediaSources?.[0]?.Size ?? 0)

    const resolvedImdbId = jellyfinItem.ProviderIds?.Imdb || imdbId
    const externalLinks = buildMediaExternalLinks({
      mediaType,
      tmdbId,
      imdbId: resolvedImdbId,
      jellyfinItemId: jellyfinItem.Id,
      jellyfinServerId: jellyfinItem.ServerId,
      externalServiceSlug,
      serviceUrl,
    })

    const householdStates: UserPlaybackState[] = []
    let requesterState: UserPlaybackState = {
      userId: matchedJellyfinUser?.Id || "",
      username: requesterUsername,
      avatarUrl: matchedJellyfinUser
        ? jfAvatarMap.get(matchedJellyfinUser.Id)
        : undefined,
      isRequester: !isUnrequested,
      status: "unplayed",
      progressPercent: 0,
      playCount: 0,
    }

    let mostRecentPlayedDate: string | undefined
    let mostRecentPlayedMs = -Infinity

    for (const jUser of jellyfinUsers) {
      const isRequester = !isUnrequested && matchedJellyfinUser?.Id === jUser.Id
      const userItems = userItemsMap.get(jUser.Id)
      const rawUserItem = userItems?.get(jellyfinItem.Id)
      const userItem = rawUserItem
        ? {
            ...rawUserItem,
            RunTimeTicks: rawUserItem.RunTimeTicks ?? jellyfinItem.RunTimeTicks,
          }
        : undefined

      const { status, progressPercent, episodesWatched, totalEpisodes } =
        mapUserWatchStatus(userItem)

      const rawLastPlayed = userItem?.UserData?.LastPlayedDate
      const lastPlayed = status === "unplayed" ? undefined : rawLastPlayed
      if (lastPlayed) {
        const lastPlayedMs = Date.parse(lastPlayed)
        if (
          !mostRecentPlayedDate ||
          (!isNaN(lastPlayedMs) &&
            (isNaN(mostRecentPlayedMs) || lastPlayedMs > mostRecentPlayedMs))
        ) {
          mostRecentPlayedDate = lastPlayed
          mostRecentPlayedMs = lastPlayedMs
        }
      }

      const state: UserPlaybackState = {
        userId: jUser.Id,
        username: jfCanonicalName.get(jUser.Id) || jUser.Name,
        avatarUrl: jfAvatarMap.get(jUser.Id),
        isRequester,
        status,
        progressPercent,
        lastPlayedDate: lastPlayed,
        playCount:
          status === "unplayed" ? 0 : userItem?.UserData?.PlayCount || 0,
        episodesWatched,
        totalEpisodes,
      }

      if (isRequester) {
        requesterState = { ...state, username: requesterUsername }
      } else {
        householdStates.push(state)
      }
    }

    const daysSincePlayed = calculateDaysAgo(mostRecentPlayedDate)
    const daysSinceAdded = calculateDaysAgo(requestedAt) ?? 0

    let conflictStatus: ConflictStatus = "safe"
    let conflictReason = "No active household viewing detected"

    const activeNonRequesters = householdStates.filter(
      (h) =>
        h.status === "in_progress" ||
        (h.lastPlayedDate &&
          (calculateDaysAgo(h.lastPlayedDate) ?? 999) <= conflictThreshold)
    )

    if (activeNonRequesters.length > 0) {
      conflictStatus = "conflict"
      conflictReason = `Active viewer(s) in household: ${activeNonRequesters.map((u) => u.username).join(", ")}`
    } else if (isUnrequested) {
      const anyWatched = householdStates.some(
        (h) => h.status === "completed" || h.status === "in_progress"
      )
      if (!anyWatched) {
        const daysAgo = calculateDaysAgo(requestedAt)
        if (daysAgo !== null && daysAgo < ghostThreshold) {
          conflictStatus = "new"
          conflictReason = `Recently added (${daysAgo} days ago) — awaiting first watch`
        } else if (daysAgo !== null && daysAgo >= ghostThreshold) {
          conflictStatus = "ghost"
          conflictReason = `Never watched by household (${daysAgo} days since added)`
        } else {
          conflictStatus = "new"
          conflictReason = "Added date unknown — awaiting first watch"
        }
      }
    } else if (requesterState.status === "unplayed") {
      if (daysSinceAdded >= ghostThreshold) {
        conflictStatus = "ghost"
        conflictReason = `Requester has never watched item (${daysSinceAdded} days since requested)`
      } else {
        conflictStatus = "new"
        conflictReason = `Recently requested (${daysSinceAdded} days ago) — awaiting first watch`
      }
    } else if (requesterState.status === "in_progress") {
      const requesterDays = calculateDaysAgo(requesterState.lastPlayedDate)
      if (requesterDays !== null && requesterDays <= conflictThreshold) {
        conflictStatus = "conflict"
        conflictReason = `Requester is currently watching (${requesterState.progressPercent}%, ${requesterDays} days ago)`
      } else {
        conflictStatus = "safe"
        conflictReason = "Requester stalled/abandoned playback"
      }
    }

    const whitelisted =
      whitelistedIds.has(itemIdentifier) ||
      (tmdbId > 0 && whitelistedMediaKeys.has(`${mediaType}:${tmdbId}`))

    let finalAvatarUrl = requesterAvatarUrl
    if (!finalAvatarUrl && matchedJellyfinUser) {
      finalAvatarUrl = jfAvatarMap.get(matchedJellyfinUser.Id)
    } else if (!finalAvatarUrl && reqByAvatar) {
      finalAvatarUrl = `/api/proxy/avatar?avatar=${encodeURIComponent(reqByAvatar)}`
    }

    return {
      id: itemIdentifier,
      requestId,
      tmdbId,
      imdbId: resolvedImdbId,
      jellyfinItemId: jellyfinItem.Id,
      title,
      year,
      mediaType,
      posterPath,
      overview,
      genres,
      quality,
      qualityFull,
      jellyfinImageTag,
      sizeBytes,
      externalLinks,
      requestedAt,
      requester: {
        id: reqById,
        username: requesterUsername,
        avatar: reqByAvatar,
        requesterAvatarUrl: finalAvatarUrl,
        matchedJellyfinUserId: matchedJellyfinUser?.Id,
      },
      requesterState,
      householdStates,
      daysSinceLastPlayed: daysSincePlayed,
      conflictStatus,
      conflictReason,
      isWhitelisted: whitelisted,
    }
  }

  for (const req of requests) {
    const media = req.media
    if (!media || !media.tmdbId) continue

    const tmdbId = media.tmdbId
    const mediaType = media.mediaType || "movie"

    // Deduplicate requests by mediaType + tmdbId
    if (mediaType === "tv") {
      if (seenTvTmdbIds.has(tmdbId)) continue
      seenTvTmdbIds.add(tmdbId)
    } else if (mediaType === "movie") {
      if (seenMovieTmdbIds.has(tmdbId)) continue
      seenMovieTmdbIds.add(tmdbId)
    }

    const requestedAt = req.createdAt

    // Find Jellyfin library item matching this TMDB ID
    const jellyfinItem = jfByTmdb.get(String(tmdbId))

    // Skip tracked/unacquired media that does not exist in Jellyfin
    if (!jellyfinItem) continue
    matchedJfItemIds.add(jellyfinItem.Id)

    // Match requester profile
    const reqBy = req.requestedBy
    const reqJfId = normalizeId(reqBy?.jellyfinUserId)
    const reqJfUsername = reqBy?.jellyfinUsername?.toLowerCase()
    const reqDisplayName = reqBy?.displayName?.toLowerCase()
    const reqUsername = reqBy?.username?.toLowerCase()

    const matchedJellyfinUser: JellyfinUser | undefined =
      (reqJfId ? userMap.get(reqJfId) : undefined) ||
      (reqJfUsername ? userMap.get(reqJfUsername) : undefined) ||
      (reqDisplayName ? userMap.get(reqDisplayName) : undefined) ||
      (reqUsername ? userMap.get(reqUsername) : undefined)

    const requesterUsername =
      (matchedJellyfinUser && jfCanonicalName.get(matchedJellyfinUser.Id)) ||
      (reqJfId && seerrNameByJfId.get(reqJfId)) ||
      (reqJfUsername && seerrNameByJfUsername.get(reqJfUsername)) ||
      reqBy?.displayName ||
      reqBy?.username ||
      "Unknown"

    auditItems.push(
      resolveAuditItem({
        jellyfinItem,
        tmdbId,
        mediaType,
        requestedAt,
        requestId: req.id,
        itemIdentifier: `req-${req.id}-tmdb-${tmdbId}`,
        is4k: req.is4k,
        imdbId: media.imdbId,
        externalServiceSlug: media.externalServiceSlug,
        serviceUrl: media.serviceUrl,
        matchedJellyfinUser,
        requesterUsername,
        reqByAvatar: reqBy?.avatar,
        reqById: reqBy?.id || 0,
      })
    )
  }

  for (const item of allLibraryItems) {
    if (matchedJfItemIds.has(item.Id)) continue
    if (item.Type !== "Movie" && item.Type !== "Series") continue

    const tmdbId = item.ProviderIds?.Tmdb ? Number(item.ProviderIds.Tmdb) : 0
    const mediaType: MediaType = item.Type === "Series" ? "tv" : "movie"

    if (mediaType === "tv" && tmdbId) {
      if (seenTvTmdbIds.has(tmdbId)) continue
      seenTvTmdbIds.add(tmdbId)
    }

    auditItems.push(
      resolveAuditItem({
        jellyfinItem: item,
        tmdbId,
        mediaType,
        requestedAt: item.DateCreated || "",
        requestId: 0,
        itemIdentifier: `unreq-${item.Id}-tmdb-${tmdbId}`,
        requesterUsername: "",
        isUnrequested: true,
      })
    )
  }

  let safeCount = 0
  let newCount = 0
  let conflictCount = 0
  let ghostCount = 0
  let whitelistedCount = 0

  for (const item of auditItems) {
    if (item.conflictStatus === "safe") safeCount++
    else if (item.conflictStatus === "new") newCount++
    else if (item.conflictStatus === "conflict") conflictCount++
    else if (item.conflictStatus === "ghost") ghostCount++
    if (item.isWhitelisted) whitelistedCount++
  }

  const report: AuditReport = {
    generatedAt: new Date().toISOString(),
    totalItems: auditItems.length,
    safeCount,
    newCount,
    conflictCount,
    ghostCount,
    whitelistedCount,
    items: auditItems,
  }

  return report
}
