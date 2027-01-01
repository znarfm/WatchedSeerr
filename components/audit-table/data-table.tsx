"use client"

import * as React from "react"
import dynamic from "next/dynamic"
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
import { Checkbox } from "@/components/ui/checkbox"
import { Progress } from "@/components/ui/progress"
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
import { useMediaQuery } from "@/lib/hooks/use-media-query"
import { toast } from "@/components/ui/toast"
import type { DeleteTarget } from "@/components/media-detail-sheet"

const MediaDetailSheet = dynamic(() =>
  import("@/components/media-detail-sheet").then((m) => m.MediaDetailSheet)
)
import {
  auditTableFeatures,
  AuditPosterThumb,
  columns,
  type TableMeta,
} from "./columns"
import { toggleWhitelistAction, getSeriesEpisodesAction } from "@/lib/actions"
import { useAuditRefresh } from "@/lib/hooks/use-audit-refresh"
import {
  buildPosterProxyUrl,
  deriveRequesterOptions,
  formatItemCount,
  formatMediaSize,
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
  IconBookmarkFilled,
  IconBookmarkOff,
  IconCheck,
  IconSparkles,
  IconAlertTriangle,
  IconGhost,
  IconDatabase,
  IconFilter,
  IconX,
  IconTrash,
  IconClock,
  IconArrowUp,
  IconArrowDown,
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

export interface MetricSizes {
  totalBytes: number
  safeBytes: number
  newBytes: number
  conflictBytes: number
  ghostBytes: number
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

export function computeMetricSizes(items: AuditMediaItem[]): MetricSizes {
  let totalBytes = 0
  let safeBytes = 0
  let newBytes = 0
  let conflictBytes = 0
  let ghostBytes = 0
  for (const item of items) {
    if (isEmptySeries(item)) continue
    const bytes = item.sizeBytes ?? 0
    totalBytes += bytes
    if (item.conflictStatus === "safe") safeBytes += bytes
    else if (item.conflictStatus === "new") newBytes += bytes
    else if (item.conflictStatus === "conflict") conflictBytes += bytes
    else if (item.conflictStatus === "ghost") ghostBytes += bytes
  }
  return { totalBytes, safeBytes, newBytes, conflictBytes, ghostBytes }
}

function computeMetrics(items: AuditMediaItem[]): {
  counts: MetricCounts
  sizes: MetricSizes
} {
  let safe = 0
  let newCount = 0
  let conflict = 0
  let ghost = 0
  let emptySeries = 0
  let total = 0
  let totalBytes = 0
  let safeBytes = 0
  let newBytes = 0
  let conflictBytes = 0
  let ghostBytes = 0
  for (const item of items) {
    if (isEmptySeries(item)) {
      emptySeries++
      continue
    }
    const bytes = item.sizeBytes ?? 0
    total++
    totalBytes += bytes
    if (item.conflictStatus === "safe") {
      safe++
      safeBytes += bytes
    } else if (item.conflictStatus === "new") {
      newCount++
      newBytes += bytes
    } else if (item.conflictStatus === "conflict") {
      conflict++
      conflictBytes += bytes
    } else if (item.conflictStatus === "ghost") {
      ghost++
      ghostBytes += bytes
    }
  }
  return {
    counts: { total, safe, newCount, conflict, ghost, emptySeries },
    sizes: { totalBytes, safeBytes, newBytes, conflictBytes, ghostBytes },
  }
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

interface AuditSearchParams {
  q?: string
  status?: string
  type?: string
  requester?: string
  whitelisted?: string
  sort?: string
  dir?: string
  page?: string
}

interface DataTableProps {
  initialData: AuditMediaItem[]
  disableDelete?: boolean
  initialSearchParams?: AuditSearchParams
}

function parseInitialStatusFilter(
  status?: string
): StatusFilterOption | "all" {
  if (
    status === "safe" ||
    status === "new" ||
    status === "conflict" ||
    status === "ghost" ||
    status === "empty"
  ) {
    return status
  }
  return "all"
}

function parseInitialColumnFilters(
  params?: AuditSearchParams
): ColumnFiltersState {
  if (!params) return []
  const next: ColumnFiltersState = []
  if (params.type === "movie" || params.type === "tv") {
    next.push({ id: "mediaType", value: params.type })
  }
  if (params.requester) {
    next.push({ id: "requester", value: params.requester })
  }
  if (params.whitelisted === "whitelisted" || params.whitelisted === "unprotected") {
    next.push({ id: "whitelisted", value: params.whitelisted })
  }
  return next
}

export function DataTable({
  initialData,
  disableDelete,
  initialSearchParams,
}: DataTableProps) {
  const effectiveDisableDelete = disableDelete ?? isDeleteDisabled()

  const [data, setData] = React.useState<AuditMediaItem[]>(initialData)
  const [prevInitialData, setPrevInitialData] = React.useState(initialData)

  if (initialData !== prevInitialData) {
    setPrevInitialData(initialData)
    setData(initialData)
  }
  const [sorting, setSorting] = React.useState<SortingState>(() =>
    initialSearchParams?.sort
      ? [
          {
            id: initialSearchParams.sort,
            desc: initialSearchParams.dir === "desc",
          },
        ]
      : []
  )
  const [currentStatusFilter, setCurrentStatusFilter] = React.useState<
    StatusFilterOption | "all"
  >(() => parseInitialStatusFilter(initialSearchParams?.status))
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>(
    () => parseInitialColumnFilters(initialSearchParams)
  )
  const [globalFilter, setGlobalFilter] = React.useState(
    () => initialSearchParams?.q ?? ""
  )
  const [rowSelection, setRowSelection] = React.useState({})
  const [expanded, setExpanded] = React.useState<ExpandedState>({})
  const [pagination, setPagination] = React.useState<PaginationState>(() => {
    const parsed = initialSearchParams?.page
      ? Number.parseInt(initialSearchParams.page, 10)
      : NaN
    return {
      pageIndex: !Number.isNaN(parsed) && parsed >= 1 ? parsed - 1 : 0,
      pageSize: 25,
    }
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

  React.useEffect(() => {
    if (typeof window === "undefined") return
    const params = new URLSearchParams()
    if (globalFilter.trim()) params.set("q", globalFilter.trim())
    if (currentStatusFilter !== "all")
      params.set("status", currentStatusFilter)
    for (const f of columnFilters) {
      if (f.id === "mediaType" && f.value) params.set("type", String(f.value))
      if (f.id === "requester" && f.value)
        params.set("requester", String(f.value))
      if (f.id === "whitelisted" && f.value)
        params.set("whitelisted", String(f.value))
    }
    if (sorting.length > 0) {
      params.set("sort", sorting[0].id)
      params.set("dir", sorting[0].desc ? "desc" : "asc")
    }
    if (pagination.pageIndex > 0)
      params.set("page", String(pagination.pageIndex + 1))
    const qs = params.toString()
    const nextUrl = qs
      ? `${window.location.pathname}?${qs}`
      : window.location.pathname
    window.history.replaceState(null, "", nextUrl)
  }, [
    globalFilter,
    currentStatusFilter,
    columnFilters,
    sorting,
    pagination.pageIndex,
  ])

  const { counts: metricCounts, sizes: metricSizes } = React.useMemo(
    () => computeMetrics(data),
    [data]
  )
  const isDesktop = useMediaQuery("(min-width: 640px)", true)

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
        const errVal =
          "error" in res && res.error
            ? typeof res.error === "string"
              ? res.error
              : JSON.stringify(res.error)
            : undefined
        try {
          toast.add({
            title: "Whitelist Update Failed",
            description: errVal,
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
    if (target === "all" && item.isWhitelisted) return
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
      } else {
        try {
          toast.add({
            title: "Failed to Load Episodes",
            description:
              "error" in res && typeof res.error === "string"
                ? res.error
                : `Could not load episodes for ${item.title}.`,
            type: "error",
          })
        } catch {}
        setExpanded((prev) => {
          if (typeof prev !== "object" || prev === null) return prev
          const next = { ...prev }
          delete next[item.id]
          return next
        })
      }
    } catch (err: unknown) {
      try {
        toast.add({
          title: "Failed to Load Episodes",
          description:
            err instanceof Error
              ? err.message
              : `Could not load episodes for ${item.title}.`,
          type: "error",
        })
      } catch {}
      setExpanded((prev) => {
        if (typeof prev !== "object" || prev === null) return prev
        const next = { ...prev }
        delete next[item.id]
        return next
      })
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

  const rowModel = table.getRowModel()

  const currentTypeFilter =
    (table.getColumn("mediaType")?.getFilterValue() as string) || "all"
  const currentRequesterFilter =
    (table.getColumn("requester")?.getFilterValue() as string) || "all"
  const currentWatchStateFilter =
    (table.getColumn("progress")?.getFilterValue() as string) || "all"
  const currentWhitelistFilter =
    (table.getColumn("whitelisted")?.getFilterValue() as string) || "all"

  const handleSearchChange = (value: string) => {
    setGlobalFilter(value)
    setPagination((prev) =>
      prev.pageIndex === 0 ? prev : { ...prev, pageIndex: 0 }
    )
  }

  const handleColumnFilterChange = (
    columnId: string,
    value: string | undefined
  ) => {
    table.getColumn(columnId)?.setFilterValue(value)
    setPagination((prev) =>
      prev.pageIndex === 0 ? prev : { ...prev, pageIndex: 0 }
    )
  }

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

  const metricsScrollRef = React.useRef<HTMLDivElement>(null)
  const [metricsFade, setMetricsFade] = React.useState({
    left: false,
    right: true,
  })

  const updateMetricsFade = React.useCallback(() => {
    const el = metricsScrollRef.current
    if (!el) return
    const left = el.scrollLeft > 4
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4
    setMetricsFade((prev) =>
      prev.left === left && prev.right === right ? prev : { left, right }
    )
  }, [])

  React.useEffect(() => {
    updateMetricsFade()
    window.addEventListener("resize", updateMetricsFade)
    return () => window.removeEventListener("resize", updateMetricsFade)
  }, [updateMetricsFade])

  return (
    <div className="space-y-4">
      {/* Metric Summary Cards */}
      <div className="relative">
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-y-0 left-0 z-10 w-6 bg-linear-to-r from-background to-transparent transition-opacity duration-150 sm:hidden",
            metricsFade.left ? "opacity-100" : "opacity-0"
          )}
        />
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-y-0 right-0 z-10 w-6 bg-linear-to-l from-background to-transparent transition-opacity duration-150 sm:hidden",
            metricsFade.right ? "opacity-100" : "opacity-0"
          )}
        />
        <div
          ref={metricsScrollRef}
          onScroll={updateMetricsFade}
          className="flex touch-pan-x snap-x snap-mandatory items-stretch gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:pb-0 lg:grid-cols-6"
        >
        <button
          id="stat-filter-total"
          type="button"
          aria-pressed={currentStatusFilter === "all"}
          onClick={() => handleCardClick("all")}
          className="flex h-auto min-w-44 shrink-0 cursor-pointer snap-start self-stretch text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none sm:h-full sm:w-full sm:min-w-0"
        >
          <Card
            variant="stat"
            tone="default"
            active={currentStatusFilter === "all"}
            className="h-full w-full justify-between"
          >
            <CardHeader variant="stat">
              <CardTitle variant="stat" tone="muted">
                Total Audited
              </CardTitle>
              <IconDatabase className="size-3.5 text-muted-foreground" />
            </CardHeader>
            <CardContent variant="stat">
              <div className="font-mono text-2xl font-bold">
                {metricCounts.total}
              </div>
              <div className="mt-0.5 font-mono text-3xs text-muted-foreground tabular-nums">
                {formatMediaSize(metricSizes.totalBytes) || "0 MB"}
                {metricCounts.emptySeries > 0 ? " · excl. empty" : ""}
              </div>
            </CardContent>
          </Card>
        </button>

        <button
          id="stat-filter-safe"
          type="button"
          aria-pressed={currentStatusFilter === "safe"}
          onClick={() => handleCardClick("safe")}
          className="flex h-auto min-w-44 shrink-0 cursor-pointer snap-start self-stretch text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none sm:h-full sm:w-full sm:min-w-0"
        >
          <Card
            variant="stat"
            tone="success"
            active={currentStatusFilter === "safe"}
            className="h-full w-full justify-between"
          >
            <CardHeader variant="stat">
              <CardTitle variant="stat" tone="success">
                Safe to Purge
              </CardTitle>
              <IconCheck className="size-3.5 text-status-success" />
            </CardHeader>
            <CardContent variant="stat">
              <div className="font-mono text-2xl font-bold text-status-success">
                {metricCounts.safe}
              </div>
              <div className="mt-0.5 font-mono text-3xs text-status-success/80 tabular-nums">
                {formatMediaSize(metricSizes.safeBytes) || "0 MB"}
              </div>
            </CardContent>
          </Card>
        </button>

        <button
          id="stat-filter-new"
          type="button"
          aria-pressed={currentStatusFilter === "new"}
          onClick={() => handleCardClick("new")}
          className="flex h-auto min-w-44 shrink-0 cursor-pointer snap-start self-stretch text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none sm:h-full sm:w-full sm:min-w-0"
        >
          <Card
            variant="stat"
            tone="info"
            active={currentStatusFilter === "new"}
            className="h-full w-full justify-between"
          >
            <CardHeader variant="stat">
              <CardTitle variant="stat" tone="info">
                New / Unwatched
              </CardTitle>
              <IconSparkles className="size-3.5 text-status-info" />
            </CardHeader>
            <CardContent variant="stat">
              <div className="font-mono text-2xl font-bold text-status-info">
                {metricCounts.newCount}
              </div>
              <div className="mt-0.5 font-mono text-3xs text-status-info/80 tabular-nums">
                {formatMediaSize(metricSizes.newBytes) || "0 MB"}
              </div>
            </CardContent>
          </Card>
        </button>

        <button
          id="stat-filter-conflict"
          type="button"
          aria-pressed={currentStatusFilter === "conflict"}
          onClick={() => handleCardClick("conflict")}
          className="flex h-auto min-w-44 shrink-0 cursor-pointer snap-start self-stretch text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none sm:h-full sm:w-full sm:min-w-0"
        >
          <Card
            variant="stat"
            tone="warning"
            active={currentStatusFilter === "conflict"}
            className="h-full w-full justify-between"
          >
            <CardHeader variant="stat">
              <CardTitle variant="stat" tone="warning">
                Active Conflicts
              </CardTitle>
              <IconAlertTriangle className="size-3.5 text-status-warning" />
            </CardHeader>
            <CardContent variant="stat">
              <div className="font-mono text-2xl font-bold text-status-warning">
                {metricCounts.conflict}
              </div>
              <div className="mt-0.5 font-mono text-3xs text-status-warning/80 tabular-nums">
                {formatMediaSize(metricSizes.conflictBytes) || "0 MB"}
              </div>
            </CardContent>
          </Card>
        </button>

        <button
          id="stat-filter-ghost"
          type="button"
          aria-pressed={currentStatusFilter === "ghost"}
          onClick={() => handleCardClick("ghost")}
          className="flex h-auto min-w-44 shrink-0 cursor-pointer snap-start self-stretch text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none sm:h-full sm:w-full sm:min-w-0"
        >
          <Card
            variant="stat"
            tone="danger"
            active={currentStatusFilter === "ghost"}
            className="h-full w-full justify-between"
          >
            <CardHeader variant="stat">
              <CardTitle variant="stat" tone="danger">
                Ghost Requests
              </CardTitle>
              <IconGhost className="size-3.5 text-status-danger" />
            </CardHeader>
            <CardContent variant="stat">
              <div className="font-mono text-2xl font-bold text-status-danger">
                {metricCounts.ghost}
              </div>
              <div className="mt-0.5 font-mono text-3xs text-status-danger/80 tabular-nums">
                {formatMediaSize(metricSizes.ghostBytes) || "0 MB"}
              </div>
            </CardContent>
          </Card>
        </button>

        <button
          id="stat-filter-empty"
          type="button"
          aria-pressed={currentStatusFilter === "empty"}
          onClick={() => handleCardClick("empty")}
          className="flex h-auto min-w-44 shrink-0 cursor-pointer snap-start self-stretch text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none sm:h-full sm:w-full sm:min-w-0"
        >
          <Card
            variant="stat"
            tone="special"
            active={currentStatusFilter === "empty"}
            className="h-full w-full justify-between"
          >
            <CardHeader variant="stat">
              <CardTitle variant="stat" tone="special">
                Empty Series
              </CardTitle>
              <IconDeviceTv className="size-3.5 text-status-special" />
            </CardHeader>
            <CardContent variant="stat">
              <div className="font-mono text-2xl font-bold text-status-special">
                {metricCounts.emptySeries}
              </div>
              <div className="mt-0.5 font-mono text-3xs text-status-special/80 tabular-nums">
                No local files
              </div>
            </CardContent>
          </Card>
        </button>
        </div>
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
                onChange={(e) => handleSearchChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    handleSearchChange("")
                  }
                }}
                surface="background"
                padding="search"
              />
              <IconSearch className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground" />
              {globalFilter && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-2xs"
                  onClick={() => {
                    handleSearchChange("")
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
                handleColumnFilterChange(
                  "mediaType",
                  val === "all" ? undefined : val
                )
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
                          handleColumnFilterChange(
                            "requester",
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
                          handleColumnFilterChange(
                            "progress",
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
                          handleColumnFilterChange(
                            "whitelisted",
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

                    <div className="space-y-1.5">
                      <label
                        htmlFor="audit-sort-mobile"
                        className="text-xs font-medium text-muted-foreground"
                      >
                        Sort By
                      </label>
                      <div className="flex items-center gap-2">
                        <Select
                          value={sorting[0]?.id ?? "default"}
                          onValueChange={(val) => {
                            if (!val || val === "default") {
                              setSorting([])
                            } else {
                              setSorting([
                                { id: val, desc: sorting[0]?.desc ?? false },
                              ])
                            }
                            setPagination((prev) => ({ ...prev, pageIndex: 0 }))
                          }}
                        >
                          <SelectTrigger
                            id="audit-sort-mobile"
                            size="lg"
                            surface="background"
                            className="flex-1"
                          >
                            <SelectValue placeholder="Default Order">
                              {(val) =>
                                val === "title"
                                  ? "Title"
                                  : val === "size"
                                    ? "Size"
                                    : val === "inactive"
                                      ? "Inactive"
                                      : val === "progress"
                                        ? "Progress"
                                        : val === "requested"
                                          ? "Requested"
                                          : val === "status"
                                            ? "Status"
                                            : "Default Order"
                              }
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent alignItemWithTrigger={false}>
                            <SelectItem value="default">
                              Default Order
                            </SelectItem>
                            <SelectItem value="title">Title</SelectItem>
                            <SelectItem value="size">Size</SelectItem>
                            <SelectItem value="inactive">Inactive</SelectItem>
                            <SelectItem value="progress">Progress</SelectItem>
                            <SelectItem value="requested">Requested</SelectItem>
                            <SelectItem value="status">Status</SelectItem>
                          </SelectContent>
                        </Select>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-lg"
                          disabled={sorting.length === 0}
                          aria-label={
                            sorting[0]?.desc
                              ? "Sort descending (switch to ascending)"
                              : "Sort ascending (switch to descending)"
                          }
                          onClick={() => {
                            if (sorting.length === 0) return
                            setSorting([
                              { id: sorting[0].id, desc: !sorting[0].desc },
                            ])
                          }}
                        >
                          {sorting[0]?.desc ? (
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
                onChange={(e) => handleSearchChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    handleSearchChange("")
                  }
                }}
                surface="background"
                padding="search-kbd"
              />
              <IconSearch className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground" />
              {globalFilter ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-2xs"
                  onClick={() => {
                    handleSearchChange("")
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

            <Tabs
              value={currentTypeFilter}
              onValueChange={(val) => {
                if (val === "movie" && currentStatusFilter === "empty") {
                  setCurrentStatusFilter("all")
                }
                handleColumnFilterChange(
                  "mediaType",
                  val === "all" ? undefined : val
                )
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
                  handleColumnFilterChange(
                    "requester",
                    !val || val === "all" ? undefined : val
                  )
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
                  handleColumnFilterChange(
                    "progress",
                    !val || val === "all" ? undefined : val
                  )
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
                  handleColumnFilterChange(
                    "whitelisted",
                    !val || val === "all" ? undefined : val
                  )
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
                  <IconX className="mr-1 size-3.5" />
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
                <Button
                  type="button"
                  variant="ghost-muted"
                  size="xs"
                  onClick={() => table.resetRowSelection()}
                >
                  <IconX className="mr-0.5 size-3" />
                  Clear
                </Button>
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

      {/* Mobile Card List (zero horizontal scroll) */}
      {!isDesktop && (
        <div className="divide-y divide-border border border-border sm:hidden">
          {isRefreshing ? (
            Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={`mobile-skeleton-${idx}`}
                className="flex items-start gap-2.5 p-3"
              >
                <Skeleton className="size-4 shrink-0" />
                <Skeleton className="size-10 shrink-0" />
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                  <Skeleton className="h-1 w-full" />
                </div>
              </div>
            ))
          ) : rowModel.rows.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 p-6 text-center text-xs">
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
                  onClick={handleResetFilters}
                >
                  <IconX className="mr-1 size-3" />
                  Reset filters
                </Button>
              )}
            </div>
          ) : (
            rowModel.rows
              .filter((row) => row.depth === 0)
              .map((row) => {
              const item = row.original
              const isSelected = row.getIsSelected()
              const isDeleteBlocked =
                isEmptySeries(item) || item.isWhitelisted
              const statusBadge = isEmptySeries(item) ? (
                <Badge variant="special" size="xs">
                  <IconDeviceTv className="size-3" /> Empty
                </Badge>
              ) : item.conflictStatus === "safe" ? (
                <Badge variant="success" size="xs">
                  <IconCheck className="size-3" /> Safe
                </Badge>
              ) : item.conflictStatus === "new" ? (
                <Badge variant="info" size="xs">
                  <IconSparkles className="size-3" /> New
                </Badge>
              ) : item.conflictStatus === "conflict" ? (
                <Badge variant="warning" size="xs">
                  <IconAlertTriangle className="size-3" /> Conflict
                </Badge>
              ) : (
                <Badge variant="danger" size="xs">
                  <IconGhost className="size-3" /> Ghost
                </Badge>
              )
              const metaParts = [
                formatMediaSize(item.sizeBytes) || null,
                item.quality || null,
                item.requester.username || "Unrequested",
              ].filter(Boolean)

              return (
                <div
                  key={`mobile-${row.id}`}
                  data-state={isSelected ? "selected" : undefined}
                  onClick={() => setSelectedItem(item)}
                  className={cn(
                    "flex flex-col gap-2 bg-background p-3 transition-colors active:bg-muted/60",
                    isSelected && "bg-muted/40"
                  )}
                >
                  <div className="flex items-start gap-2.5">
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="flex min-h-9 min-w-7 shrink-0 items-center justify-center"
                    >
                      <Checkbox
                        checked={isSelected}
                        onCheckedChange={(checked) =>
                          row.toggleSelected(!!checked)
                        }
                        aria-label={`Select ${item.title}`}
                      />
                    </div>
                    <AuditPosterThumb
                      src={buildPosterProxyUrl(item)}
                      title={item.title}
                      mediaType={item.mediaType}
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-medium text-foreground">
                            {item.title}
                          </div>
                          {item.year && (
                            <span className="font-mono text-3xs text-muted-foreground">
                              {item.year}
                            </span>
                          )}
                        </div>
                        {statusBadge}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono text-3xs text-muted-foreground tabular-nums">
                        {metaParts.map((part, idx) => (
                          <React.Fragment key={idx}>
                            {idx > 0 && <span aria-hidden="true">·</span>}
                            <span>{part}</span>
                          </React.Fragment>
                        ))}
                        {item.daysSinceLastPlayed !== null &&
                          item.daysSinceLastPlayed !== undefined && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-0.5">
                                <IconClock className="size-2.5" />
                                {item.daysSinceLastPlayed}d
                              </span>
                            </>
                          )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pl-9">
                    <div className="min-w-0 flex-1">
                      {item.requester.username ? (
                        <div className="space-y-1">
                          <div className="flex justify-between text-3xs text-muted-foreground">
                            <span className="capitalize">
                              {item.requesterState.status.replace("_", " ")}
                            </span>
                            <span className="font-mono tabular-nums">
                              {item.requesterState.progressPercent}%
                            </span>
                          </div>
                          <Progress
                            value={item.requesterState.progressPercent}
                            className="h-1"
                          />
                        </div>
                      ) : (
                        <span className="text-3xs text-muted-foreground">
                          No requester progress
                        </span>
                      )}
                    </div>
                    <div
                      className="flex shrink-0 items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Button
                        size="icon"
                        variant="ghost"
                        className="size-9"
                        aria-label={
                          item.isWhitelisted
                            ? "Remove whitelist"
                            : "Add to whitelist"
                        }
                        aria-disabled={isPending}
                        onClick={() => {
                          if (!isPending) handleToggleWhitelist(item)
                        }}
                      >
                        {item.isWhitelisted ? (
                          <IconBookmarkFilled className="size-4 text-status-warning" />
                        ) : (
                          <IconBookmark className="size-4" />
                        )}
                      </Button>
                      {!effectiveDisableDelete && (
                        <Button
                          size="icon"
                          variant="ghost-danger"
                          className="size-9"
                          disabled={isDeleteBlocked}
                          aria-label={
                            item.isWhitelisted
                              ? "Whitelisted — remove whitelist to purge"
                              : isEmptySeries(item)
                                ? "No files to delete (monitored in Sonarr)"
                                : "Delete media"
                          }
                          onClick={() => {
                            if (!isPending && !isDeleteBlocked) {
                              handleDelete(item, "all")
                            }
                          }}
                        >
                          <IconTrash className="size-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              )
            })
        )}
      </div>
      )}

      {/* Desktop TanStack Data Table */}
      {isDesktop && (
      <div className="hidden overflow-x-auto border border-border sm:block">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  const sorted = header.column.getIsSorted()
                  const ariaSort = header.column.getCanSort()
                    ? sorted === "asc"
                      ? "ascending"
                      : sorted === "desc"
                        ? "descending"
                        : "none"
                    : undefined
                  return (
                    <TableHead
                      key={header.id}
                      aria-sort={ariaSort}
                      className={header.column.columnDef.meta?.className}
                    >
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                    </TableHead>
                  )
                })}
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
            ) : rowModel.rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={table.getVisibleFlatColumns().length}
                  padding="empty"
                >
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
                        onClick={handleResetFilters}
                      >
                        <IconX className="mr-1 size-3" />
                        Reset filters
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              rowModel.rows.map((row) => (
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
      )}

      {/* Sticky Mobile Bulk Selection Bar (thumb zone) */}
      {table.getFilteredSelectedRowModel().rows.length > 0 && (
        <div className="sticky bottom-2 z-30 flex flex-wrap items-center justify-between gap-2 border border-border bg-background/95 px-2.5 pt-2 pb-safe-bottom backdrop-blur sm:hidden">
          <Badge variant="secondary" mono>
            {table.getFilteredSelectedRowModel().rows.length} selected
          </Badge>
          <div className="flex items-center gap-1.5">
            {([true, false] as const).map((want) => (
              <Button
                key={`mobile-bulk-${String(want)}`}
                variant="outline"
                size="sm"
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
            <Button
              type="button"
              variant="ghost-muted"
              size="icon-sm"
              aria-label="Clear selection"
              onClick={() => table.resetRowSelection()}
            >
              <IconX className="size-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Pagination Controls */}
      <div className="flex flex-col gap-2.5 px-1 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <div className="flex w-full items-center justify-between gap-4 sm:w-auto sm:justify-start">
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
            id="audit-pagination-prev"
            variant="outline"
            size="sm"
            className="w-full sm:w-auto"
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
            size="sm"
            className="w-full sm:w-auto"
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
          onItemDeleted={({ item, target, episodeFileId }) => {
            if (target === "single_episode" && episodeFileId) {
              setData((prev) =>
                prev.map((i) => {
                  if (i.mediaType !== "tv" || i.tmdbId !== item.tmdbId) {
                    return i
                  }
                  const nextSubRows = i.subRows?.filter(
                    (sub) => sub.id !== item.id
                  )
                  const nextEpisodes = i.episodes?.filter(
                    (ep) => ep.id !== item.id
                  )
                  const nextSize =
                    typeof i.sizeBytes === "number" && item.sizeBytes
                      ? Math.max(0, i.sizeBytes - item.sizeBytes)
                      : i.sizeBytes
                  return {
                    ...i,
                    subRows: nextSubRows,
                    episodes: nextEpisodes,
                    sizeBytes: nextSize,
                  }
                })
              )
            } else {
              setData((prev) => prev.filter((i) => i.id !== item.id))
            }
            setSelectedItem((prev) =>
              prev && prev.id === item.id ? null : prev
            )
          }}
          deleteCandidate={deleteCandidate}
          onDeleteCandidateChange={setDeleteCandidate}
        />
      )}
    </div>
  )
}
