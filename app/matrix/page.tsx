import type { Metadata } from "next"
import { auditMedia } from "@/lib/audit"
import { WatchMatrix } from "@/components/matrix-table/watch-matrix"
import { isDeleteDisabled } from "@/lib/utils"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Watch Matrix",
  description: "2D Household playback distribution matrix.",
}

function pickParam(
  params: Record<string, string | string[] | undefined>,
  key: string
): string | undefined {
  const value = params[key]
  return typeof value === "string" ? value : undefined
}

export default async function MatrixPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>
}) {
  const resolvedParams = searchParams ? await searchParams : {}
  const initialSearchParams = {
    q: pickParam(resolvedParams, "q"),
    status: pickParam(resolvedParams, "status"),
    type: pickParam(resolvedParams, "type"),
    requester: pickParam(resolvedParams, "requester"),
    sort: pickParam(resolvedParams, "sort"),
    dir: pickParam(resolvedParams, "dir"),
    page: pickParam(resolvedParams, "page"),
  }
  let report = null
  let errorMessage = ""

  try {
    report = await auditMedia()
  } catch (err: unknown) {
    errorMessage =
      err instanceof Error ? err.message : "Failed to load audit data"
  }

  const disableDelete = isDeleteDisabled()

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 space-y-4 p-3 sm:space-y-6 sm:p-6">
      <h1 className="sr-only">Watch Matrix</h1>
      {errorMessage ? (
        <div className="border border-destructive/50 bg-destructive/10 p-4 text-xs text-destructive">
          {errorMessage}
        </div>
      ) : (
        report && (
          <WatchMatrix
            initialData={report.items}
            disableDelete={disableDelete}
            initialSearchParams={initialSearchParams}
          />
        )
      )}
    </main>
  )
}
