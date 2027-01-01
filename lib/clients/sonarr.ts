export interface SonarrSeries {
  id: number
  title: string
  tmdbId?: number
  tvdbId?: number
  monitored: boolean
  path?: string
  statistics?: {
    sizeOnDisk: number
    episodeFileCount: number
    episodeCount: number
  }
}

export interface SonarrEpisodeFile {
  id: number
  seriesId: number
  seasonNumber: number
  relativePath: string
  path: string
  size: number
  dateAdded: string
}

export interface SonarrEpisode {
  id: number
  seriesId: number
  episodeFileId: number
  seasonNumber: number
  episodeNumber: number
}

export class SonarrClient {
  private baseUrl: string
  private apiKey: string
  private static seriesCache = new Map<
    string,
    { data: SonarrSeries[]; expiresAt: number }
  >()

  constructor(
    baseUrl = process.env.SONARR_URL || "",
    apiKey = process.env.SONARR_API_KEY || ""
  ) {
    this.baseUrl = baseUrl.replace(/\/+$/, "")
    this.apiKey = apiKey
  }

  isConfigured(): boolean {
    return !!(this.baseUrl && this.apiKey)
  }

  private async request<T>(
    endpoint: string,
    options?: RequestInit
  ): Promise<T> {
    if (!this.baseUrl || !this.apiKey) {
      throw new Error("Sonarr URL or API Key is missing")
    }

    const res = await fetch(`${this.baseUrl}${endpoint}`, {
      ...options,
      headers: {
        "X-Api-Key": this.apiKey,
        Accept: "application/json",
        ...options?.headers,
      },
      next: { revalidate: 0 },
    })

    if (!res.ok) {
      throw new Error(`Sonarr API error ${res.status}: ${res.statusText}`)
    }

    if (res.status === 204) {
      return undefined as T
    }

    if (typeof res.text === "function") {
      const text = await res.text()
      return (text ? JSON.parse(text) : undefined) as T
    }

    if (typeof res.json === "function") {
      return res.json() as Promise<T>
    }

    return undefined as T
  }

  async getAllSeries(forceFresh = false): Promise<SonarrSeries[]> {
    const cacheKey = `${this.baseUrl}|${this.apiKey}`
    const now = Date.now()
    const cached = SonarrClient.seriesCache.get(cacheKey)
    if (!forceFresh && cached && cached.expiresAt > now) {
      return cached.data
    }

    const series = await this.request<SonarrSeries[]>("/api/v3/series")
    SonarrClient.seriesCache.set(cacheKey, {
      data: series,
      expiresAt: now + 60_000,
    }) // 60s TTL cache
    return series
  }

  async getSeriesByTvdbId(tvdbId: number): Promise<SonarrSeries | null> {
    const all = await this.getAllSeries()
    return all.find((s) => s.tvdbId === tvdbId) || null
  }

  async getSeriesByTmdbId(tmdbId: number): Promise<SonarrSeries | null> {
    const all = await this.getAllSeries()
    return all.find((s) => s.tmdbId === tmdbId) || null
  }

  async getEpisodeFiles(seriesId: number): Promise<SonarrEpisodeFile[]> {
    return this.request<SonarrEpisodeFile[]>(
      `/api/v3/episodefile?seriesId=${seriesId}`
    )
  }

  async getEpisodes(seriesId: number): Promise<SonarrEpisode[]> {
    return this.request<SonarrEpisode[]>(`/api/v3/episode?seriesId=${seriesId}`)
  }

  async deleteEpisodeFile(episodeFileId: number): Promise<boolean> {
    await this.request<unknown>(`/api/v3/episodefile/${episodeFileId}`, {
      method: "DELETE",
    })
    return true
  }

  async unmonitorEpisodes(episodeIds: number[]): Promise<boolean> {
    if (episodeIds.length === 0) return true
    await this.request<unknown>("/api/v3/episode/monitor", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ episodeIds, monitored: false }),
    })
    return true
  }

  async getSeriesById(id: number): Promise<SonarrSeries | null> {
    return this.request<SonarrSeries>(`/api/v3/series/${id}`)
  }

  async unmonitorSeries(sonarrId: number): Promise<boolean> {
    const series = await this.getSeriesById(sonarrId)
    if (!series) return false
    await this.request<unknown>(`/api/v3/series/${sonarrId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...series, monitored: false }),
    })
    return true
  }

  async deleteSeries(
    sonarrId: number,
    deleteFiles = true,
    addImportExclusion = false
  ): Promise<boolean> {
    const query = `?deleteFiles=${deleteFiles}&addImportListExclusion=${addImportExclusion}`
    await this.request<unknown>(`/api/v3/series/${sonarrId}${query}`, {
      method: "DELETE",
    })
    return true
  }
}
