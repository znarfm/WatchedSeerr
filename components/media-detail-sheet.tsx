/* oxlint-disable nextjs/no-img-element */
"use client"

import * as React from "react"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { toast } from "@/components/ui/toast"
import {
  toggleWhitelistAction,
  deleteMediaAction,
  getSeriesEpisodesAction,
} from "@/lib/actions"
import type { AuditMediaItem, MediaExternalLinks } from "@/types"
import { IconClock, IconExternalLink } from "@tabler/icons-react"
import {
  buildPosterProxyUrl,
  cn,
  formatMediaSize,
  getStatusLabel,
  getUserInitials,
  isDeleteDisabled,
  buildEpisodeSubRows,
  calculateDaysAgo,
  isEmptySeries,
} from "@/lib/utils"

export interface DeleteTarget {
  item: AuditMediaItem
  target: "all" | "single_episode"
  episodeFileId?: number
}

export interface MediaDetailSheetProps {
  selectedItem: AuditMediaItem | null
  onClose: () => void
  onItemUpdated: (itemId: string, updates: Partial<AuditMediaItem>) => void
  onItemDeleted: (target: DeleteTarget) => void
  deleteCandidate?: DeleteTarget | null
  onDeleteCandidateChange?: (candidate: DeleteTarget | null) => void
  disableDelete?: boolean
}

export function resolveExternalLinks(item: AuditMediaItem): MediaExternalLinks {
  const fallback: MediaExternalLinks = {
    imdb: item.imdbId
      ? `https://www.imdb.com/title/${item.imdbId}/`
      : undefined,
    letterboxd:
      item.mediaType === "movie"
        ? `https://letterboxd.com/tmdb/${item.tmdbId}/`
        : undefined,
  }

  return {
    ...fallback,
    ...item.externalLinks,
  }
}

export interface MediaDetailSheetBodyProps {
  selectedItem: AuditMediaItem
  onToggleWhitelist?: () => void
  onPurge?: () => void
  isPending?: boolean
  disableDelete?: boolean
}

function PosterImage({
  src,
  alt,
  mediaType,
}: {
  src: string | null
  alt: string
  mediaType: string
}) {
  const [failedSrc, setFailedSrc] = React.useState<string | null>(null)
  const showPoster = Boolean(src && failedSrc !== src)

  return (
    <div className="flex h-28 w-20 shrink-0 items-center justify-center overflow-hidden border border-border bg-muted">
      {showPoster && src ? (
        <img
          src={src}
          alt={alt}
          className="h-full w-full object-cover"
          onError={() => setFailedSrc(src)}
        />
      ) : (
        <span className="font-mono text-3xs text-muted-foreground uppercase">
          {mediaType}
        </span>
      )}
    </div>
  )
}

export function MediaDetailSheetBody({
  selectedItem,
  onToggleWhitelist,
  onPurge,
  isPending = false,
  disableDelete,
}: MediaDetailSheetBodyProps) {
  const effectiveDisableDelete = disableDelete ?? isDeleteDisabled()
  const links = resolveExternalLinks(selectedItem)
  const formattedSize = formatMediaSize(selectedItem.sizeBytes)

  const posterSrc = buildPosterProxyUrl(selectedItem, 400)

  const formattedRequested = selectedItem.requestedAt
    ? new Date(selectedItem.requestedAt).toLocaleDateString()
    : "—"

  const subRows = selectedItem.subRows

  const getLatestLastPlayedFromSubRows = (
    userId?: string,
    isRequester = false
  ): string | undefined => {
    if (!subRows || subRows.length === 0) return undefined
    let latest: string | undefined
    let latestMs = -Infinity
    for (const sub of subRows) {
      const state = isRequester
        ? sub.requesterState
        : sub.householdStates.find((h) => h.userId === userId)
      const d = state?.lastPlayedDate
      if (!d) continue
      const ms = Date.parse(d)
      if (!Number.isNaN(ms) && ms > latestMs) {
        latest = d
        latestMs = ms
      }
    }
    return latest
  }

  const getLatestAcrossAllSubRows = (): string | undefined => {
    if (!subRows || subRows.length === 0) return undefined
    let latest: string | undefined
    let latestMs = -Infinity
    for (const sub of subRows) {
      const reqDate = sub.requesterState?.lastPlayedDate
      if (reqDate) {
        const ms = Date.parse(reqDate)
        if (!Number.isNaN(ms) && ms > latestMs) {
          latest = reqDate
          latestMs = ms
        }
      }
      for (const h of sub.householdStates) {
        if (!h.lastPlayedDate) continue
        const ms = Date.parse(h.lastPlayedDate)
        if (!Number.isNaN(ms) && ms > latestMs) {
          latest = h.lastPlayedDate
          latestMs = ms
        }
      }
    }
    return latest
  }

  const requesterLastPlayedDate =
    selectedItem.requesterState.lastPlayedDate ||
    getLatestLastPlayedFromSubRows(
      selectedItem.requester.matchedJellyfinUserId,
      true
    )

  const effectiveInactiveDays =
    selectedItem.daysSinceLastPlayed !== null &&
    selectedItem.daysSinceLastPlayed !== undefined
      ? selectedItem.daysSinceLastPlayed
      : calculateDaysAgo(getLatestAcrossAllSubRows())

  const formattedInactive =
    effectiveInactiveDays !== null && effectiveInactiveDays !== undefined
      ? `${effectiveInactiveDays}d`
      : "Never"

  const statusBannerClass =
    selectedItem.conflictStatus === "safe"
      ? "bg-status-success/10 border-status-success/30 text-status-success"
      : selectedItem.conflictStatus === "new"
        ? "bg-status-info/10 border-status-info/30 text-status-info"
        : selectedItem.conflictStatus === "conflict"
          ? "bg-status-warning/10 border-status-warning/30 text-status-warning"
          : "bg-status-danger/10 border-status-danger/30 text-status-danger"

  const visibleGenres = selectedItem.genres?.slice(0, 4) ?? []
  const extraGenreCount = Math.max(
    0,
    (selectedItem.genres?.length ?? 0) - visibleGenres.length
  )

  return (
    <>
      {/* Pinned Header */}
      <SheetHeader variant="pinned">
        <div className="flex gap-4">
          <PosterImage
            src={posterSrc}
            alt={selectedItem.title}
            mediaType={selectedItem.mediaType}
          />

          <div className="min-w-0 flex-1">
            <SheetTitle size="lg">{selectedItem.title}</SheetTitle>
            <div className="mt-1">
              <SheetDescription>
                {selectedItem.year && <span>{selectedItem.year} • </span>}
                <span className="uppercase">{selectedItem.mediaType}</span>
                {formattedSize && <span> • {formattedSize}</span>}
              </SheetDescription>
            </div>

            <div className="mt-2 flex flex-wrap gap-1">
              {(selectedItem.qualityFull || selectedItem.quality) && (
                <Badge variant="secondary" size="xs" mono>
                  {selectedItem.qualityFull || selectedItem.quality}
                </Badge>
              )}
              {visibleGenres.map((g) => (
                <Badge key={g} variant="outline" size="xs">
                  {g}
                </Badge>
              ))}
              {extraGenreCount > 0 && (
                <Badge
                  variant="outline"
                  size="xs"
                  title={selectedItem.genres?.slice(4).join(", ")}
                >
                  +{extraGenreCount}
                </Badge>
              )}
            </div>
          </div>
        </div>

        {/* External Service Links Row */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {links.jellyfin && (
            <a
              href={links.jellyfin}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-8 items-center gap-1.5 border border-border bg-muted/40 px-2 py-1 text-2xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none sm:min-h-0 sm:py-0.5"
            >
              <img src="/jellyfin.svg" alt="" className="size-3.5 shrink-0" />
              <span>Jellyfin</span>
              <IconExternalLink className="size-3 opacity-60" />
            </a>
          )}
          {links.seerr && (
            <a
              href={links.seerr}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-8 items-center gap-1.5 border border-border bg-muted/40 px-2 py-1 text-2xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none sm:min-h-0 sm:py-0.5"
            >
              <img src="/seerr.svg" alt="" className="size-3.5 shrink-0" />
              <span>Seerr</span>
              <IconExternalLink className="size-3 opacity-60" />
            </a>
          )}
          {selectedItem.mediaType === "movie" && links.arr && (
            <a
              href={links.arr}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-8 items-center gap-1.5 border border-border bg-muted/40 px-2 py-1 text-2xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none sm:min-h-0 sm:py-0.5"
            >
              <img src="/radarr.svg" alt="" className="size-3.5 shrink-0" />
              <span>Radarr</span>
              <IconExternalLink className="size-3 opacity-60" />
            </a>
          )}
          {selectedItem.mediaType === "tv" && links.arr && (
            <a
              href={links.arr}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-8 items-center gap-1.5 border border-border bg-muted/40 px-2 py-1 text-2xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none sm:min-h-0 sm:py-0.5"
            >
              <img src="/sonarr.svg" alt="" className="size-3.5 shrink-0" />
              <span>Sonarr</span>
              <IconExternalLink className="size-3 opacity-60" />
            </a>
          )}
          {links.imdb && (
            <a
              href={links.imdb}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-8 items-center gap-1.5 border border-border bg-muted/40 px-2 py-1 text-2xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none sm:min-h-0 sm:py-0.5"
            >
              <img src="/imdb.svg" alt="" className="size-3.5 shrink-0" />
              <span>IMDb</span>
              <IconExternalLink className="size-3 opacity-60" />
            </a>
          )}
          {links.letterboxd && (
            <a
              href={links.letterboxd}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-8 items-center gap-1.5 border border-border bg-muted/40 px-2 py-1 text-2xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none sm:min-h-0 sm:py-0.5"
            >
              <img src="/letterboxd.svg" alt="" className="size-3.5 shrink-0" />
              <span>Letterboxd</span>
              <IconExternalLink className="size-3 opacity-60" />
            </a>
          )}
        </div>
      </SheetHeader>

      {/* Scrollable Body */}
      <div className="flex-1 space-y-5 overflow-y-auto p-5">
        {/* 3-Column Metadata Strip */}
        <div className="grid grid-cols-3 gap-2">
          <div className="border border-border bg-muted/20 p-2.5 text-center">
            <div className="text-3xs font-semibold tracking-wider text-muted-foreground uppercase">
              Requested
            </div>
            <div className="mt-1 truncate font-mono text-xs font-medium">
              {formattedRequested}
            </div>
          </div>
          <div className="border border-border bg-muted/20 p-2.5 text-center">
            <div className="text-3xs font-semibold tracking-wider text-muted-foreground uppercase">
              Inactive
            </div>
            <div className="mt-1 truncate font-mono text-xs font-medium">
              {formattedInactive}
            </div>
          </div>
          <div className="border border-border bg-muted/20 p-2.5 text-center">
            <div className="text-3xs font-semibold tracking-wider text-muted-foreground uppercase">
              Protection
            </div>
            <div
              className={cn(
                "mt-1 truncate text-xs font-semibold",
                selectedItem.isWhitelisted
                  ? "text-status-success"
                  : "text-muted-foreground"
              )}
            >
              {selectedItem.isWhitelisted ? "Whitelisted" : "Unprotected"}
            </div>
          </div>
        </div>

        {/* Retention Status Banner */}
        <div className={cn("border p-3 text-xs", statusBannerClass)}>
          <span className="mb-1 block font-semibold tracking-wider uppercase">
            {getStatusLabel(
              isEmptySeries(selectedItem)
                ? "empty"
                : selectedItem.conflictStatus
            )}
          </span>
          {selectedItem.conflictReason}
        </div>

        {/* Synopsis */}
        {selectedItem.overview && (
          <p className="border border-border bg-muted/20 p-2.5 text-xs leading-relaxed text-foreground/90">
            {selectedItem.overview}
          </p>
        )}

        {/* Playback */}
        <div>
          <h4 className="mb-3 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            Playback
          </h4>
          <div className="space-y-3">
            {selectedItem.requester.username ? (
              <Card variant="muted-highlighted" size="sm">
                <CardContent variant="compact">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-medium">
                      <Avatar size="xs">
                        {selectedItem.requester.requesterAvatarUrl && (
                          <AvatarImage
                            src={selectedItem.requester.requesterAvatarUrl}
                            alt={selectedItem.requester.username}
                          />
                        )}
                        <AvatarFallback mono>
                          {getUserInitials(selectedItem.requester.username)}
                        </AvatarFallback>
                      </Avatar>
                      {selectedItem.requester.username} (Requester)
                    </span>
                    <span className="font-mono text-xs">
                      {selectedItem.requesterState.progressPercent}%
                    </span>
                  </div>
                  <Progress
                    value={selectedItem.requesterState.progressPercent}
                    className="h-1.5"
                  />
                  <div className="flex items-center justify-between gap-2 text-2xs text-muted-foreground">
                    <span className="capitalize">
                      {selectedItem.requesterState.status.replace("_", " ")}
                    </span>
                    <span className="flex items-center gap-1">
                      <IconClock
                        className="size-3 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="sr-only">Last played: </span>
                      {requesterLastPlayedDate
                        ? new Date(requesterLastPlayedDate).toLocaleDateString()
                        : "Never"}
                    </span>
                  </div>
                </CardContent>
              </Card>
            ) : null}

            {selectedItem.householdStates.map((user) => {
              const userLastPlayed =
                user.lastPlayedDate ||
                getLatestLastPlayedFromSubRows(user.userId, false)
              return (
                <Card key={user.userId} variant="muted" size="sm">
                  <CardContent variant="compact">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 font-medium">
                        <Avatar size="xs">
                          {user.avatarUrl && (
                            <AvatarImage
                              src={user.avatarUrl}
                              alt={user.username}
                            />
                          )}
                          <AvatarFallback mono>
                            {getUserInitials(user.username)}
                          </AvatarFallback>
                        </Avatar>
                        {user.username}
                      </span>
                      <span className="font-mono text-xs">
                        {user.progressPercent}%
                      </span>
                    </div>
                    <Progress value={user.progressPercent} className="h-1.5" />
                    <div className="flex items-center justify-between gap-2 text-2xs text-muted-foreground">
                      <span className="capitalize">
                        {user.status.replace("_", " ")}
                      </span>
                      <span className="flex items-center gap-1">
                        <IconClock
                          className="size-3 shrink-0"
                          aria-hidden="true"
                        />
                        <span className="sr-only">Last played: </span>
                        {userLastPlayed
                          ? new Date(userLastPlayed).toLocaleDateString()
                          : "Never"}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </div>
      </div>

      {/* Pinned Footer */}
      <SheetFooter variant="pinned">
        <Button
          variant="outline"
          size="sm"
          aria-disabled={isPending}
          aria-busy={isPending}
          onClick={() => {
            if (!isPending) onToggleWhitelist?.()
          }}
        >
          {selectedItem.isWhitelisted ? "Remove Whitelist" : "Whitelist Media"}
        </Button>
        {!effectiveDisableDelete && (
          <Button
            variant="destructive"
            size="sm"
            disabled={isEmptySeries(selectedItem) || selectedItem.isWhitelisted}
            aria-busy={isPending}
            aria-disabled={
              isPending ||
              isEmptySeries(selectedItem) ||
              selectedItem.isWhitelisted
            }
            onClick={() => {
              if (
                !isPending &&
                !isEmptySeries(selectedItem) &&
                !selectedItem.isWhitelisted
              ) {
                onPurge?.()
              }
            }}
            title={
              selectedItem.isWhitelisted
                ? "Whitelisted — remove whitelist to purge"
                : isEmptySeries(selectedItem)
                  ? "No files to delete; monitored in Sonarr"
                  : undefined
            }
          >
            {selectedItem.isWhitelisted
              ? "Whitelisted (Locked)"
              : isEmptySeries(selectedItem)
                ? "No Files to Purge"
                : "Purge Media"}
          </Button>
        )}
      </SheetFooter>
    </>
  )
}

export function MediaDetailSheet({
  selectedItem,
  onClose,
  onItemUpdated,
  onItemDeleted,
  deleteCandidate,
  onDeleteCandidateChange,
  disableDelete,
}: MediaDetailSheetProps) {
  const effectiveDisableDelete = disableDelete ?? isDeleteDisabled()
  const [isPending, startTransition] = React.useTransition()
  const [internalCandidate, setInternalCandidate] =
    React.useState<DeleteTarget | null>(null)
  const [removeFromLibrary, setRemoveFromLibrary] = React.useState(false)

  const candidate =
    deleteCandidate !== undefined ? deleteCandidate : internalCandidate

  const fetchedEpisodesForIdRef = React.useRef<string | null>(null)
  const onItemUpdatedRef = React.useRef(onItemUpdated)
  React.useEffect(() => {
    onItemUpdatedRef.current = onItemUpdated
  }, [onItemUpdated])

  React.useEffect(() => {
    if (
      !selectedItem ||
      selectedItem.mediaType !== "tv" ||
      !selectedItem.jellyfinItemId ||
      (selectedItem.subRows && selectedItem.subRows.length > 0) ||
      fetchedEpisodesForIdRef.current === selectedItem.id
    ) {
      return
    }

    fetchedEpisodesForIdRef.current = selectedItem.id
    const controller = new AbortController()

    getSeriesEpisodesAction(
      selectedItem.jellyfinItemId,
      selectedItem.tmdbId,
      selectedItem.requester.matchedJellyfinUserId,
      selectedItem.householdStates,
      selectedItem.requester.username
    ).then((res) => {
      if (controller.signal.aborted || !res.success || !res.episodes) return
      const {
        subRows,
        seriesDaysSinceLastPlayed,
        requesterLastPlayedDate,
        householdLastPlayedDates,
      } = buildEpisodeSubRows(selectedItem, res.episodes)

      const updates: Partial<AuditMediaItem> = {
        episodes: res.episodes,
        subRows,
        daysSinceLastPlayed: seriesDaysSinceLastPlayed,
        requesterState: {
          ...selectedItem.requesterState,
          lastPlayedDate:
            requesterLastPlayedDate ||
            selectedItem.requesterState.lastPlayedDate,
        },
        householdStates: selectedItem.householdStates.map((h) => ({
          ...h,
          lastPlayedDate:
            householdLastPlayedDates.get(h.userId) || h.lastPlayedDate,
        })),
      }

      onItemUpdatedRef.current?.(selectedItem.id, updates)
    }).catch((err: unknown) => {
      if (controller.signal.aborted) return
      try {
        toast.add({
          title: "Failed to Load Episodes",
          description:
            err instanceof Error
              ? err.message
              : `Could not load episodes for ${selectedItem.title}.`,
          type: "error",
        })
      } catch {}
    })

    return () => {
      controller.abort()
      if (fetchedEpisodesForIdRef.current === selectedItem.id) {
        fetchedEpisodesForIdRef.current = null
      }
    }
  }, [selectedItem])

  const setCandidate = (c: DeleteTarget | null) => {
    if (c) {
      setRemoveFromLibrary(false)
    }
    if (onDeleteCandidateChange) {
      onDeleteCandidateChange(c)
    }
    setInternalCandidate(c)
  }

  const handleToggleWhitelist = () => {
    if (!selectedItem || isPending) return
    const targetItem = selectedItem
    startTransition(async () => {
      try {
        const res = await toggleWhitelistAction({
          id: targetItem.id,
          tmdbId: targetItem.tmdbId,
          title: targetItem.title,
          mediaType: targetItem.mediaType,
        })
        if (res.success) {
          const nextWhitelisted = !!res.isWhitelisted
          onItemUpdated(targetItem.id, { isWhitelisted: nextWhitelisted })
          try {
            toast.add({
              title: nextWhitelisted
                ? "Media Whitelisted"
                : "Removed from Whitelist",
              description: targetItem.title,
              type: "success",
            })
          } catch {}
        } else {
          try {
            const errVal =
              "error" in res && res.error
                ? typeof res.error === "string"
                  ? res.error
                  : JSON.stringify(res.error)
                : "Failed to update whitelist status"
            toast.add({
              title: "Whitelist Update Failed",
              description: errVal,
              type: "error",
            })
          } catch {}
        }
      } catch (err: unknown) {
        try {
          const msg =
            err instanceof Error ? err.message : "Unknown error occurred"
          toast.add({
            title: "Whitelist Update Failed",
            description: msg,
            type: "error",
          })
        } catch {}
      }
    })
  }

  const handlePurge = () => {
    if (
      effectiveDisableDelete ||
      !selectedItem ||
      isPending ||
      selectedItem.isWhitelisted
    ) {
      return
    }
    setCandidate({ item: selectedItem, target: "all" })
  }

  const confirmDelete = () => {
    if (effectiveDisableDelete || !candidate || isPending) return
    if (candidate.target === "all" && candidate.item.isWhitelisted) return
    const currentCandidate = candidate
    const willRemoveFromLibrary = removeFromLibrary
    startTransition(async () => {
      try {
        const res = await deleteMediaAction({
          id: currentCandidate.item.id,
          tmdbId: currentCandidate.item.tmdbId,
          mediaType: currentCandidate.item.mediaType,
          target: currentCandidate.target,
          episodeFileId: currentCandidate.episodeFileId,
          removeFromLibrary: willRemoveFromLibrary,
        })
        if (res.success) {
          onItemDeleted(currentCandidate)
          setCandidate(null)
          if (
            selectedItem?.id === currentCandidate.item.id &&
            currentCandidate.target === "all"
          ) {
            onClose()
          }
          try {
            toast.add({
              title:
                currentCandidate.target === "single_episode"
                  ? "Episode Purged"
                  : "Media Purged",
              description: `${currentCandidate.item.title} was removed.`,
              type: "success",
            })
          } catch {}
        } else {
          try {
            const errVal =
              "error" in res && res.error
                ? typeof res.error === "string"
                  ? res.error
                  : JSON.stringify(res.error)
                : "Failed to purge media"
            toast.add({
              title: "Purge Failed",
              description: errVal,
              type: "error",
            })
          } catch {}
        }
      } catch (err: unknown) {
        try {
          const msg =
            err instanceof Error ? err.message : "Unknown error occurred"
          toast.add({
            title: "Purge Failed",
            description: msg,
            type: "error",
          })
        } catch {}
      }
    })
  }

  return (
    <>
      <Sheet open={!!selectedItem} onOpenChange={(open) => !open && onClose()}>
        {selectedItem && (
          <SheetContent side="right" layout="flush">
            <MediaDetailSheetBody
              selectedItem={selectedItem}
              onToggleWhitelist={handleToggleWhitelist}
              onPurge={handlePurge}
              isPending={isPending}
              disableDelete={effectiveDisableDelete}
            />
          </SheetContent>
        )}
      </Sheet>

      {/* Confirmation Dialog for Purge */}
      {!effectiveDisableDelete && (
        <Dialog
          open={!!candidate}
          onOpenChange={(open) => !open && setCandidate(null)}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {candidate?.target === "single_episode"
                  ? "Confirm Episode Purge"
                  : "Confirm Media Purge"}
              </DialogTitle>
              <DialogDescription>
                Are you sure you want to permanently delete{" "}
                <span className="font-semibold text-foreground">
                  {candidate?.item.title}
                </span>
                ?{" "}
                {candidate?.target === "single_episode"
                  ? "This will delete this episode file from Sonarr disk storage."
                  : removeFromLibrary
                    ? "This removes the entry from Radarr/Sonarr and deletes all local files from disk."
                    : "This deletes all local files from disk and sets the media unmonitored in Radarr/Sonarr."}
              </DialogDescription>
            </DialogHeader>

            {candidate && (
              <div className="space-y-2 border border-border bg-muted/20 p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge
                    variant={
                      candidate.item.conflictStatus === "safe"
                        ? "success"
                        : candidate.item.conflictStatus === "new"
                          ? "info"
                          : candidate.item.conflictStatus === "conflict"
                            ? "warning"
                            : "danger"
                    }
                    size="xs"
                    uppercase
                  >
                    {getStatusLabel(candidate.item.conflictStatus)}
                  </Badge>
                  <span className="font-mono font-medium tabular-nums">
                    {formatMediaSize(candidate.item.sizeBytes) || "Unknown size"}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-2xs text-muted-foreground">
                  <div>
                    <span className="block tracking-wider uppercase">
                      Requester
                    </span>
                    <span className="font-medium text-foreground">
                      {candidate.item.requester.username || "Unrequested"}
                    </span>
                  </div>
                  <div>
                    <span className="block tracking-wider uppercase">
                      Inactive
                    </span>
                    <span className="font-mono text-foreground tabular-nums">
                      {candidate.item.daysSinceLastPlayed !== null &&
                      candidate.item.daysSinceLastPlayed !== undefined
                        ? `${candidate.item.daysSinceLastPlayed}d ago`
                        : "Never played"}
                    </span>
                  </div>
                </div>
                {candidate.item.conflictStatus === "conflict" && (
                  <div className="border border-status-warning/40 bg-status-warning/10 p-2 text-2xs text-status-warning">
                    Active viewing conflict: {candidate.item.conflictReason}
                  </div>
                )}
              </div>
            )}

            {candidate?.target !== "single_episode" && (
              <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground select-none hover:text-foreground">
                <Checkbox
                  checked={removeFromLibrary}
                  onCheckedChange={(checked) => setRemoveFromLibrary(!!checked)}
                />
                <span>Also remove from Radarr/Sonarr library completely</span>
              </label>
            )}
            <div className="mt-4">
              <DialogFooter>
                <Button
                  variant="outline"
                  size="sm"
                  aria-disabled={isPending}
                  aria-busy={isPending}
                  onClick={() => {
                    if (!isPending) setCandidate(null)
                  }}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  aria-disabled={isPending}
                  aria-busy={isPending}
                  onClick={confirmDelete}
                >
                  Confirm Purge
                </Button>
              </DialogFooter>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  )
}
