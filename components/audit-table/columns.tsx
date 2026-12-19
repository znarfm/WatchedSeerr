/* oxlint-disable nextjs/no-img-element */
import * as React from "react"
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
import {
  buildPosterProxyUrl,
  formatMediaSize,
  getUserInitials,
  isEmptySeries,
} from "@/lib/utils"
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

function codecVariant(
  q?: string
): "success" | "special" | "warning" | "secondary" {
  if (/hevc|h\.?265/i.test(q ?? "")) return "success"
  if (/av1/i.test(q ?? "")) return "special"
  if (/h\.?264|avc/i.test(q ?? "")) return "warning"
  return "secondary"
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
      variant="sort"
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

export function AuditPosterThumb({
  src,
  title,
  mediaType,
}: {
  src: string | null
  title: string
  mediaType: "movie" | "tv"
}) {
  const [failedSrc, setFailedSrc] = React.useState<string | null>(null)
  return (
    <div className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden border border-border bg-muted">
      {src && failedSrc !== src ? (
        <img
          src={src}
          alt={title}
          className="size-full object-cover"
          loading="lazy"
          onError={() => setFailedSrc(src)}
        />
      ) : mediaType === "tv" ? (
        <IconDeviceTv className="size-4 text-muted-foreground" />
      ) : (
        <IconMovie className="size-4 text-muted-foreground" />
      )}
    </div>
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
            aria-label={`Select ${row.original.title}`}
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
    meta: { className: "min-w-[180px] sm:min-w-[220px] max-w-[340px]" },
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
            <Button
              type="button"
              variant="link"
              size="inline"
              onClick={(e) => {
                e.stopPropagation()
                meta?.onSelectRow(item)
              }}
              aria-label={`Open details for ${item.title}`}
              title={item.title}
              className="min-w-0 shrink"
            >
              <span className="truncate">{item.title}</span>
            </Button>
          </div>
        )
      }

      return (
        <div className="flex items-center gap-2">
          {isTvSeries ? (
            <Button
              variant="ghost"
              size="icon-2xs"
              className="size-7 sm:size-5"
              aria-label={
                isLoading
                  ? `Loading episodes for ${item.title}`
                  : `${row.getIsExpanded() ? "Collapse" : "Expand"} episodes for ${item.title}`
              }
              aria-expanded={row.getIsExpanded()}
              aria-disabled={isLoading}
              aria-busy={isLoading}
              onClick={(e) => {
                e.stopPropagation()
                if (isLoading) return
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

          <AuditPosterThumb
            src={buildPosterProxyUrl(item)}
            title={item.title}
            mediaType={item.mediaType}
          />
          <div className="flex min-w-0 items-center gap-1.5">
            <Button
              type="button"
              variant="link"
              size="inline"
              onClick={(e) => {
                e.stopPropagation()
                meta?.onSelectRow(item)
              }}
              aria-label={`Open details for ${item.title}`}
              className="min-w-0 shrink"
            >
              <span className="truncate">{item.title}</span>
            </Button>
            {item.year && (
              <span className="shrink-0 font-mono text-2xs text-muted-foreground">
                {item.year}
              </span>
            )}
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
          <Avatar size="xs">
            {avatarSrc && <AvatarImage src={avatarSrc} alt={username} />}
            <AvatarFallback mono>{getUserInitials(username)}</AvatarFallback>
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
    header: ({ column }) => <SortHeader column={column} title="Progress" />,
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
          <div className="flex justify-between text-2xs">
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
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-2xs"
                    aria-label={`${user.username}: ${user.status.replace("_", " ")} (${user.progressPercent}%)`}
                  />
                }
              >
                <Avatar size="xs" ringed>
                  {user.avatarUrl && (
                    <AvatarImage src={user.avatarUrl} alt={user.username} />
                  )}
                  <AvatarFallback mono>
                    {getUserInitials(user.username)}
                  </AvatarFallback>
                </Avatar>
              </TooltipTrigger>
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
              variant={codecVariant(item.qualityFull)}
              size="xs"
              title={item.qualityFull}
              mono
              truncate
              className="max-w-25 sm:max-w-30"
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
    header: ({ column }) => <SortHeader column={column} title="Status" />,
    cell: ({ row }) => {
      if (isEmptySeries(row.original)) {
        return (
          <Badge variant="special">
            <IconDeviceTv className="size-3" /> Empty
          </Badge>
        )
      }
      const status = row.original.conflictStatus
      if (status === "safe") {
        return (
          <Badge variant="success">
            <IconCheck className="size-3" /> Safe
          </Badge>
        )
      }
      if (status === "new") {
        return (
          <Badge variant="info">
            <IconSparkles className="size-3" /> New
          </Badge>
        )
      }
      if (status === "conflict") {
        return (
          <Badge variant="warning">
            <IconAlertTriangle className="size-3" /> Conflict
          </Badge>
        )
      }
      return (
        <Badge variant="danger">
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
        <IconDotsVertical className="size-3.5" aria-hidden="true" />
        <span className="sr-only">Actions</span>
      </span>
    ),
    enableSorting: false,
    cell: ({ row, table }) => {
      const item = row.original
      const meta = table.options.meta as TableMeta | undefined
      const isSubRow = row.depth > 0
      const sonarrEpisodeFileId = item.episodes?.[0]?.sonarrEpisodeFileId

      const isProtected = !isSubRow && item.isWhitelisted
      const isDeleteBlocked = isEmptySeries(item) || isProtected
      const deleteLabel = isSubRow
        ? "Delete episode file"
        : isProtected
          ? "Whitelisted — remove whitelist to purge"
          : isEmptySeries(item)
            ? "No files to delete (monitored in Sonarr)"
            : "Delete media"

      return (
        <div
          className="flex items-center justify-end gap-2 sm:gap-1"
          onClick={(e) => e.stopPropagation()}
        >
          {!isSubRow && (
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    size="icon"
                    variant="ghost"
                    className="size-9 sm:size-7"
                    aria-label={
                      item.isWhitelisted
                        ? "Remove whitelist"
                        : "Add to whitelist"
                    }
                    aria-disabled={meta?.isPending}
                    aria-busy={meta?.isPending}
                    onClick={() => {
                      if (!meta?.isPending) meta?.onToggleWhitelist(item)
                    }}
                  />
                }
              >
                {item.isWhitelisted ? (
                  <IconBookmarkFilled className="size-4 text-status-warning" />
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
                    size="icon-sm"
                    variant="ghost-danger"
                    className="size-9 sm:size-7"
                    aria-label={deleteLabel}
                    disabled={isDeleteBlocked}
                    aria-disabled={meta?.isPending || isDeleteBlocked}
                    aria-busy={meta?.isPending}
                    onClick={() => {
                      if (meta?.isPending) return
                      if (isSubRow) {
                        meta?.onDelete(
                          item,
                          "single_episode",
                          sonarrEpisodeFileId
                        )
                      } else {
                        if (isDeleteBlocked) return
                        meta?.onDelete(item, "all")
                      }
                    }}
                  />
                }
              >
                <IconTrash className="size-4" />
              </TooltipTrigger>
              <TooltipContent>{deleteLabel}</TooltipContent>
            </Tooltip>
          )}
        </div>
      )
    },
  },
]
