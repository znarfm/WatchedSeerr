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

export default function MatrixLoading() {
  return (
    <main className="mx-auto w-full max-w-7xl flex-1 space-y-4 p-3 sm:p-6">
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
          </div>
          <Skeleton className="h-8 w-24 shrink-0" />
        </div>
      </div>

      {/* 10-Row Matrix Table Skeleton with Sticky Media Column + 4 User Columns */}
      <div className="relative">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-20 w-6 bg-linear-to-l from-background to-transparent sm:hidden"
        />
        <div className="overflow-x-auto border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead
                sticky="left-card"
                padding="compact"
                className="w-36 max-w-45 min-w-35 sm:w-auto sm:max-w-none sm:min-w-65"
              >
                <Skeleton className="h-4 w-20" />
              </TableHead>
              {Array.from({ length: 4 }).map((_, i) => (
                <TableHead
                  key={i}
                  bordered
                  align="center"
                  padding="default"
                  className="min-w-18 sm:min-w-30"
                >
                  <div className="flex flex-col items-center gap-1">
                    <Skeleton className="size-6" />
                    <Skeleton className="h-3 w-12" />
                  </div>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {Array.from({ length: 10 }).map((_, idx) => (
              <TableRow key={idx}>
                <TableCell
                  sticky="left-card"
                  padding="compact"
                  className="w-36 max-w-45 min-w-35 sm:w-auto sm:max-w-none sm:min-w-65"
                >
                  <div className="flex items-center gap-1.5 sm:gap-2.5">
                    <Skeleton className="size-7 shrink-0 sm:size-9" />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <Skeleton className="h-3.5 w-full sm:w-3/4" />
                      <Skeleton className="h-3.5 w-12" />
                    </div>
                  </div>
                </TableCell>
                {Array.from({ length: 4 }).map((_, uIdx) => (
                  <TableCell
                    key={uIdx}
                    bordered="left-muted"
                    padding="md"
                    align="center"
                  >
                    <Skeleton className="h-7 w-full" />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
        </div>
      </div>

      {/* Pagination Footer Skeleton */}
      <div className="flex flex-col gap-2.5 px-1 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <div className="flex w-full items-center justify-between gap-4 sm:w-auto sm:justify-start">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-8 w-24" />
        </div>
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center sm:gap-1.5">
          <Skeleton className="h-8 w-full sm:h-7 sm:w-20" />
          <Skeleton className="h-8 w-full sm:h-7 sm:w-16" />
        </div>
      </div>
    </main>
  )
}
