import React from "react"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

export default function Loading() {
  return (
    <main className="mx-auto w-full max-w-7xl flex-1 space-y-4 p-3 sm:space-y-6 sm:p-6">
      {/* Metric Cards Skeleton Grid (6 cards) */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="space-y-2 border border-border bg-muted/10 p-3"
          >
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-7 w-12" />
          </div>
        ))}
      </div>

      {/* Toolbar Skeleton */}
      <div className="border border-border bg-muted/20 p-2.5 sm:p-3">
        {/* Mobile 2-row toolbar */}
        <div className="flex flex-col gap-2 sm:hidden">
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 flex-1" />
            <Skeleton className="h-8 w-20 shrink-0" />
          </div>
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-8 w-36" />
            <Skeleton className="h-8 w-20" />
          </div>
        </div>
        {/* Desktop toolbar */}
        <div className="hidden items-center justify-between gap-3 sm:flex">
          <div className="flex flex-wrap items-center gap-3">
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-8 w-36" />
            <Skeleton className="h-8 w-28" />
            <Skeleton className="h-8 w-28" />
            <Skeleton className="h-8 w-28" />
          </div>
          <Skeleton className="h-8 w-24 shrink-0" />
        </div>
      </div>

      {/* Table Skeleton (10 rows) */}
      <div className="overflow-hidden border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead
                sticky="left"
                padding="none"
                align="center"
                className="w-10 max-w-10 min-w-10"
              >
                <div className="flex size-full items-center justify-center p-2">
                  <Skeleton className="size-4" />
                </div>
              </TableHead>
              <TableHead>
                <Skeleton className="h-3.5 w-24" />
              </TableHead>
              <TableHead className="w-40">
                <Skeleton className="h-3.5 w-20" />
              </TableHead>
              <TableHead className="w-44">
                <Skeleton className="h-3.5 w-28" />
              </TableHead>
              <TableHead className="hidden w-28 md:table-cell">
                <Skeleton className="h-3.5 w-16" />
              </TableHead>
              <TableHead className="hidden w-36 md:table-cell">
                <Skeleton className="h-3.5 w-14" />
              </TableHead>
              <TableHead className="hidden w-28 lg:table-cell">
                <Skeleton className="h-3.5 w-16" />
              </TableHead>
              <TableHead className="hidden w-24 sm:table-cell">
                <Skeleton className="h-3.5 w-14" />
              </TableHead>
              <TableHead className="w-28">
                <Skeleton className="h-3.5 w-16" />
              </TableHead>
              <TableHead className="w-10">
                <Skeleton className="size-4" />
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {Array.from({ length: 10 }).map((_, idx) => (
              <TableRow key={idx}>
                <TableCell
                  sticky="left"
                  padding="none"
                  align="center"
                  className="w-10 max-w-10 min-w-10"
                >
                  <div className="flex size-full items-center justify-center p-2">
                    <Skeleton className="size-4" />
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2.5">
                    <Skeleton className="h-12 w-9 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <Skeleton className="h-4 w-32 sm:w-44" />
                    </div>
                  </div>
                </TableCell>
                <TableCell className="w-40">
                  <div className="flex items-center gap-2">
                    <Skeleton className="size-5 shrink-0" />
                    <Skeleton className="h-3.5 w-16" />
                  </div>
                </TableCell>
                <TableCell className="w-44">
                  <div className="space-y-1.5">
                    <div className="flex justify-between">
                      <Skeleton className="h-3 w-16" />
                      <Skeleton className="h-3 w-8" />
                    </div>
                    <Skeleton className="h-1.5 w-full" />
                  </div>
                </TableCell>
                <TableCell className="hidden w-28 md:table-cell">
                  <div className="flex -space-x-1">
                    <Skeleton className="size-5" />
                    <Skeleton className="size-5" />
                  </div>
                </TableCell>
                <TableCell className="hidden w-36 md:table-cell">
                  <Skeleton className="h-3.5 w-14" />
                </TableCell>
                <TableCell className="hidden w-28 lg:table-cell">
                  <Skeleton className="h-3.5 w-16" />
                </TableCell>
                <TableCell className="hidden w-24 sm:table-cell">
                  <Skeleton className="h-3.5 w-12" />
                </TableCell>
                <TableCell className="w-28">
                  <Skeleton className="h-5 w-20" />
                </TableCell>
                <TableCell className="w-10">
                  <Skeleton className="size-7" />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </main>
  )
}
