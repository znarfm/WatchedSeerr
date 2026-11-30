import { describe, it, beforeEach, afterEach } from "node:test"
import assert from "node:assert/strict"
import { GET as getAvatar } from "../app/api/proxy/avatar/route"
import { GET as getPoster } from "../app/api/proxy/poster/route"
import { POST as postCron } from "../app/api/cron/route"
import {
  deleteMediaAction,
  getSeriesEpisodesAction,
  toggleWhitelistAction,
} from "../lib/actions"
import { clearEpisodeCache } from "../lib/episode-cache"
import { JellyfinClient } from "../lib/clients/jellyfin"
import { SonarrClient } from "../lib/clients/sonarr"
import { buildMediaExternalLinks } from "../lib/audit"
import { isItemWhitelisted } from "../lib/whitelist"

describe("Security Regression Tests", () => {
  const originalFetch = globalThis.fetch
  const originalEnv = { ...process.env }

  beforeEach(() => {
    clearEpisodeCache()
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
    process.env = { ...originalEnv }
  })

  it("avatar proxy blocks SSRF to private hosts and never leaks SEERR_API_KEY to external origins", async () => {
    process.env.SEERR_URL = "http://seerr.internal:5055"
    process.env.SEERR_API_KEY = "secret-seerr-key"

    let capturedHeaders: Record<string, string> = {}
    let fetchCalled = false
    globalThis.fetch = (async (
      _url: string | URL | Request,
      init?: RequestInit
    ) => {
      fetchCalled = true
      capturedHeaders = (init?.headers as Record<string, string>) || {}
      return new Response(new Uint8Array([1, 2]), {
        status: 200,
        headers: { "Content-Type": "image/png" },
      })
    }) as typeof globalThis.fetch

    // 1. Metadata/loopback IP must be rejected with 403 without fetching
    const ssrfRes = await getAvatar(
      new Request(
        "http://localhost/api/proxy/avatar?avatar=" +
          encodeURIComponent("http://169.254.169.254/latest/meta-data/")
      )
    )
    assert.equal(ssrfRes.status, 403)
    assert.equal(fetchCalled, false)

    // 2. External public HTTPS origin must NOT receive X-Api-Key
    const extRes = await getAvatar(
      new Request(
        "http://localhost/api/proxy/avatar?avatar=" +
          encodeURIComponent("https://avatars.example.com/u.png")
      )
    )
    assert.equal(extRes.status, 200)
    assert.equal(extRes.headers.get("X-Content-Type-Options"), "nosniff")
    assert.equal(capturedHeaders["X-Api-Key"], undefined)
  })

  it("avatar and poster proxies reject path traversal IDs and non-image Content-Types", async () => {
    process.env.JELLYFIN_URL = "http://jellyfin.internal:8096"
    process.env.JELLYFIN_API_KEY = "secret-jf-key"

    const badAvatar = await getAvatar(
      new Request(
        "http://localhost/api/proxy/avatar?userId=" +
          encodeURIComponent("../Users?x=")
      )
    )
    assert.equal(badAvatar.status, 400)

    const badPoster = await getPoster(
      new Request(
        "http://localhost/api/proxy/poster?jellyfinItemId=" +
          encodeURIComponent("../System/Info?")
      )
    )
    assert.equal(badPoster.status, 400)

    const badPosterPath = await getPoster(
      new Request(
        "http://localhost/api/proxy/poster?posterPath=" +
          encodeURIComponent("/../../secret")
      )
    )
    assert.equal(badPosterPath.status, 400)

    // Non-image upstream content-type (e.g. text/html or image/svg+xml) must not be reflected
    globalThis.fetch = (async () =>
      new Response("<svg onload=alert(1)>", {
        status: 200,
        headers: { "Content-Type": "image/svg+xml" },
      })) as unknown as typeof globalThis.fetch

    const svgRes = await getPoster(
      new Request("http://localhost/api/proxy/poster?jellyfinItemId=abc123")
    )
    assert.equal(svgRes.status, 404)
  })

  it("POST /api/cron fails closed when CRON_SECRET is unset or empty", async () => {
    delete process.env.CRON_SECRET
    const resUnset = await postCron(
      new Request("http://localhost/api/cron", { method: "POST" })
    )
    assert.equal(resUnset.status, 500)

    process.env.CRON_SECRET = "   "
    const resEmpty = await postCron(
      new Request("http://localhost/api/cron", { method: "POST" })
    )
    assert.equal(resEmpty.status, 500)

    process.env.CRON_SECRET = "top-secret"
    const resBadAuth = await postCron(
      new Request("http://localhost/api/cron", {
        method: "POST",
        headers: { Authorization: "Bearer wrong" },
      })
    )
    assert.equal(resBadAuth.status, 401)
  })

  it("JellyfinClient.getEpisodes encodes seriesId/userId and rejects traversal in getSeriesEpisodesAction", async () => {
    const badRes = await getSeriesEpisodesAction({
      jellyfinItemId: "../Users",
      seriesTmdbId: 100,
      userId: "u1&SortBy=Random",
    })
    assert.equal(badRes.success, false)

    let requestedUrl = ""
    globalThis.fetch = (async (url: string | URL | Request) => {
      requestedUrl = url.toString()
      return new Response(JSON.stringify({ Items: [] }), { status: 200 })
    }) as typeof globalThis.fetch

    const jf = new JellyfinClient("http://jellyfin.internal:8096", "jf-key")
    await jf.getEpisodes("a/b", "u&1")
    assert.ok(requestedUrl.includes("/Shows/a%2Fb/Episodes?"))
    assert.ok(requestedUrl.includes("userId=u%261"))
  })

  it("deleteMediaAction blocks whitelisted media and cross-series episodeFileId deletions", async () => {
    delete process.env.DISABLE_DELETE
    delete process.env.NEXT_PUBLIC_DELETE_DISABLED
    delete process.env.DELETE_DISABLED
    process.env.RADARR_URL = "http://radarr.internal:7878"
    process.env.RADARR_API_KEY = "radarr-key"
    process.env.SONARR_URL = "http://sonarr.internal:8989"
    process.env.SONARR_API_KEY = "sonarr-key"

    const wlId = "sec-test-wl-movie-9991"
    if (!isItemWhitelisted(wlId)) {
      await toggleWhitelistAction({
        id: wlId,
        tmdbId: 9991,
        title: "Protected Movie",
        mediaType: "movie",
      })
    }

    try {
      const delWhitelisted = await deleteMediaAction({
        id: wlId,
        tmdbId: 9991,
        mediaType: "movie",
        target: "all",
        removeFromLibrary: true,
      })
      assert.equal(delWhitelisted.success, false)
      assert.match(String(delWhitelisted.error), /whitelisted/i)
    } finally {
      if (isItemWhitelisted(wlId)) {
        await toggleWhitelistAction({
          id: wlId,
          tmdbId: 9991,
          title: "Protected Movie",
          mediaType: "movie",
        })
      }
    }

    let deleteCalled = false
    globalThis.fetch = (async (
      url: string | URL | Request,
      init?: RequestInit
    ) => {
      const u = url.toString()
      if (init?.method === "DELETE") {
        deleteCalled = true
      }
      if (u.endsWith("/api/v3/series")) {
        return new Response(
          JSON.stringify([
            { id: 10, title: "Series A", tmdbId: 2001, monitored: true },
          ]),
          { status: 200 }
        )
      }
      if (u.includes("/api/v3/episodefile?seriesId=10")) {
        return new Response(
          JSON.stringify([
            {
              id: 101,
              seriesId: 10,
              seasonNumber: 1,
              relativePath: "S01E01.mkv",
              path: "/tv/S01E01.mkv",
              size: 100,
              dateAdded: "",
            },
          ]),
          { status: 200 }
        )
      }
      return new Response("{}", { status: 200 })
    }) as typeof globalThis.fetch

    const crossSeriesRes = await deleteMediaAction({
      id: "sec-test-tv-2001",
      tmdbId: 2001,
      mediaType: "tv",
      target: "single_episode",
      episodeFileId: 9999,
    })
    assert.equal(crossSeriesRes.success, false)
    assert.equal(deleteCalled, false)
  })

  it("getSeriesEpisodesAction isolates episodeCache by seriesTmdbId/user metadata, maps Sonarr episodes accurately, and bounds householdUsers", async () => {
    process.env.JELLYFIN_URL = "http://jellyfin.internal:8096"
    process.env.JELLYFIN_API_KEY = "jf-key"
    process.env.SONARR_URL = "http://sonarr.internal:8989"
    process.env.SONARR_API_KEY = "sonarr-key"

    // 1. >20 householdUsers rejected
    const tooManyUsers = Array.from({ length: 21 }, (_, i) => ({
      userId: `u-${i}`,
      username: `User ${i}`,
    }))
    const fanoutRes = await getSeriesEpisodesAction({
      jellyfinItemId: "series-1",
      seriesTmdbId: 1399,
      userId: "u-req",
      householdUsers: tooManyUsers,
    })
    assert.equal(fanoutRes.success, false)

    // 2. Cache key includes seriesTmdbId + requesterUsername, and Sonarr episode mapping uses /api/v3/episode
    globalThis.fetch = (async (url: string | URL | Request) => {
      const u = url.toString()
      if (u.includes("/Shows/series-1/Episodes")) {
        return new Response(
          JSON.stringify({
            Items: [
              {
                Id: "ep-1",
                Name: "Pilot",
                ParentIndexNumber: 1,
                IndexNumber: 1,
              },
              {
                Id: "ep-5",
                Name: "Model E1",
                ParentIndexNumber: 1,
                IndexNumber: 5,
              },
            ],
          }),
          { status: 200 }
        )
      }
      if (u.endsWith("/api/v3/series")) {
        return new Response(
          JSON.stringify([
            { id: 10, title: "Show A", tmdbId: 1399, monitored: true },
            { id: 99, title: "Wrong Show", tmdbId: 999999, monitored: true },
          ]),
          { status: 200 }
        )
      }
      if (u.includes("/api/v3/episodefile?seriesId=99")) {
        return new Response(
          JSON.stringify([
            {
              id: 99901,
              seriesId: 99,
              seasonNumber: 1,
              relativePath: "S01E01.mkv",
              path: "/tv/S01E01.mkv",
              size: 1,
              dateAdded: "",
            },
          ]),
          { status: 200 }
        )
      }
      if (u.includes("/api/v3/episode?seriesId=99")) {
        return new Response(
          JSON.stringify([
            {
              id: 1,
              seriesId: 99,
              episodeFileId: 99901,
              seasonNumber: 1,
              episodeNumber: 1,
            },
          ]),
          { status: 200 }
        )
      }
      if (u.includes("/api/v3/episodefile?seriesId=10")) {
        return new Response(
          JSON.stringify([
            {
              id: 105,
              seriesId: 10,
              seasonNumber: 1,
              relativePath: "Season 01/Show - S01E05 - Model E1.mkv",
              path: "",
              size: 1,
              dateAdded: "",
            },
            {
              id: 101,
              seriesId: 10,
              seasonNumber: 1,
              relativePath: "Season 01/Show - S01E01 - Pilot.mkv",
              path: "",
              size: 1,
              dateAdded: "",
            },
          ]),
          { status: 200 }
        )
      }
      if (u.includes("/api/v3/episode?seriesId=10")) {
        return new Response(
          JSON.stringify([
            {
              id: 11,
              seriesId: 10,
              episodeFileId: 101,
              seasonNumber: 1,
              episodeNumber: 1,
            },
            {
              id: 15,
              seriesId: 10,
              episodeFileId: 105,
              seasonNumber: 1,
              episodeNumber: 5,
            },
          ]),
          { status: 200 }
        )
      }
      return new Response("{}", { status: 200 })
    }) as typeof globalThis.fetch

    await new SonarrClient().getAllSeries(true)

    await getSeriesEpisodesAction({
      jellyfinItemId: "series-1",
      seriesTmdbId: 999999,
      userId: "user-1",
      requesterUsername: "spoofed",
    })

    const realRes = await getSeriesEpisodesAction({
      jellyfinItemId: "series-1",
      seriesTmdbId: 1399,
      userId: "user-1",
      requesterUsername: "alice",
    })
    assert.equal(realRes.success, true)
    assert.equal(realRes.episodes[0]?.requesterState?.username, "alice")
    assert.equal(realRes.episodes[0]?.sonarrEpisodeFileId, 101)
    assert.equal(realRes.episodes[1]?.sonarrEpisodeFileId, 105)
  })

  it("buildMediaExternalLinks rejects non-HTTP(S) serviceUrl schemes", () => {
    const dataLink = buildMediaExternalLinks({
      mediaType: "movie",
      tmdbId: 123,
      serviceUrl: "data:text/html,<script>alert(1)</script>",
      radarrBaseUrl: "http://radarr.internal:7878",
    })
    assert.equal(dataLink.arr, "http://radarr.internal:7878/movie/123")

    const customLink = buildMediaExternalLinks({
      mediaType: "movie",
      tmdbId: 123,
      serviceUrl: "custom://handler/payload",
    })
    assert.equal(customLink.arr, undefined)
  })
})
