"use client"

import * as React from "react"
import { useSafeRouter } from "@/lib/hooks/use-safe-router"
import {
  flexRender,
  useTable,
  type ColumnFiltersState,
  type ColumnVisibilityState,
  type ExpandedState,
  type PaginationState,
  type SortingState,
} from "@tanstack/react-table"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Kbd, KbdGroup } from "@/components/ui/kbd"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useTableShortcuts } from "@/lib/hooks/use-table-shortcuts"
import { toast } from "@/components/ui/toast"
import {
  MediaDetailSheet,
  type DeleteTarget,
} from "@/components/media-detail-sheet"
import { auditTableFeatures, columns, type TableMeta } from "./columns"
import { toggleWhitelistAction, getSeriesEpisodesAction } from "@/lib/actions"
import { useAuditRefresh } from "@/lib/hooks/use-audit-refresh"
import {
  deriveRequesterOptions,
  formatItemCount,
  isDeleteDisabled,
  buildEpisodeSubRows,
  isEmptySeries,
} from "@/lib/utils"
import type { AuditMediaItem, ConflictStatus } from "@/types"
import { cn } from "cn"
import {
  IconChevronLeft,
  IconChevronRight,
  IconSearch,
  IconRefresh,
  IconMovie,
  IconDeviceTv,
  IconUser,
  IconPlayerPlay,
  IconBookmark,
  IconBookmarkOff,
  IconCheck,
  IconSparkles,
  IconAlertTriangle,
  IconGhost,
  IconDatabase,
  IconFilter,
} from "@tabler/icons-react"
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer"

export type StatusFilterOption = ConflictStatus | "empty"

export interface MetricCounts {
  total: number
  safe: number
  newCount: number
  conflict: number
  ghost: number
  emptySeries: number
}

export function computeMetricCounts(items: AuditMediaItem[]): MetricCounts {
  let safe = 0
  let newCount = 0
  let conflict = 0
  let ghost = 0
  let emptySeries = 0
  let total = 0
  for (const item of items) {
    if (isEmptySeries(item)) {
      emptySeries++
      continue
    }
    total++
    if (item.conflictStatus === "safe") safe++
    else if (item.conflictStatus === "new") newCount++
    else if (item.conflictStatus === "conflict") conflict++
    else if (item.conflictStatus === "ghost") ghost++
  }
  return { total, safe, newCount, conflict, ghost, emptySeries }
}

export function isSearchShortcut(e: {
  key: string
  ctrlKey?: boolean
  metaKey?: boolean
  altKey?: boolean
  targetTagName?: string
}): boolean {
  const tag = (e.targetTagName || "").toUpperCase()
  const isEditable = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT"
  if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "k") {
    return true
  }
  if (!isEditable && !e.ctrlKey && !e.metaKey && !e.altKey && e.key === "/") {
    return true
  }
  return false
}

export function resolveStatusCardClick(
  currentFilter: StatusFilterOption | "all" | undefined,
  clickedCard: StatusFilterOption | "all"
): StatusFilterOption | undefined {
  if (clickedCard === "all") return undefined
  return currentFilter === clickedCard ? undefined : clickedCard
}

interface DataTableProps {
  initialData: AuditMediaItem[]
  disableDelete?: boolean
}

export function DataTable({ initialData, disableDelete }: DataTableProps) {
  const effectiveDisableDelete = disableDelete ?? isDeleteDisabled()
  const router = useSafeRouter()

  const [data, setData] = React.useState<AuditMediaItem[]>(initialData)
  const [prevInitialData, setPrevInitialData] = React.useState(initialData)

  if (initialData !== prevInitialData) {
    setPrevInitialData(initialData)
    setData(initialData)
  }
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [currentStatusFilter, setCurrentStatusFilter] = React.useState<
    StatusFilterOption | "all"
  >("all")
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>(
    []
  )
  const [globalFilter, setGlobalFilter] = React.useState("")
  const [rowSelection, setRowSelection] = React.useState({})
  const [expanded, setExpanded] = React.useState<ExpandedState>({})
  const [pagination, setPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: 25,
  })
  const [loadingEpisodes, setLoadingEpisodes] = React.useState<
    Record<string, boolean>
  >({})
  const [columnVisibility, setColumnVisibility] =
    React.useState<ColumnVisibilityState>({
      mediaType: false,
      whitelisted: false,
    })
  const [selectedItem, setSelectedItem] = React.useState<AuditMediaItem | null>(
    null
  )
  const [deleteCandidate, setDeleteCandidate] =
    React.useState<DeleteTarget | null>(null)
  const [isPending, startTransition] = React.useTransition()

  const mobileSearchInputRef = React.useRef<HTMLInputElement>(null)
  const desktopSearchInputRef = React.useRef<HTMLInputElement>(null)
  const searchInputRef = React.useMemo<
    React.RefObject<HTMLInputElement | null>
  >(
    () => ({
      get current() {
        const desktop = desktopSearchInputRef.current
        if (desktop && desktop.offsetParent !== null) {
          return desktop
        }
        const mobile = mobileSearchInputRef.current
        if (mobile && mobile.offsetParent !== null) {
          return mobile
        }
        return desktop ?? mobile
      },
    }),
    []
  )
  const { isRefreshing, handleRefresh } = useAuditRefresh(startTransition)

  useTableShortcuts(searchInputRef, handleRefresh)

  const metricCounts = React.useMemo(() => computeMetricCounts(data), [data])

  const { uniqueRequesters, hasUnrequested } = React.useMemo(
    () => deriveRequesterOptions(data),
    [data]
  )

  const handleToggleWhitelist = (item: AuditMediaItem) => {
    startTransition(async () => {
      const res = await toggleWhitelistAction({
        id: item.id,
        tmdbId: item.tmdbId,
        title: item.title,
        mediaType: item.mediaType,
      })
      if (res.success) {
        setData((prev) =>
          prev.map((i) =>
            i.id === item.id
              ? { ...i, isWhitelisted: res.isWhitelisted as boolean }
              : i
          )
        )
        if (selectedItem?.id === item.id) {
          setSelectedItem((prev) =>
            prev
              ? { ...prev, isWhitelisted: res.isWhitelisted as boolean }
              : prev
          )
        }
        try {
          toast.add({
            title: res.isWhitelisted
              ? "Media Whitelisted"
              : "Removed from Whitelist",
            description: item.title,
            type: "success",
          })
        } catch {}
      } else {
        try {
          toast.add({
            title: "Whitelist Update Failed",
            type: "error",
          })
        } catch {}
      }
    })
  }

  const handleDelete = (
    item: AuditMediaItem,
    target: "all" | "single_episode" = "all",
    episodeFileId?: number
  ) => {
    if (effectiveDisableDelete) return
    setDeleteCandidate({ item, target, episodeFileId })
  }

  const handleToggleExpand = async (item: AuditMediaItem) => {
    if (
      item.mediaType !== "tv" ||
      !item.jellyfinItemId ||
      (item.subRows && item.subRows.length > 0)
    ) {
      return
    }

    setLoadingEpisodes((prev) => ({ ...prev, [item.id]: true }))
    try {
      const res = await getSeriesEpisodesAction(
        item.jellyfinItemId,
        item.tmdbId,
        item.requester.matchedJellyfinUserId,
        item.householdStates,
        item.requester.username
      )

      if (res.success && res.episodes) {
        const {
          subRows: episodeSubRows,
          seriesDaysSinceLastPlayed,
          requesterLastPlayedDate,
          householdLastPlayedDates,
        } = buildEpisodeSubRows(item, res.episodes)

        setData((prev) =>
          prev.map((i) =>
            i.id === item.id
              ? {
                  ...i,
                  episodes: res.episodes,
                  subRows: episodeSubRows,
                  daysSinceLastPlayed: seriesDaysSinceLastPlayed,
                  requesterState: {
                    ...i.requesterState,
                    lastPlayedDate:
                      requesterLastPlayedDate ||
                      i.requesterState.lastPlayedDate,
                  },
                  householdStates: i.householdStates.map((h) => ({
                    ...h,
                    lastPlayedDate:
                      householdLastPlayedDates.get(h.userId) ||
                      h.lastPlayedDate,
                  })),
                }
              : i
          )
        )
      }
    } finally {
      setLoadingEpisodes((prev) => ({ ...prev, [item.id]: false }))
    }
  }

  const filteredData = React.useMemo(() => {
    if (currentStatusFilter === "empty") {
      return data.filter(isEmptySeries)
    }
    const active = data.filter((item) => !isEmptySeries(item))
    if (currentStatusFilter === "all") {
      return active
    }
    return active.filter((item) => item.conflictStatus === currentStatusFilter)
  }, [data, currentStatusFilter])

  const table = useTable({
    features: auditTableFeatures,
    data: filteredData,
    columns,
    state: {
      sorting,
      columnFilters,
      globalFilter,
      rowSelection,
      columnVisibility,
      expanded,
      pagination,
    },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onGlobalFilterChange: setGlobalFilter,
    onRowSelectionChange: setRowSelection,
    onColumnVisibilityChange: setColumnVisibility,
    onExpandedChange: setExpanded,
    onPaginationChange: setPagination,
    autoResetPageIndex: false,
    autoResetExpanded: false,
    getRowCanExpand: (row) =>
      row.depth === 0 && row.original.mediaType === "tv",
    getSubRows: (row) => row.subRows,
    paginateExpandedRows: false,
    meta: {
      onToggleWhitelist: handleToggleWhitelist,
      onDelete: handleDelete,
      onSelectRow: setSelectedItem,
      onToggleExpand: handleToggleExpand,
      loadingEpisodes,
      isPending,
      disableDelete: effectiveDisableDelete,
    } satisfies TableMeta,
  })

  const currentTypeFilter =
    (table.getColumn("mediaType")?.getFilterValue() as string) || "all"
  const currentRequesterFilter =
    (table.getColumn("requester")?.getFilterValue() as string) || "all"
  const currentWatchStateFilter =
    (table.getColumn("progress")?.getFilterValue() as string) || "all"
  const currentWhitelistFilter =
    (table.getColumn("whitelisted")?.getFilterValue() as string) || "all"

  const handleCardClick = (card: StatusFilterOption | "all") => {
    const nextFilter = resolveStatusCardClick(currentStatusFilter, card)
    if (nextFilter === "empty" && currentTypeFilter === "movie") {
      table.getColumn("mediaType")?.setFilterValue(undefined)
    }
    setCurrentStatusFilter(nextFilter ?? "all")
    table.setPageIndex(0)
  }

  const isFiltered =
    globalFilter !== "" ||
    currentStatusFilter !== "all" ||
    currentTypeFilter !== "all" ||
    currentRequesterFilter !== "all" ||
    currentWatchStateFilter !== "all" ||
    currentWhitelistFilter !== "all"

  const activeFilterCount =
    (currentStatusFilter !== "all" ? 1 : 0) +
    (currentTypeFilter !== "all" ? 1 : 0) +
    (currentRequesterFilter !== "all" ? 1 : 0) +
    (currentWatchStateFilter !== "all" ? 1 : 0) +
    (currentWhitelistFilter !== "all" ? 1 : 0)

  const handleResetFilters = () => {
    setGlobalFilter("")
    setCurrentStatusFilter("all")
    table.resetColumnFilters()
    table.setPageIndex(0)
    searchInputRef.current?.focus()
  }

  return (
    <div className="space-y-4">
      {/* Metric Summary Cards */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
        <button
          id="stat-filter-total"
          type="button"
          aria-pressed={currentStatusFilter === "all"}
          onClick={() => handleCardClick("all")}
          className="w-full cursor-pointer text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
        >
          <Card
            variant="stat"
            tone="default"
            active={currentStatusFilter === "all"}
          >
            <CardHeader variant="stat">
              <CardTitle variant="stat" tone="muted">
                Total Audited
              </CardTitle>
              <IconDatabase className="size-3.5 text-muted-foreground" />
            </CardHeader>
            <CardContent variant="stat">
              <span className="font-mono text-2xl font-bold">
                {metricCounts.total}
              </span>
            </CardContent>
          </Card>
        </button>

        <button
          id="stat-filter-safe"
          type="button"
          aria-pressed={currentStatusFilter === "safe"}
          onClick={() => handleCardClick("safe")}
          className="w-full cursor-pointer text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
        >
          <Card
            variant="stat"
            tone="success"
            active={currentStatusFilter === "safe"}
          >
            <CardHeader variant="stat">
              <CardTitle variant="stat" tone="success">
                Safe to Purge
              </CardTitle>
              <IconCheck className="size-3.5 text-status-success" />
            </CardHeader>
            <CardContent variant="stat">
              <span className="font-mono text-2xl font-bold text-status-success">
                {metricCounts.safe}
              </span>
            </CardContent>
          </Card>
        </button>

        <button
          id="stat-filter-new"
          type="button"
          aria-pressed={currentStatusFilter === "new"}
          onClick={() => handleCardClick("new")}
          className="w-full cursor-pointer text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
        >
          <Card
            variant="stat"
            tone="info"
            active={currentStatusFilter === "new"}
          >
            <CardHeader variant="stat">
              <CardTitle variant="stat" tone="info">
                New / Unwatched
              </CardTitle>
              <IconSparkles className="size-3.5 text-status-info" />
            </CardHeader>
            <CardContent variant="stat">
              <span className="font-mono text-2xl font-bold text-status-info">
                {metricCounts.newCount}
              </span>
            </CardContent>
          </Card>
        </button>

        <button
          id="stat-filter-conflict"
          type="button"
          aria-pressed={currentStatusFilter === "conflict"}
          onClick={() => handleCardClick("conflict")}
          className="w-full cursor-pointer text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
        >
          <Card
            variant="stat"
            tone="warning"
            active={currentStatusFilter === "conflict"}
          >
            <CardHeader variant="stat">
              <CardTitle variant="stat" tone="warning">
                Active Conflicts
              </CardTitle>
              <IconAlertTriangle className="size-3.5 text-status-warning" />
            </CardHeader>
            <CardContent variant="stat">
              <span className="font-mono text-2xl font-bold text-status-warning">
                {metricCounts.conflict}
              </span>
            </CardContent>
          </Card>
        </button>

        <button
          id="stat-filter-ghost"
          type="button"
          aria-pressed={currentStatusFilter === "ghost"}
          onClick={() => handleCardClick("ghost")}
          className="w-full cursor-pointer text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
        >
          <Card
            variant="stat"
            tone="danger"
            active={currentStatusFilter === "ghost"}
          >
            <CardHeader variant="stat">
              <CardTitle variant="stat" tone="danger">
                Ghost Requests
              </CardTitle>
              <IconGhost className="size-3.5 text-status-danger" />
            </CardHeader>
            <CardContent variant="stat">
              <span className="font-mono text-2xl font-bold text-status-danger">
                {metricCounts.ghost}
              </span>
            </CardContent>
          </Card>
        </button>

        <button
          id="stat-filter-empty"
          type="button"
          aria-pressed={currentStatusFilter === "empty"}
          onClick={() => handleCardClick("empty")}
          className="w-full cursor-pointer text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
        >
          <Card
            variant="stat"
            tone="special"
            active={currentStatusFilter === "empty"}
          >
            <CardHeader variant="stat">
              <CardTitle variant="stat" tone="special">
                Empty Series
              </CardTitle>
              <IconDeviceTv className="size-3.5 text-status-special" />
            </CardHeader>
            <CardContent variant="stat">
              <span className="font-mono text-2xl font-bold text-status-special">
                {metricCounts.emptySeries}
              </span>
            </CardContent>
          </Card>
        </button>
      </div>

      <Separator />

      {/* Search & Faceted Filter Controls */}
      <div className="border border-border bg-muted/20 p-2.5 sm:p-3">
        {/* Mobile Toolbar */}
        <div className="flex flex-col gap-2 sm:hidden">
          {/* Row 1: Search + Refresh */}
          <div className="flex items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <Input
                id="audit-search-mobile"
                ref={mobileSearchInputRef}
                type="text"
                placeholder="Search"
                aria-label="Search media"
                value={globalFilter ?? ""}
                onChange={(e) => setGlobalFilter(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setGlobalFilter("")
                  }
                }}
                surface="background"
                padding="search"
              />
              <IconSearch className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground" />
              {globalFilter && (
                <button
                  type="button"
                  onClick={() => {
                    setGlobalFilter("")
                    mobileSearchInputRef.current?.focus()
                  }}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2 -translate-y-1/2 text-xs text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
                >
                  <Kbd size="xs">Esc</Kbd>
                </button>
              )}
            </div>

            <Button
              id="audit-refresh-mobile"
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
              value={currentTypeFilter}
              onValueChange={(val) => {
                if (val === "movie" && currentStatusFilter === "empty") {
                  setCurrentStatusFilter("all")
                }
                table
                  .getColumn("mediaType")
                  ?.setFilterValue(val === "all" ? undefined : val)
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
                      id="audit-filters-drawer-trigger"
                      variant={isFiltered ? "default" : "outline"}
                    >
                      <IconFilter className="size-3.5" />
                      <span>Filters</span>
                      {activeFilterCount > 0 && (
                        <span className="flex size-4 items-center justify-center rounded-full bg-background text-3xs font-bold text-foreground">
                          {activeFilterCount}
                        </span>
                      )}
                    </Button>
                  }
                />
                <DrawerContent>
                  <DrawerHeader className="mb-2 text-left">
                    <DrawerTitle>Filter Audit Queue</DrawerTitle>
                  </DrawerHeader>

                  <div className="space-y-3.5 px-4 pb-4">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="audit-filter-requester-mobile"
                        className="text-xs font-medium text-muted-foreground"
                      >
                        Requester
                      </label>
                      <Select
                        value={currentRequesterFilter}
                        onValueChange={(val) => {
                          table
                            .getColumn("requester")
                            ?.setFilterValue(
                              !val || val === "all" ? undefined : val
                            )
                        }}
                      >
                        <SelectTrigger
                          id="audit-filter-requester-mobile"
                          size="lg"
                          surface="background"
                          className="w-full"
                        >
                          <div className="flex items-center gap-1.5 truncate">
                            <IconUser className="size-3.5 shrink-0 text-muted-foreground" />
                            <SelectValue placeholder="All Requesters">
                              {(val) =>
                                !val || val === "all"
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
                          {uniqueRequesters.map((user) => (
                            <SelectItem key={user} value={user}>
                              {user}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="audit-filter-watch-state-mobile"
                        className="text-xs font-medium text-muted-foreground"
                      >
                        Watch State
                      </label>
                      <Select
                        value={currentWatchStateFilter}
                        onValueChange={(val) => {
                          table
                            .getColumn("progress")
                            ?.setFilterValue(
                              !val || val === "all" ? undefined : val
                            )
                        }}
                      >
                        <SelectTrigger
                          id="audit-filter-watch-state-mobile"
                          size="lg"
                          surface="background"
                          className="w-full"
                        >
                          <div className="flex items-center gap-1.5 truncate">
                            <IconPlayerPlay className="size-3.5 shrink-0 text-muted-foreground" />
                            <SelectValue placeholder="All Watch States">
                              {(val) =>
                                val === "completed"
                                  ? "Completed"
                                  : val === "in_progress"
                                    ? "In Progress"
                                    : val === "unplayed"
                                      ? "Unplayed"
                                      : "All Watch States"
                              }
                            </SelectValue>
                          </div>
                        </SelectTrigger>
                        <SelectContent alignItemWithTrigger={false}>
                          <SelectItem value="all">All Watch States</SelectItem>
                          <SelectItem value="completed">Completed</SelectItem>
                          <SelectItem value="in_progress">
                            In Progress
                          </SelectItem>
                          <SelectItem value="unplayed">Unplayed</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="audit-filter-whitelist-mobile"
                        className="text-xs font-medium text-muted-foreground"
                      >
                        Whitelist Protection
                      </label>
                      <Select
                        value={currentWhitelistFilter}
                        onValueChange={(val) => {
                          table
                            .getColumn("whitelisted")
                            ?.setFilterValue(
                              !val || val === "all" ? undefined : val
                            )
                        }}
                      >
                        <SelectTrigger
                          id="audit-filter-whitelist-mobile"
                          size="lg"
                          surface="background"
                          className="w-full"
                        >
                          <div className="flex items-center gap-1.5 truncate">
                            <IconBookmark className="size-3.5 shrink-0 text-muted-foreground" />
                            <SelectValue placeholder="All Items">
                              {(val) =>
                                val === "whitelisted"
                                  ? "Whitelisted"
                                  : val === "unprotected"
                                    ? "Unprotected"
                                    : "All Items"
                              }
                            </SelectValue>
                          </div>
                        </SelectTrigger>
                        <SelectContent alignItemWithTrigger={false}>
                          <SelectItem value="all">All Items</SelectItem>
                          <SelectItem value="whitelisted">
                            Whitelisted
                          </SelectItem>
                          <SelectItem value="unprotected">
                            Unprotected
                          </SelectItem>
                        </SelectContent>
                      </Select>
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
                  id="audit-filters-reset-mobile"
                  variant="ghost-muted"
                  onClick={handleResetFilters}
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
            <div className="relative w-64">
              <Input
                id="audit-search-desktop"
                ref={desktopSearchInputRef}
                type="text"
                placeholder="Search"
                aria-label="Search media"
                value={globalFilter ?? ""}
                onChange={(e) => setGlobalFilter(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setGlobalFilter("")
                  }
                }}
                surface="background"
                padding="search-kbd"
              />
              <IconSearch className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground" />
              <div className="pointer-events-none absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-0.5">
                {globalFilter ? (
                  <Kbd size="xs">Esc</Kbd>
                ) : (
                  <KbdGroup>
                    <Kbd size="xs">Ctrl</Kbd>
                    <Kbd size="xs">K</Kbd>
                  </KbdGroup>
                )}
              </div>
            </div>

            <Tabs
              value={currentTypeFilter}
              onValueChange={(val) => {
                if (val === "movie" && currentStatusFilter === "empty") {
                  setCurrentStatusFilter("all")
                }
                table
                  .getColumn("mediaType")
                  ?.setFilterValue(val === "all" ? undefined : val)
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
              <Select
                value={currentRequesterFilter}
                onValueChange={(val) => {
                  table
                    .getColumn("requester")
                    ?.setFilterValue(!val || val === "all" ? undefined : val)
                }}
              >
                <SelectTrigger
                  id="audit-filter-requester-desktop"
                  aria-label="Requester filter"
                  surface="background"
                  className="min-w-36"
                >
                  <div className="flex items-center gap-1.5 truncate">
                    <IconUser className="size-3.5 shrink-0 text-muted-foreground" />
                    <SelectValue placeholder="All Requesters">
                      {(val) =>
                        !val || val === "all"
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
                  {uniqueRequesters.map((user) => (
                    <SelectItem key={user} value={user}>
                      {user}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={currentWatchStateFilter}
                onValueChange={(val) => {
                  table
                    .getColumn("progress")
                    ?.setFilterValue(!val || val === "all" ? undefined : val)
                }}
              >
                <SelectTrigger
                  id="audit-filter-watch-state-desktop"
                  aria-label="Watch state filter"
                  surface="background"
                  className="min-w-36"
                >
                  <div className="flex items-center gap-1.5 truncate">
                    <IconPlayerPlay className="size-3.5 shrink-0 text-muted-foreground" />
                    <SelectValue placeholder="All Watch States">
                      {(val) =>
                        val === "completed"
                          ? "Completed"
                          : val === "in_progress"
                            ? "In Progress"
                            : val === "unplayed"
                              ? "Unplayed"
                              : "All Watch States"
                      }
                    </SelectValue>
                  </div>
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  <SelectItem value="all">All Watch States</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="in_progress">In Progress</SelectItem>
                  <SelectItem value="unplayed">Unplayed</SelectItem>
                </SelectContent>
              </Select>

              <Select
                value={currentWhitelistFilter}
                onValueChange={(val) => {
                  table
                    .getColumn("whitelisted")
                    ?.setFilterValue(!val || val === "all" ? undefined : val)
                }}
              >
                <SelectTrigger
                  id="audit-filter-whitelist-desktop"
                  aria-label="Whitelist filter"
                  surface="background"
                  className="min-w-32"
                >
                  <div className="flex items-center gap-1.5 truncate">
                    <IconBookmark className="size-3.5 shrink-0 text-muted-foreground" />
                    <SelectValue placeholder="All Items">
                      {(val) =>
                        val === "whitelisted"
                          ? "Whitelisted"
                          : val === "unprotected"
                            ? "Unprotected"
                            : "All Items"
                      }
                    </SelectValue>
                  </div>
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  <SelectItem value="all">All Items</SelectItem>
                  <SelectItem value="whitelisted">Whitelisted</SelectItem>
                  <SelectItem value="unprotected">Unprotected</SelectItem>
                </SelectContent>
              </Select>

              {isFiltered && (
                <Button
                  id="audit-filters-reset-desktop"
                  variant="ghost-muted"
                  size="xs"
                  onClick={handleResetFilters}
                >
                  Reset
                </Button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {table.getFilteredSelectedRowModel().rows.length > 0 && (
              <>
                <Badge variant="secondary" mono>
                  {table.getFilteredSelectedRowModel().rows.length} selected
                </Badge>
                {([true, false] as const).map((want) => (
                  <Button
                    key={String(want)}
                    variant="outline"
                    aria-disabled={isPending}
                    aria-busy={isPending}
                    onClick={() => {
                      if (isPending) return
                      table
                        .getFilteredSelectedRowModel()
                        .rows.filter(
                          (r) =>
                            r.depth === 0 && !!r.original.isWhitelisted !== want
                        )
                        .forEach((r) => handleToggleWhitelist(r.original))
                      table.resetRowSelection()
                      searchInputRef.current?.focus()
                    }}
                  >
                    {want ? (
                      <IconBookmark className="size-3.5 text-status-warning" />
                    ) : (
                      <IconBookmarkOff className="size-3.5" />
                    )}
                    {want ? "Whitelist" : "Unwhitelist"}
                  </Button>
                ))}
              </>
            )}
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    id="audit-refresh-desktop"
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

      {/* TanStack Data Table */}
      <div className="border border-border">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead
                    key={header.id}
                    className={header.column.columnDef.meta?.className}
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext()
                        )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {isRefreshing ? (
              Array.from({ length: 8 }).map((_, idx) => (
                <TableRow key={`refresh-skeleton-${idx}`}>
                  {table.getVisibleFlatColumns().map((col, colIdx) => (
                    <TableCell
                      key={col.id || colIdx}
                      className={col.columnDef.meta?.className}
                    >
                      {col.id === "select" ? (
                        <div className="flex size-full items-center justify-center p-2">
                          <Skeleton className="size-4" />
                        </div>
                      ) : (
                        <Skeleton className="h-4 w-full" />
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : table.getRowModel().rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columns.length} padding="empty">
                  No matching media.
                </TableCell>
              </TableRow>
            ) : (
              table.getRowModel().rows.map((row) => (
                <React.Fragment key={row.id}>
                  <TableRow
                    data-state={row.getIsSelected() && "selected"}
                    data-subrow={row.depth > 0 ? "true" : undefined}
                    interactive
                    variant={row.depth > 0 ? "subrow" : "default"}
                    onClick={() => setSelectedItem(row.original)}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TableCell
                        key={cell.id}
                        className={cell.column.columnDef.meta?.className}
                      >
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext()
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                  {loadingEpisodes[row.original.id] &&
                    Array.from({ length: 3 }).map((_, subIdx) => (
                      <TableRow
                        key={`loading-subrow-${row.id}-${subIdx}`}
                        variant="subrow"
                      >
                        {row.getVisibleCells().map((cell) => (
                          <TableCell
                            key={cell.id}
                            className={cell.column.columnDef.meta?.className}
                          >
                            <Skeleton className="h-4 w-3/4" />
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                </React.Fragment>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-xs text-muted-foreground">
        <div className="flex items-center gap-4">
          <div className="font-mono tabular-nums">
            Page {table.state.pagination.pageIndex + 1} of{" "}
            {Math.max(1, table.getPageCount())} (
            {formatItemCount(table.getFilteredRowModel().rows.length)})
          </div>
          <Select
            value={String(table.state.pagination.pageSize)}
            onValueChange={(val) => {
              table.setPageSize(Number(val))
            }}
          >
            <SelectTrigger
              id="audit-page-size"
              size="sm"
              surface="background"
              aria-label="Rows per page"
              className="w-24"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="10">10 / page</SelectItem>
              <SelectItem value="25">25 / page</SelectItem>
              <SelectItem value="50">50 / page</SelectItem>
              <SelectItem value="100">100 / page</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            id="audit-pagination-prev"
            variant="outline"
            size="xs"
            aria-disabled={!table.getCanPreviousPage()}
            onClick={() => {
              if (table.getCanPreviousPage()) table.previousPage()
            }}
          >
            <IconChevronLeft className="mr-0.5 size-3" /> Previous
          </Button>
          <Button
            id="audit-pagination-next"
            variant="outline"
            size="xs"
            aria-disabled={!table.getCanNextPage()}
            onClick={() => {
              if (table.getCanNextPage()) table.nextPage()
            }}
          >
            Next <IconChevronRight className="ml-0.5 size-3" />
          </Button>
        </div>
      </div>

      {/* Shared Media Detail Sheet & Purge Dialog */}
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
        onItemDeleted={({ item, target, episodeFileId }) => {
          if (target === "single_episode" && episodeFileId) {
            setData((prev) =>
              prev.map((i) =>
                i.id === item.id || i.tmdbId === item.tmdbId
                  ? {
                      ...i,
                      subRows: i.subRows?.filter((sub) => sub.id !== item.id),
                    }
                  : i
              )
            )
          } else {
            setData((prev) => prev.filter((i) => i.id !== item.id))
          }
          setSelectedItem(null)
        }}
        deleteCandidate={deleteCandidate}
        onDeleteCandidateChange={setDeleteCandidate}
      />
    </div>
  )
}
