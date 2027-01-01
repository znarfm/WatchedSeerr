/* oxlint-disable nextjs/no-img-element */
"use client"

import * as React from "react"
import dynamic from "next/dynamic"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar"
import { Input } from "@/components/ui/input"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Kbd, KbdGroup } from "@/components/ui/kbd"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import type { DeleteTarget } from "@/components/media-detail-sheet"

const MediaDetailSheet = dynamic(() =>
  import("@/components/media-detail-sheet").then((m) => m.MediaDetailSheet)
)
import {
  IconSearch,
  IconArrowUp,
  IconArrowDown,
  IconArrowsSort,
  IconChevronLeft,
  IconChevronRight,
  IconRefresh,
  IconMovie,
  IconDeviceTv,
  IconUser,
  IconAlertTriangle,
  IconFilter,
  IconX,
} from "@tabler/icons-react"
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer"
import { useAuditRefresh } from "@/lib/hooks/use-audit-refresh"
import {
  buildPosterProxyUrl,
  deriveRequesterOptions,
  formatItemCount,
  getUserInitials,
  isDeleteDisabled,
  isEmptySeries,
} from "@/lib/utils"
import { cn } from "cn"
import type { AuditMediaItem, ConflictStatus, UserPlaybackState } from "@/types"

import { isSearchShortcut } from "@/components/audit-table/data-table"
import { useTableShortcuts } from "@/lib/hooks/use-table-shortcuts"

export { isSearchShortcut, useTableShortcuts }

export interface MatrixUserColumn {
  key: string // userId or lowercase username
  userId?: string
  username: string
  avatarUrl?: string
  requestedCount: number
  watchedCount: number
}

export function deriveMatrixUsers(items: AuditMediaItem[]): MatrixUserColumn[] {
  const map = new Map<string, MatrixUserColumn>()

  const ensureUser = (
    userId: string | undefined,
    username: string,
    avatarUrl?: string
  ) => {
    const key = (
      userId && userId !== "unknown" ? userId : username
    ).toLowerCase()
    let entry = map.get(key)
    if (!entry) {
      entry = {
        key,
        userId: userId && userId !== "unknown" ? userId : undefined,
        username,
        avatarUrl,
        requestedCount: 0,
        watchedCount: 0,
      }
      map.set(key, entry)
    } else if (!entry.avatarUrl && avatarUrl) {
      entry.avatarUrl = avatarUrl
    }
    return entry
  }

  for (const item of items) {
    if (item.requester.username) {
      const reqEntry = ensureUser(
        item.requester.matchedJellyfinUserId || item.requesterState.userId,
        item.requester.username,
        item.requester.requesterAvatarUrl || item.requesterState.avatarUrl
      )
      reqEntry.requestedCount++
      if (item.requesterState.status === "completed") {
        reqEntry.watchedCount++
      }
    }

    for (const h of item.householdStates) {
      const hEntry = ensureUser(h.userId, h.username, h.avatarUrl)
      if (h.status === "completed") {
        hEntry.watchedCount++
      }
    }
  }

  return Array.from(map.values()).sort((a, b) =>
    a.username.localeCompare(b.username)
  )
}

export function getUserCellState(
  item: AuditMediaItem,
  col: MatrixUserColumn
): { state?: UserPlaybackState; isRequester: boolean } {
  const reqId = (
    item.requester.matchedJellyfinUserId ||
    item.requesterState.userId ||
    ""
  ).toLowerCase()
  const isRequester =
    !!item.requester.username &&
    ((!!col.userId && reqId === col.userId.toLowerCase()) ||
      item.requester.username.toLowerCase() === col.username.toLowerCase())

  if (isRequester) {
    return { state: item.requesterState, isRequester: true }
  }

  const state = item.householdStates.find(
    (h) =>
      (!!col.userId &&
        !!h.userId &&
        h.userId.toLowerCase() === col.userId.toLowerCase()) ||
      h.username.toLowerCase() === col.username.toLowerCase()
  )
  return { state, isRequester: false }
}

interface MatrixSearchParams {
  q?: string
  status?: string
  type?: string
  requester?: string
  sort?: string
  dir?: string
  page?: string
}

interface WatchMatrixProps {
  initialData: AuditMediaItem[]
  disableDelete?: boolean
  initialSearchParams?: MatrixSearchParams
}

function MatrixPosterThumb({
  src,
  title,
  mediaType,
}: {
  src: string | null
  title: string
  mediaType: "movie" | "tv"
}) {
  const [failedSrc, setFailedSrc] = React.useState<string | null>(null)
  if (src && failedSrc !== src) {
    return (
      <img
        src={src}
        alt={title}
        loading="lazy"
        onError={() => setFailedSrc(src)}
        className="size-7 shrink-0 rounded-none bg-muted object-cover sm:size-9"
      />
    )
  }
  return (
    <div className="flex size-7 shrink-0 items-center justify-center rounded-none border border-border bg-muted/60 text-muted-foreground sm:size-9">
      {mediaType === "movie" ? (
        <IconMovie className="size-4 sm:size-5" />
      ) : (
        <IconDeviceTv className="size-4 sm:size-5" />
      )}
    </div>
  )
}

export function WatchMatrix({
  initialData,
  disableDelete,
  initialSearchParams,
}: WatchMatrixProps) {
  const effectiveDisableDelete = disableDelete ?? isDeleteDisabled()
  const [data, setData] = React.useState<AuditMediaItem[]>(initialData)
  const [prevInitialData, setPrevInitialData] = React.useState(initialData)

  if (initialData !== prevInitialData) {
    setPrevInitialData(initialData)
    setData(initialData)
  }
  const [search, setSearch] = React.useState(
    () => initialSearchParams?.q ?? ""
  )
  const [mediaTypeFilter, setMediaTypeFilter] = React.useState<
    "all" | "movie" | "tv"
  >(() =>
    initialSearchParams?.type === "movie" || initialSearchParams?.type === "tv"
      ? initialSearchParams.type
      : "all"
  )
  const [requesterFilter, setRequesterFilter] = React.useState(
    () => initialSearchParams?.requester ?? "all"
  )
  const [statusFilter, setStatusFilter] = React.useState<
    "all" | ConflictStatus | "empty"
  >(() => {
    const s = initialSearchParams?.status
    return s === "safe" ||
      s === "new" ||
      s === "conflict" ||
      s === "ghost" ||
      s === "empty"
      ? s
      : "all"
  })
  const [sortField, setSortField] = React.useState<
    "default" | "title" | string
  >(() => initialSearchParams?.sort ?? "default")
  const [sortDir, setSortDir] = React.useState<"asc" | "desc">(() =>
    initialSearchParams?.dir === "desc" ? "desc" : "asc"
  )
  const [pageIndex, setPageIndex] = React.useState(() => {
    const parsed = initialSearchParams?.page
      ? Number.parseInt(initialSearchParams.page, 10)
      : NaN
    return !Number.isNaN(parsed) && parsed >= 1 ? parsed - 1 : 0
  })
  const [pageSize, setPageSize] = React.useState(25)

  React.useEffect(() => {
    if (typeof window === "undefined") return
    const params = new URLSearchParams()
    if (search.trim()) params.set("q", search.trim())
    if (mediaTypeFilter !== "all") params.set("type", mediaTypeFilter)
    if (requesterFilter !== "all") params.set("requester", requesterFilter)
    if (statusFilter !== "all") params.set("status", statusFilter)
    if (sortField !== "default") {
      params.set("sort", sortField)
      params.set("dir", sortDir)
    }
    if (pageIndex > 0) params.set("page", String(pageIndex + 1))
    const qs = params.toString()
    const nextUrl = qs
      ? `${window.location.pathname}?${qs}`
      : window.location.pathname
    window.history.replaceState(null, "", nextUrl)
  }, [
    search,
    mediaTypeFilter,
    requesterFilter,
    statusFilter,
    sortField,
    sortDir,
    pageIndex,
  ])
  const [selectedItem, setSelectedItem] = React.useState<AuditMediaItem | null>(
    null
  )
  const [deleteCandidate, setDeleteCandidate] =
    React.useState<DeleteTarget | null>(null)
  const [isPending, startTransition] = React.useTransition()
  const mobileSearchInputRef = React.useRef<HTMLInputElement>(null)
  const desktopSearchInputRef = React.useRef<HTMLInputElement>(null)
  const visibleSearchInputRef = React.useMemo<
    React.RefObject<HTMLInputElement | null>
  >(
    () => ({
      get current() {
        const mobile = mobileSearchInputRef.current
        if (mobile && mobile.offsetParent !== null) {
          return mobile
        }
        const desktop = desktopSearchInputRef.current
        if (desktop && desktop.offsetParent !== null) {
          return desktop
        }
        return desktop ?? mobile
      },
    }),
    []
  )
  const { isRefreshing, handleRefresh } = useAuditRefresh(startTransition)

  useTableShortcuts(visibleSearchInputRef, handleRefresh)

  const matrixScrollRef = React.useRef<HTMLDivElement>(null)
  const [matrixCanScrollRight, setMatrixCanScrollRight] = React.useState(false)

  const updateMatrixScrollFade = React.useCallback(() => {
    const el = matrixScrollRef.current
    if (!el) return
    const canRight = el.scrollLeft + el.clientWidth < el.scrollWidth - 4
    setMatrixCanScrollRight((prev) => (prev === canRight ? prev : canRight))
  }, [])

  React.useEffect(() => {
    updateMatrixScrollFade()
    window.addEventListener("resize", updateMatrixScrollFade)
    return () => window.removeEventListener("resize", updateMatrixScrollFade)
  }, [updateMatrixScrollFade])

  // Reconcile user columns from current data
  const userColumns = React.useMemo(() => deriveMatrixUsers(data), [data])

  // Unique requesters for dropdown
  const { uniqueRequesters, hasUnrequested } = React.useMemo(
    () => deriveRequesterOptions(data),
    [data]
  )

  // Reset all filters
  const isFiltered =
    search !== "" ||
    mediaTypeFilter !== "all" ||
    requesterFilter !== "all" ||
    statusFilter !== "all" ||
    sortField !== "default"

  const handleReset = () => {
    setSearch("")
    setMediaTypeFilter("all")
    setRequesterFilter("all")
    setStatusFilter("all")
    setSortField("default")
    setSortDir("asc")
    setPageIndex(0)
    visibleSearchInputRef.current?.focus()
  }

  // Filtered and sorted rows
  const filteredAndSortedItems = React.useMemo(() => {
    let result = data.filter((item) => {
      if (statusFilter === "empty") {
        if (!isEmptySeries(item)) return false
      } else {
        if (isEmptySeries(item)) return false
        if (statusFilter !== "all" && item.conflictStatus !== statusFilter) {
          return false
        }
      }
      if (search.trim()) {
        const query = search.trim().toLowerCase()
        if (!item.title.toLowerCase().includes(query)) {
          return false
        }
      }
      if (mediaTypeFilter !== "all" && item.mediaType !== mediaTypeFilter) {
        return false
      }
      if (requesterFilter !== "all") {
        if (requesterFilter === "unrequested") {
          if (item.requester.username) return false
        } else if (
          item.requester.username.toLowerCase() !==
          requesterFilter.toLowerCase()
        ) {
          return false
        }
      }
      return true
    })

    if (sortField === "title") {
      result = [...result].sort((a, b) => {
        const cmp = a.title.localeCompare(b.title)
        return sortDir === "asc" ? cmp : -cmp
      })
    } else if (sortField !== "default") {
      const col = userColumns.find((c) => c.key === sortField)
      if (col) {
        result = [...result].sort((a, b) => {
          const aState = getUserCellState(a, col).state?.progressPercent ?? 0
          const bState = getUserCellState(b, col).state?.progressPercent ?? 0
          const diff = aState - bState
          if (diff !== 0) {
            return sortDir === "asc" ? diff : -diff
          }
          return a.title.localeCompare(b.title)
        })
      }
    }

    return result
  }, [
    data,
    search,
    mediaTypeFilter,
    requesterFilter,
    statusFilter,
    sortField,
    sortDir,
    userColumns,
  ])

  // Pagination calculation
  const pageCount = Math.max(
    1,
    Math.ceil(filteredAndSortedItems.length / pageSize)
  )
  const clampedPageIndex = Math.min(pageIndex, pageCount - 1)
  const paginatedItems = filteredAndSortedItems.slice(
    clampedPageIndex * pageSize,
    (clampedPageIndex + 1) * pageSize
  )

  // Header click handlers
  const handleTitleHeaderClick = () => {
    if (sortField === "title") {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"))
    } else {
      setSortField("title")
      setSortDir("asc")
    }
    setPageIndex(0)
  }

  const handleUserHeaderClick = (colKey: string) => {
    if (sortField === colKey) {
      setSortDir((prev) => (prev === "desc" ? "asc" : "desc"))
    } else {
      setSortField(colKey)
      setSortDir("desc") // Requirement: desc first, then asc
    }
    setPageIndex(0)
  }

  const activeFilterCount =
    (mediaTypeFilter !== "all" ? 1 : 0) +
    (requesterFilter !== "all" ? 1 : 0) +
    (statusFilter !== "all" ? 1 : 0)

  return (
    <div className="space-y-4">
      {/* Toolbar Controls */}
      <div className="border border-border bg-muted/20 p-2.5 sm:p-3">
        {/* Mobile Toolbar */}
        <div className="flex flex-col gap-2 sm:hidden">
          {/* Row 1: Search + Refresh */}
          <div className="flex items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <Input
                id="matrix-search-mobile"
                ref={mobileSearchInputRef}
                type="text"
                placeholder="Search"
                aria-label="Search media"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPageIndex(0)
                }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setSearch("")
                    setPageIndex(0)
                  }
                }}
                surface="background"
                padding="search"
              />
              <IconSearch className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground" />
              {search && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-2xs"
                  onClick={() => {
                    setSearch("")
                    mobileSearchInputRef.current?.focus()
                  }}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2 -translate-y-1/2"
                >
                  <IconX className="size-3.5" />
                </Button>
              )}
            </div>

            <Button
              id="matrix-refresh-mobile"
              variant="outline"
              className="shrink-0"
              aria-disabled={isPending || isRefreshing}
              aria-busy={isPending || isRefreshing}
              onClick={() => {
                if (!isPending && !isRefreshing) handleRefresh()
              }}
              aria-label="Refresh audit data"
            >
              <IconRefresh
                className={cn("size-3.5", isRefreshing && "animate-spin")}
              />
              <span className="ml-1 text-xs">Refresh</span>
            </Button>
          </div>

          {/* Row 2: Media Type Tabs + Filters Sheet Button */}
          <div className="flex items-center justify-between gap-2">
            <Tabs
              value={mediaTypeFilter}
              onValueChange={(val) => {
                if (val === "movie" && statusFilter === "empty") {
                  setStatusFilter("all")
                }
                setMediaTypeFilter(val as "all" | "movie" | "tv")
                setPageIndex(0)
              }}
            >
              <TabsList>
                <TabsTrigger value="all" variant="compact">
                  All
                </TabsTrigger>
                <TabsTrigger value="movie" variant="compact">
                  <IconMovie className="size-3.5" />
                  Movie
                </TabsTrigger>
                <TabsTrigger value="tv" variant="compact">
                  <IconDeviceTv className="size-3.5" />
                  TV
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="flex items-center gap-1.5">
              <Drawer showSwipeHandle>
                <DrawerTrigger
                  render={
                    <Button
                      id="matrix-filters-trigger"
                      variant={activeFilterCount > 0 ? "default" : "outline"}
                    >
                      <IconFilter className="size-3.5" />
                      <span>Filters</span>
                      {activeFilterCount > 0 && (
                        <span className="inline-flex size-4 shrink-0 items-center justify-center rounded-none bg-background text-3xs leading-none font-bold text-foreground tabular-nums">
                          {activeFilterCount}
                        </span>
                      )}
                    </Button>
                  }
                />
                <DrawerContent>
                  <DrawerHeader className="mb-2 text-left">
                    <DrawerTitle>Filter Watch Matrix</DrawerTitle>
                  </DrawerHeader>

                  <div className="space-y-3.5 px-4 pb-4">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="matrix-requester-filter-mobile"
                        className="text-xs font-medium text-muted-foreground"
                      >
                        Requester
                      </label>
                      <Select
                        value={requesterFilter}
                        onValueChange={(val) => {
                          if (val) {
                            setRequesterFilter(val)
                            setPageIndex(0)
                          }
                        }}
                      >
                        <SelectTrigger
                          id="matrix-requester-filter-mobile"
                          size="lg"
                          surface="background"
                          className="w-full"
                        >
                          <div className="flex items-center gap-1.5 truncate">
                            <IconUser className="size-3.5 shrink-0 text-muted-foreground" />
                            <SelectValue placeholder="All Requesters">
                              {(val: string | null) =>
                                val === "all" || !val
                                  ? "All Requesters"
                                  : val === "unrequested"
                                    ? "Unrequested"
                                    : val
                              }
                            </SelectValue>
                          </div>
                        </SelectTrigger>
                        <SelectContent alignItemWithTrigger={false}>
                          <SelectItem value="all">All Requesters</SelectItem>
                          {hasUnrequested && (
                            <SelectItem value="unrequested">
                              Unrequested
                            </SelectItem>
                          )}
                          {uniqueRequesters.map((u) => (
                            <SelectItem key={u} value={u}>
                              {u}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="matrix-status-filter-mobile"
                        className="text-xs font-medium text-muted-foreground"
                      >
                        Retention Status
                      </label>
                      <Select
                        value={statusFilter}
                        onValueChange={(val) => {
                          if (val) {
                            if (
                              val === "empty" &&
                              mediaTypeFilter === "movie"
                            ) {
                              setMediaTypeFilter("all")
                            }
                            setStatusFilter(
                              val as "all" | ConflictStatus | "empty"
                            )
                            setPageIndex(0)
                          }
                        }}
                      >
                        <SelectTrigger
                          id="matrix-status-filter-mobile"
                          size="lg"
                          surface="background"
                          className="w-full"
                        >
                          <div className="flex items-center gap-1.5 truncate">
                            <IconAlertTriangle className="size-3.5 shrink-0 text-muted-foreground" />
                            <SelectValue placeholder="All Statuses">
                              {(val: string | null) =>
                                val === "all" || !val
                                  ? "All Statuses"
                                  : val === "empty"
                                    ? "Empty Series"
                                    : val === "safe"
                                      ? "Safe"
                                      : val === "new"
                                        ? "New"
                                        : val === "conflict"
                                          ? "Conflict"
                                          : "Ghost"
                              }
                            </SelectValue>
                          </div>
                        </SelectTrigger>
                        <SelectContent alignItemWithTrigger={false}>
                          <SelectItem value="all">All Statuses</SelectItem>
                          <SelectItem value="safe">Safe</SelectItem>
                          <SelectItem value="new">New</SelectItem>
                          <SelectItem value="conflict">Conflict</SelectItem>
                          <SelectItem value="ghost">Ghost</SelectItem>
                          <SelectItem value="empty">Empty Series</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="matrix-sort-mobile"
                        className="text-xs font-medium text-muted-foreground"
                      >
                        Sort By
                      </label>
                      <div className="flex items-center gap-2">
                        <Select
                          value={sortField}
                          onValueChange={(val) => {
                            if (val) {
                              setSortField(val)
                              setPageIndex(0)
                            }
                          }}
                        >
                          <SelectTrigger
                            id="matrix-sort-mobile"
                            size="lg"
                            surface="background"
                            className="flex-1"
                          >
                            <SelectValue placeholder="Default Order">
                              {(val: string | null) => {
                                if (!val || val === "default")
                                  return "Default Order"
                                if (val === "title") return "Title"
                                const match = userColumns.find(
                                  (u) => u.key === val
                                )
                                return match ? `${match.username} %` : val
                              }}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent alignItemWithTrigger={false}>
                            <SelectItem value="default">
                              Default Order
                            </SelectItem>
                            <SelectItem value="title">Title</SelectItem>
                            {userColumns.map((col) => (
                              <SelectItem key={col.key} value={col.key}>
                                {col.username} %
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-lg"
                          disabled={sortField === "default"}
                          aria-label={
                            sortDir === "desc"
                              ? "Sort descending (switch to ascending)"
                              : "Sort ascending (switch to descending)"
                          }
                          onClick={() => {
                            if (sortField === "default") return
                            setSortDir((d) => (d === "asc" ? "desc" : "asc"))
                          }}
                        >
                          {sortDir === "desc" ? (
                            <IconArrowDown className="size-4" />
                          ) : (
                            <IconArrowUp className="size-4" />
                          )}
                        </Button>
                      </div>
                    </div>
                    <DrawerClose
                      render={
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full"
                        />
                      }
                    >
                      Done
                    </DrawerClose>
                  </div>
                </DrawerContent>
              </Drawer>

              {isFiltered && (
                <Button
                  id="matrix-reset-mobile"
                  variant="ghost-muted"
                  onClick={handleReset}
                >
                  Reset
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Desktop Toolbar */}
        <div className="hidden sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:gap-3">
          <div className="flex flex-wrap items-center gap-3">
            {/* Title search */}
            <div className="relative w-64">
              <Input
                id="matrix-search-desktop"
                ref={desktopSearchInputRef}
                type="text"
                placeholder="Search"
                aria-label="Search media"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPageIndex(0)
                }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setSearch("")
                    setPageIndex(0)
                  }
                }}
                surface="background"
                padding="search-kbd"
              />
              <IconSearch className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground" />
              {search ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-2xs"
                  onClick={() => {
                    setSearch("")
                    setPageIndex(0)
                    desktopSearchInputRef.current?.focus()
                  }}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-1.5 -translate-y-1/2"
                >
                  <IconX className="size-3.5" />
                </Button>
              ) : (
                <div className="pointer-events-none absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-0.5">
                  <KbdGroup>
                    <Kbd size="xs">Ctrl</Kbd>
                    <Kbd size="xs">K</Kbd>
                  </KbdGroup>
                </div>
              )}
            </div>

            {/* Media Type Tabs */}
            <Tabs
              value={mediaTypeFilter}
              onValueChange={(val) => {
                if (val === "movie" && statusFilter === "empty") {
                  setStatusFilter("all")
                }
                setMediaTypeFilter(val as "all" | "movie" | "tv")
                setPageIndex(0)
              }}
            >
              <TabsList>
                <TabsTrigger value="all" variant="compact">
                  All
                </TabsTrigger>
                <TabsTrigger value="movie" variant="compact">
                  <IconMovie className="size-3.5" />
                  Movie
                </TabsTrigger>
                <TabsTrigger value="tv" variant="compact">
                  <IconDeviceTv className="size-3.5" />
                  TV
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="flex flex-wrap items-center gap-2">
              {/* Requester Filter */}
              <Select
                value={requesterFilter}
                onValueChange={(val) => {
                  if (val) {
                    setRequesterFilter(val)
                    setPageIndex(0)
                  }
                }}
              >
                <SelectTrigger
                  id="matrix-requester-filter-desktop"
                  aria-label="Requester filter"
                  surface="background"
                  className="min-w-36"
                >
                  <div className="flex items-center gap-1.5 truncate">
                    <IconUser className="size-3.5 shrink-0 text-muted-foreground" />
                    <SelectValue placeholder="All Requesters">
                      {(val: string | null) =>
                        val === "all" || !val
                          ? "All Requesters"
                          : val === "unrequested"
                            ? "Unrequested"
                            : val
                      }
                    </SelectValue>
                  </div>
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  <SelectItem value="all">All Requesters</SelectItem>
                  {hasUnrequested && (
                    <SelectItem value="unrequested">Unrequested</SelectItem>
                  )}
                  {uniqueRequesters.map((u) => (
                    <SelectItem key={u} value={u}>
                      {u}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* Retention Status Filter */}
              <Select
                value={statusFilter}
                onValueChange={(val) => {
                  if (val) {
                    if (val === "empty" && mediaTypeFilter === "movie") {
                      setMediaTypeFilter("all")
                    }
                    setStatusFilter(val as "all" | ConflictStatus | "empty")
                    setPageIndex(0)
                  }
                }}
              >
                <SelectTrigger
                  id="matrix-status-filter-desktop"
                  aria-label="Status filter"
                  surface="background"
                  className="min-w-32"
                >
                  <div className="flex items-center gap-1.5 truncate">
                    <IconAlertTriangle className="size-3.5 shrink-0 text-muted-foreground" />
                    <SelectValue placeholder="All Statuses">
                      {(val: string | null) =>
                        val === "all" || !val
                          ? "All Statuses"
                          : val === "empty"
                            ? "Empty Series"
                            : val === "safe"
                              ? "Safe"
                              : val === "new"
                                ? "New"
                                : val === "conflict"
                                  ? "Conflict"
                                  : "Ghost"
                      }
                    </SelectValue>
                  </div>
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="safe">Safe</SelectItem>
                  <SelectItem value="new">New</SelectItem>
                  <SelectItem value="conflict">Conflict</SelectItem>
                  <SelectItem value="ghost">Ghost</SelectItem>
                  <SelectItem value="empty">Empty Series</SelectItem>
                </SelectContent>
              </Select>

              {/* Reset Button */}
              {isFiltered && (
                <Button
                  id="matrix-reset-desktop"
                  variant="ghost-muted"
                  onClick={handleReset}
                >
                  <IconX className="mr-1 size-3.5" />
                  Reset
                </Button>
              )}
            </div>
          </div>

          {/* Total Count and Refresh */}
          <div className="flex items-center gap-2">
            <div className="mr-1 font-mono text-xs text-muted-foreground">
              {filteredAndSortedItems.length} media items
            </div>
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    id="matrix-refresh-desktop"
                    variant="outline"
                    aria-disabled={isPending || isRefreshing}
                    aria-busy={isPending || isRefreshing}
                    onClick={() => {
                      if (!isPending && !isRefreshing) handleRefresh()
                    }}
                  >
                    <IconRefresh
                      className={cn(
                        "mr-1 size-3.5",
                        isRefreshing && "animate-spin"
                      )}
                    />
                    Refresh
                  </Button>
                }
              />
              <TooltipContent>
                <span className="flex items-center gap-1.5">
                  <span>Refresh audit data</span>
                  <KbdGroup>
                    <Kbd size="xs">Alt</Kbd>
                    <Kbd size="xs">R</Kbd>
                  </KbdGroup>
                </span>
              </TooltipContent>
            </Tooltip>
          </div>
        </div>
      </div>

      {/* 2D Matrix Table */}
      <div className="relative">
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-y-0 right-0 z-20 w-6 bg-linear-to-l from-background to-transparent transition-opacity duration-150 sm:hidden",
            matrixCanScrollRight ? "opacity-100" : "opacity-0"
          )}
        />
        <div
          ref={matrixScrollRef}
          onScroll={updateMatrixScrollFade}
          className="touch-pan-x overflow-x-auto border border-border"
        >
        <Table>
          <TableHeader>
            <TableRow variant="muted">
              {/* Sticky Left Requested Media Column */}
              <TableHead
                sticky="left-0"
                padding="compact"
                aria-sort={
                  sortField === "title"
                    ? sortDir === "asc"
                      ? "ascending"
                      : "descending"
                    : "none"
                }
                className="w-36 max-w-45 min-w-35 sm:w-auto sm:max-w-none sm:min-w-65"
              >
                <Button
                  type="button"
                  variant="sort"
                  onClick={handleTitleHeaderClick}
                  className="w-full justify-between text-left"
                >
                  <span>Media</span>
                  {sortField === "title" ? (
                    sortDir === "asc" ? (
                      <IconArrowUp className="size-3.5 shrink-0 text-primary" />
                    ) : (
                      <IconArrowDown className="size-3.5 shrink-0 text-primary" />
                    )
                  ) : (
                    <IconArrowsSort className="size-3.5 shrink-0 opacity-40" />
                  )}
                </Button>
              </TableHead>

              {/* Dynamic User Columns */}
              {userColumns.map((col) => (
                <TableHead
                  key={col.key}
                  bordered="left-muted"
                  padding="lg"
                  align="center"
                  aria-sort={
                    sortField === col.key
                      ? sortDir === "asc"
                        ? "ascending"
                        : "descending"
                      : "none"
                  }
                  className="min-w-18 sm:min-w-30"
                >
                  <Button
                    type="button"
                    variant="sort"
                    onClick={() => handleUserHeaderClick(col.key)}
                    aria-label={`Sort by ${col.username} progress`}
                    className="w-full flex-col"
                  >
                    <Avatar size="sm">
                      {col.avatarUrl && (
                        <AvatarImage src={col.avatarUrl} alt={col.username} />
                      )}
                      <AvatarFallback mono>
                        {getUserInitials(col.username)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex items-center gap-0.5 sm:gap-1">
                      <span
                        className="max-w-14 truncate sm:max-w-22.5"
                        title={col.username}
                      >
                        {col.username}
                      </span>
                      {sortField === col.key ? (
                        sortDir === "desc" ? (
                          <IconArrowDown className="size-3 shrink-0 text-primary" />
                        ) : (
                          <IconArrowUp className="size-3 shrink-0 text-primary" />
                        )
                      ) : (
                        <IconArrowsSort className="size-3 shrink-0 opacity-40" />
                      )}
                    </div>
                  </Button>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>

          <TableBody>
            {isRefreshing ? (
              Array.from({ length: 8 }).map((_, idx) => (
                <TableRow key={`refresh-skeleton-${idx}`}>
                  <TableCell
                    sticky="left-0"
                    padding="compact"
                    className="w-36 max-w-45 min-w-35 sm:w-auto sm:max-w-none sm:min-w-65"
                  >
                    <div className="flex items-center gap-1.5 sm:gap-2.5">
                      <Skeleton className="size-7 shrink-0 sm:size-9" />
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <Skeleton className="h-3.5 w-full sm:w-3/4" />
                        <Skeleton className="hidden h-2.5 w-1/2 sm:block" />
                      </div>
                    </div>
                  </TableCell>
                  {userColumns.map((col) => (
                    <TableCell
                      key={col.key}
                      bordered="left-muted"
                      padding="md"
                      align="center"
                    >
                      <Skeleton className="h-8 w-full" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : paginatedItems.length === 0 ? (
              <TableRow>
                <TableCell colSpan={1 + userColumns.length} padding="empty">
                  <div className="flex flex-col items-center justify-center gap-2 py-2">
                    <span className="text-muted-foreground">
                      {isFiltered
                        ? "No media matches the active filters."
                        : "No audited media found."}
                    </span>
                    {isFiltered && (
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={handleReset}
                      >
                        <IconX className="mr-1 size-3" />
                        Reset filters
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              paginatedItems.map((item) => {
                const posterSrc = buildPosterProxyUrl(item)

                return (
                  <TableRow
                    key={item.id}
                    interactive
                    onClick={() => setSelectedItem(item)}
                  >
                    {/* Sticky Requested Media Cell */}
                    <TableCell
                      sticky="left-0"
                      padding="compact"
                      className="w-36 max-w-45 min-w-35 sm:w-auto sm:max-w-none sm:min-w-65"
                    >
                      <div className="flex items-center gap-1.5 font-medium sm:gap-2.5">
                        <MatrixPosterThumb
                          src={posterSrc}
                          title={item.title}
                          mediaType={item.mediaType}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex min-w-0 items-center gap-1">
                            <Button
                              type="button"
                              variant="link"
                              size="inline"
                              onClick={(e) => {
                                e.stopPropagation()
                                setSelectedItem(item)
                              }}
                              aria-label={`Open details for ${item.title}`}
                              title={item.title}
                              className="min-w-0 shrink"
                            >
                              <span className="truncate">{item.title}</span>
                            </Button>
                            {item.year && (
                              <span className="hidden text-2xs text-muted-foreground sm:inline">
                                ({item.year})
                              </span>
                            )}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1">
                            {item.isWhitelisted && (
                              <Badge variant="primary-outline" size="xs">
                                Whitelisted
                              </Badge>
                            )}
                            {isEmptySeries(item) ? (
                              <Badge variant="special" size="xs" uppercase>
                                Empty
                              </Badge>
                            ) : (
                              <Badge
                                variant={
                                  item.conflictStatus === "safe"
                                    ? "success"
                                    : item.conflictStatus === "new"
                                      ? "info"
                                      : item.conflictStatus === "conflict"
                                        ? "warning"
                                        : "danger"
                                }
                                size="xs"
                                uppercase
                              >
                                {item.conflictStatus === "safe"
                                  ? "Safe"
                                  : item.conflictStatus === "new"
                                    ? "New"
                                    : item.conflictStatus === "conflict"
                                      ? "Conflict"
                                      : "Ghost"}
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>
                    </TableCell>

                    {/* User Progress Cells */}
                    {userColumns.map((col) => {
                      const { state, isRequester } = getUserCellState(item, col)
                      const progress = state?.progressPercent ?? 0
                      const status = state?.status ?? "unplayed"
                      const lastPlayed = state?.lastPlayedDate
                        ? new Date(state.lastPlayedDate).toLocaleDateString()
                        : "Never"
                      const playCount = state?.playCount ?? 0

                      return (
                        <TableCell
                          key={col.key}
                          bordered="left-muted"
                          padding="md"
                          align="center"
                          highlight={isRequester}
                        >
                          <Tooltip>
                            <TooltipTrigger
                              render={
                                <span
                                  aria-label={`${col.username}: ${status === "in_progress" ? "in progress" : status}, ${progress}%, last played ${lastPlayed}, ${playCount} plays`}
                                  className="block w-full"
                                />
                              }
                            >
                              <span
                                className={cn(
                                  "flex w-full flex-col items-center justify-center border p-1 text-2xs select-none",
                                  status === "completed"
                                    ? "border-status-success/40 bg-status-success/10 font-semibold text-status-success"
                                    : status === "in_progress"
                                      ? "border-status-warning/40 bg-status-warning/10 font-semibold text-status-warning"
                                      : "border-border bg-muted/10 text-muted-foreground",
                                  isRequester && "ring-1 ring-primary/60"
                                )}
                              >
                                  <span className="flex items-center gap-0.5 sm:gap-1">
                                    <span className="font-mono tabular-nums">
                                      {progress}%
                                    </span>
                                    {isRequester && (
                                      <span className="rounded-none bg-primary px-1 text-3xs font-bold text-primary-foreground">
                                        <span className="sm:hidden">R</span>
                                        <span className="hidden sm:inline">
                                          REQ
                                        </span>
                                      </span>
                                    )}
                                  </span>
                              </span>
                            </TooltipTrigger>
                            <TooltipContent>
                              <div className="text-xs">
                                <div className="font-semibold">
                                  {col.username}{" "}
                                  {isRequester ? "(Requester)" : ""}
                                </div>
                                <div>
                                  Status:{" "}
                                  {status === "in_progress"
                                    ? "in-prog"
                                    : status}{" "}
                                  ({progress}
                                  %)
                                </div>
                                <div>Last played: {lastPlayed}</div>
                                <div>Play count: {playCount}</div>
                              </div>
                            </TooltipContent>
                          </Tooltip>
                        </TableCell>
                      )
                    })}
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
        </div>
      </div>

      {/* Pagination Footer */}
      <div className="flex flex-col gap-2.5 px-1 py-2 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <div className="flex w-full items-center justify-between gap-4 sm:w-auto sm:justify-start">
          <div className="font-mono tabular-nums">
            Page {clampedPageIndex + 1} of {pageCount} (
            {formatItemCount(filteredAndSortedItems.length)})
          </div>
          <Select
            value={String(pageSize)}
            onValueChange={(val) => {
              if (val) {
                setPageSize(Number(val))
                setPageIndex(0)
              }
            }}
          >
            <SelectTrigger
              id="matrix-page-size-select"
              size="sm"
              surface="background"
              aria-label="Rows per page"
              className="w-24"
            >
              <SelectValue>{(val) => `${val} / page`}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="10">10 / page</SelectItem>
              <SelectItem value="25">25 / page</SelectItem>
              <SelectItem value="50">50 / page</SelectItem>
              <SelectItem value="100">100 / page</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center sm:gap-1.5">
          <Button
            id="matrix-prev-page"
            variant="outline"
            size="sm"
            className="w-full sm:w-auto"
            aria-disabled={clampedPageIndex === 0}
            onClick={() => {
              if (clampedPageIndex > 0)
                setPageIndex((p) => Math.max(0, p - 1))
            }}
          >
            <IconChevronLeft className="mr-0.5 size-3" /> Previous
          </Button>
          <Button
            id="matrix-next-page"
            variant="outline"
            size="sm"
            className="w-full sm:w-auto"
            aria-disabled={clampedPageIndex >= pageCount - 1}
            onClick={() => {
              if (clampedPageIndex < pageCount - 1) {
                setPageIndex((p) => Math.min(pageCount - 1, p + 1))
              }
            }}
          >
            Next <IconChevronRight className="ml-0.5 size-3" />
          </Button>
        </div>
      </div>

      {/* Shared Media Detail Sheet & Purge Dialog */}
      {(selectedItem || deleteCandidate) && (
        <MediaDetailSheet
          selectedItem={selectedItem}
          disableDelete={effectiveDisableDelete}
          onClose={() => setSelectedItem(null)}
          onItemUpdated={(itemId, updates) => {
            setData((prev) =>
              prev.map((i) => (i.id === itemId ? { ...i, ...updates } : i))
            )
            setSelectedItem((prev) =>
              prev && prev.id === itemId ? { ...prev, ...updates } : prev
            )
          }}
          onItemDeleted={({ item }) => {
            setData((prev) => prev.filter((i) => i.id !== item.id))
            setSelectedItem(null)
          }}
          deleteCandidate={deleteCandidate}
          onDeleteCandidateChange={setDeleteCandidate}
        />
      )}
    </div>
  )
}
