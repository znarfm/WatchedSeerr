/* oxlint-disable nextjs/no-img-element */
import {
  columnFilteringFeature,
  columnVisibilityFeature,
  createExpandedRowModel,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_equalsString,
  filterFn_includesString,
  globalFilteringFeature,
  rowExpandingFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  tableFeatures,
  type Column,
  type ColumnDef,
} from "@tanstack/react-table"
import type { AuditMediaItem } from "@/types"
import { formatMediaSize, isEmptySeries } from "@/lib/utils"
import { cn } from "cn"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Progress } from "@/components/ui/progress"
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  IconBookmark,
  IconBookmarkFilled,
  IconClock,
  IconDeviceTv,
  IconMovie,
  IconTrash,
  IconAlertTriangle,
  IconCheck,
  IconGhost,
  IconArrowsSort,
  IconArrowUp,
  IconArrowDown,
  IconChevronDown,
  IconChevronRight,
  IconLoader2,
  IconSparkles,
  IconDotsVertical,
} from "@tabler/icons-react"

export interface TableMeta {
  onToggleWhitelist: (item: AuditMediaItem) => void
  onDelete: (
    item: AuditMediaItem,
    target?: "all" | "single_episode",
    episodeFileId?: number
  ) => void
  onSelectRow: (item: AuditMediaItem) => void
  onToggleExpand?: (item: AuditMediaItem) => void
  loadingEpisodes?: Record<string, boolean>
  isPending: boolean
  disableDelete?: boolean
}

function codecClass(q?: string) {
  if (/hevc|h\.?265/i.test(q ?? ""))
    return "border border-emerald-500/30 bg-emerald-500/15 text-emerald-400"
  if (/av1/i.test(q ?? ""))
    return "border border-violet-500/30 bg-violet-500/15 text-violet-400"
  if (/h\.?264|avc/i.test(q ?? ""))
    return "border border-amber-500/30 bg-amber-500/15 text-amber-400"
  return ""
}

export function sortInactiveDays(
  a: number | null | undefined,
  b: number | null | undefined
): number {
  const valA = a === null || a === undefined ? Number.POSITIVE_INFINITY : a
  const valB = b === null || b === undefined ? Number.POSITIVE_INFINITY : b
  if (valA === valB) return 0
  return valA - valB
}

export const auditTableFeatures = tableFeatures({
  columnFilteringFeature,
  columnVisibilityFeature,
  globalFilteringFeature,
  rowExpandingFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  expandedRowModel: createExpandedRowModel(),
  filterFns: {
    equalsString: filterFn_equalsString,
    includesString: filterFn_includesString,
  },
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
  },
  tableMeta: {} as TableMeta,
  columnMeta: {} as { className?: string },
})

export type AuditTableFeatures = typeof auditTableFeatures

function SortHeader<TValue>({
  column,
  title,
}: {
  column: Column<AuditTableFeatures, AuditMediaItem, TValue>
  title: string
}) {
  const isSorted = column.getIsSorted()
  return (
    <Button
      variant="ghost"
      size="xs"
      className="p-0 text-[11px] font-semibold tracking-wider uppercase hover:bg-transparent"
      onClick={() => column.toggleSorting(isSorted === "asc")}
    >
      {title}
      {isSorted === "asc" ? (
        <IconArrowUp className="ml-1 size-3" />
      ) : isSorted === "desc" ? (
        <IconArrowDown className="ml-1 size-3" />
      ) : (
        <IconArrowsSort className="ml-1 size-3" />
      )}
    </Button>
  )
}

export const columns: ColumnDef<AuditTableFeatures, AuditMediaItem>[] = [
  {
    id: "select",
    meta: {
      className:
        "sticky -left-px z-20 w-10 min-w-10 max-w-10 p-0 text-center border-r border-border bg-background group-hover:bg-muted/50 group-data-[state=selected]:bg-muted group-data-[subrow=true]:bg-muted/10 transition-colors [&:has([role=checkbox])]:p-0 [&:has([role=checkbox])]:pr-0 before:pointer-events-none before:absolute before:inset-y-0 before:-left-4 before:w-4 before:bg-background before:group-hover:bg-muted/50 before:group-data-[state=selected]:bg-muted before:group-data-[subrow=true]:bg-muted/10 before:content-['']",
    },
    header: ({ table }) => (
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex size-full items-center justify-center p-2"
      >
        <Checkbox
          checked={table.getIsAllPageRowsSelected()}
          onCheckedChange={(checked) =>
            table.toggleAllPageRowsSelected(!!checked)
          }
          aria-label="Select all"
        />
      </div>
    ),
    cell: ({ row }) => {
      // Don't show selection checkbox for sub-rows (episodes)
      if (row.depth > 0) return <div className="size-full" />
      return (
        <div
          onClick={(e) => e.stopPropagation()}
          className="flex size-full items-center justify-center p-2"
        >
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={(checked) => row.toggleSelected(!!checked)}
            aria-label="Select row"
          />
        </div>
      )
    },
    enableSorting: false,
    enableHiding: false,
  },
  {
    id: "title",
    accessorKey: "title",
    meta: { className: "min-w-[220px] max-w-[340px]" },
    header: ({ column }) => <SortHeader column={column} title="Media" />,
    cell: ({ row, table }) => {
      const item = row.original
      const meta = table.options.meta as TableMeta | undefined
      const isSubRow = row.depth > 0
      const isTvSeries = item.mediaType === "tv" && !isSubRow
      const isLoading = meta?.loadingEpisodes?.[item.id]

      if (isSubRow) {
        return (
          <div className="flex items-center gap-2 pl-6">
            <span className="font-mono text-xs text-muted-foreground">↳</span>
            <span className="truncate text-xs font-medium text-foreground">
              {item.title}
            </span>
          </div>
        )
      }

      return (
        <div className="flex items-center gap-2">
          {isTvSeries ? (
            <Button
              variant="ghost"
              size="icon"
              className="size-5 shrink-0 p-0 text-muted-foreground hover:text-foreground"
              disabled={isLoading}
              onClick={(e) => {
                e.stopPropagation()
                if (meta?.onToggleExpand) {
                  meta.onToggleExpand(item)
                }
                row.toggleExpanded()
              }}
            >
              {isLoading ? (
                <IconLoader2 className="size-3.5 animate-spin" />
              ) : row.getIsExpanded() ? (
                <IconChevronDown className="size-3.5" />
              ) : (
                <IconChevronRight className="size-3.5" />
              )}
            </Button>
          ) : (
            <div className="size-5 shrink-0" />
          )}

          {(() => {
            const posterUrl = item.jellyfinItemId
              ? `/api/proxy/poster?jellyfinItemId=${item.jellyfinItemId}${
                  item.jellyfinImageTag
                    ? `&tag=${encodeURIComponent(item.jellyfinImageTag)}`
                    : ""
                }`
              : item.posterPath
                ? `/api/proxy/poster?posterPath=${encodeURIComponent(item.posterPath)}`
                : item.tmdbId
                  ? `/api/proxy/poster?tmdbId=${item.tmdbId}&mediaType=${item.mediaType}`
                  : null

            return (
              <div className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden border border-border bg-muted">
                {posterUrl ? (
                  <img
                    src={posterUrl}
                    alt={item.title}
                    className="size-full object-cover"
                    loading="lazy"
                    onError={(e) => {
                      ;(e.currentTarget as HTMLElement).style.display = "none"
                    }}
                  />
                ) : item.mediaType === "tv" ? (
                  <IconDeviceTv className="size-4 text-muted-foreground" />
                ) : (
                  <IconMovie className="size-4 text-muted-foreground" />
                )}
              </div>
            )
          })()}
          <div className="flex min-w-0 flex-col">
            <span className="truncate font-medium text-foreground">
              {item.title}
            </span>
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              {item.year && <span>{item.year}</span>}
              <span>•</span>
              <span className="uppercase">{item.mediaType}</span>
              {item.isWhitelisted && (
                <span className="font-semibold text-amber-500">
                  • Whitelisted
                </span>
              )}
            </div>
          </div>
        </div>
      )
    },
  },
  {
    accessorKey: "mediaType",
    id: "mediaType",
    header: () => null,
    cell: () => null,
    enableHiding: true,
  },
  {
    id: "requester",
    accessorFn: (row) => row.requester.username,
    meta: { className: "w-36" },
    header: ({ column }) => <SortHeader column={column} title="Requester" />,
    filterFn: (row, columnId, filterValue) => {
      if (!filterValue || filterValue === "all") return true
      const username = row.getValue<string>(columnId)
      if (filterValue === "unrequested") {
        return !username
      }
      return username === filterValue
    },
    cell: ({ row }) => {
      const item = row.original
      const username = item.requester.username
      if (!username) {
        return <span className="text-muted-foreground">—</span>
      }
      const avatarSrc = item.requester.requesterAvatarUrl

      return (
        <div className="flex items-center gap-2">
          <Avatar className="size-5 shrink-0">
            {avatarSrc && <AvatarImage src={avatarSrc} alt={username} />}
            <AvatarFallback className="font-mono text-[10px] uppercase">
              {username.slice(0, 2)}
            </AvatarFallback>
          </Avatar>
          <span className="truncate">{username}</span>
        </div>
      )
    },
  },
  {
    id: "progress",
    accessorFn: (row) => row.requesterState.progressPercent,
    meta: { className: "w-44" },
    header: ({ column }) => (
      <SortHeader column={column} title="Requester Progress" />
    ),
    filterFn: (row, _id, filterValue) => {
      if (!filterValue || filterValue === "all") return true
      return row.original.requesterState.status === filterValue
    },
    cell: ({ row }) => {
      if (!row.original.requester.username) {
        return <span className="text-muted-foreground">—</span>
      }
      const state = row.original.requesterState
      return (
        <div className="space-y-1">
          <div className="flex justify-between text-[11px]">
            <span className="text-muted-foreground capitalize">
              {state.status.replace("_", " ")}
            </span>
            <span className="font-mono">{state.progressPercent}%</span>
          </div>
          <Progress value={state.progressPercent} className="h-1.5" />
        </div>
      )
    },
  },
  {
    id: "household",
    accessorFn: (row) =>
      row.householdStates.filter((h) => h.status !== "unplayed").length,
    meta: { className: "w-28 hidden md:table-cell" },
    header: ({ column }) => <SortHeader column={column} title="Household" />,
    cell: ({ row }) => {
      const activeHousehold = row.original.householdStates.filter(
        (h) => h.status !== "unplayed"
      )
      if (activeHousehold.length === 0) {
        return <span className="text-xs text-muted-foreground">—</span>
      }

      return (
        <div className="flex items-center -space-x-1.5 overflow-hidden">
          {activeHousehold.map((user) => (
            <Tooltip key={user.userId}>
              <TooltipTrigger
                render={
                  <Avatar className="size-5 shrink-0 border border-background">
                    {user.avatarUrl && (
                      <AvatarImage src={user.avatarUrl} alt={user.username} />
                    )}
                    <AvatarFallback className="font-mono text-[9px] uppercase">
                      {user.username.slice(0, 2)}
                    </AvatarFallback>
                  </Avatar>
                }
              />
              <TooltipContent>
                {user.username}: {user.status.replace("_", " ")} (
                {user.progressPercent}%)
              </TooltipContent>
            </Tooltip>
          ))}
        </div>
      )
    },
  },
  {
    id: "size",
    accessorFn: (row) => row.sizeBytes ?? 0,
    meta: { className: "w-36 whitespace-nowrap hidden md:table-cell" },
    header: ({ column }) => <SortHeader column={column} title="Size" />,
    cell: ({ row }) => {
      const item = row.original
      const formattedSize = formatMediaSize(item.sizeBytes) || "—"

      return (
        <div className="flex items-center gap-1.5 font-mono text-xs">
          <span
            className={
              item.sizeBytes ? "text-foreground" : "text-muted-foreground"
            }
          >
            {formattedSize}
          </span>
          {item.quality && (
            <Badge
              variant="secondary"
              title={item.qualityFull}
              className={cn(
                "max-w-25 truncate px-1 py-0 font-mono text-[10px] sm:max-w-30",
                codecClass(item.qualityFull)
              )}
            >
              {item.quality}
            </Badge>
          )}
        </div>
      )
    },
  },
  {
    id: "requested",
    accessorFn: (row) => new Date(row.requestedAt).getTime() || 0,
    meta: { className: "w-28 whitespace-nowrap hidden lg:table-cell" },
    header: ({ column }) => <SortHeader column={column} title="Requested" />,
    cell: ({ row }) => {
      const dateStr = row.original.requestedAt
      const formatted = dateStr ? new Date(dateStr).toLocaleDateString() : "—"
      return (
        <span className="font-mono text-xs text-muted-foreground">
          {formatted}
        </span>
      )
    },
  },
  {
    id: "inactive",
    accessorKey: "daysSinceLastPlayed",
    meta: { className: "w-24 whitespace-nowrap hidden sm:table-cell" },
    header: ({ column }) => <SortHeader column={column} title="Inactive" />,
    sortFn: (rowA, rowB, columnId) =>
      sortInactiveDays(rowA.getValue(columnId), rowB.getValue(columnId)),
    cell: ({ row }) => {
      const days = row.original.daysSinceLastPlayed
      return (
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <IconClock className="size-3.5 shrink-0" />
          <span>
            {days !== null && days !== undefined ? `${days}d ago` : "Never"}
          </span>
        </div>
      )
    },
  },
  {
    id: "status",
    accessorKey: "conflictStatus",
    meta: { className: "w-28 whitespace-nowrap" },
    header: ({ column }) => (
      <SortHeader column={column} title="Retention Status" />
    ),
    cell: ({ row }) => {
      if (isEmptySeries(row.original)) {
        return (
          <Badge
            variant="outline"
            className="gap-1 border-purple-500/30 bg-purple-500/10 text-purple-400"
          >
            <IconDeviceTv className="size-3" /> Empty
          </Badge>
        )
      }
      const status = row.original.conflictStatus
      if (status === "safe") {
        return (
          <Badge
            variant="outline"
            className="gap-1 border-emerald-500/30 text-emerald-500"
          >
            <IconCheck className="size-3" /> Safe
          </Badge>
        )
      }
      if (status === "new") {
        return (
          <Badge className="border border-sky-500/30 bg-sky-500/15 text-sky-400 hover:bg-sky-500/20">
            <IconSparkles className="mr-1 size-3" /> New
          </Badge>
        )
      }
      if (status === "conflict") {
        return (
          <Badge
            variant="outline"
            className="gap-1 border-amber-500/30 text-amber-500"
          >
            <IconAlertTriangle className="size-3" /> Conflict
          </Badge>
        )
      }
      return (
        <Badge
          variant="outline"
          className="gap-1 border-rose-500/30 text-rose-500"
        >
          <IconGhost className="size-3" /> Ghost
        </Badge>
      )
    },
  },
  {
    id: "whitelisted",
    accessorFn: (row) => (row.isWhitelisted ? "whitelisted" : "unprotected"),
    header: () => null,
    cell: () => null,
    enableHiding: true,
    filterFn: "equalsString",
  },
  {
    id: "actions",
    meta: { className: "w-12 text-right" },
    header: () => (
      <span
        className="flex items-center justify-end pr-1 text-muted-foreground"
        title="Actions"
      >
        <IconDotsVertical className="size-3.5" />
      </span>
    ),
    enableSorting: false,
    cell: ({ row, table }) => {
      const item = row.original
      const meta = table.options.meta as TableMeta | undefined
      const isSubRow = row.depth > 0
      const sonarrEpisodeFileId = item.episodes?.[0]?.sonarrEpisodeFileId

      return (
        <div
          className="flex items-center justify-end gap-1"
          onClick={(e) => e.stopPropagation()}
        >
          {!isSubRow && (
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    size="icon"
                    variant="ghost"
                    className="size-7"
                    disabled={meta?.isPending}
                    onClick={() => meta?.onToggleWhitelist(item)}
                  />
                }
              >
                {item.isWhitelisted ? (
                  <IconBookmarkFilled className="size-4 text-amber-500" />
                ) : (
                  <IconBookmark className="size-4" />
                )}
              </TooltipTrigger>
              <TooltipContent>
                {item.isWhitelisted ? "Remove whitelist" : "Add to whitelist"}
              </TooltipContent>
            </Tooltip>
          )}

          {!meta?.disableDelete && (
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    size="icon"
                    variant="ghost"
                    className="size-7 text-rose-500 hover:bg-rose-500/10 hover:text-rose-600"
                    disabled={meta?.isPending || isEmptySeries(item)}
                    onClick={() => {
                      if (isSubRow) {
                        meta?.onDelete(
                          item,
                          "single_episode",
                          sonarrEpisodeFileId
                        )
                      } else {
                        if (isEmptySeries(item)) return
                        meta?.onDelete(item, "all")
                      }
                    }}
                  />
                }
              >
                <IconTrash className="size-4" />
              </TooltipTrigger>
              <TooltipContent>
                {isSubRow
                  ? "Delete episode file"
                  : isEmptySeries(item)
                    ? "No files to delete (monitored in Sonarr)"
                    : "Delete media"}
              </TooltipContent>
            </Tooltip>
          )}
        </div>
      )
    },
  },
]
