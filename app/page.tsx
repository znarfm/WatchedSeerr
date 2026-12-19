import { auditMedia } from "@/lib/audit"
import { DataTable } from "@/components/audit-table/data-table"
import { isDeleteDisabled } from "@/lib/utils"

export const dynamic = "force-dynamic"

function pickParam(
  params: Record<string, string | string[] | undefined>,
  key: string
): string | undefined {
  const value = params[key]
  return typeof value === "string" ? value : undefined
}

export default async function Page({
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
    whitelisted: pickParam(resolvedParams, "whitelisted"),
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
      err instanceof Error
        ? err.message
        : "Failed to connect to Jellyfin or Seerr API"
  }

  const disableDelete = isDeleteDisabled()

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 space-y-4 p-3 sm:space-y-6 sm:p-6">
      <h1 className="sr-only">Audit Queue</h1>
      {errorMessage ? (
        <div className="space-y-2 border border-destructive/50 bg-destructive/10 p-4 text-xs text-destructive">
          <p className="font-medium">{errorMessage}</p>
          <p className="text-muted-foreground">
            Configure your{" "}
            <code className="font-mono text-foreground">.env.local</code> with
            valid{" "}
            <code className="font-mono text-foreground">JELLYFIN_URL</code>,{" "}
            <code className="font-mono text-foreground">JELLYFIN_API_KEY</code>,{" "}
            <code className="font-mono text-foreground">SEERR_URL</code>, and{" "}
            <code className="font-mono text-foreground">SEERR_API_KEY</code>{" "}
            credentials.
          </p>
        </div>
      ) : report ? (
        <DataTable
          initialData={report.items}
          disableDelete={disableDelete}
          initialSearchParams={initialSearchParams}
        />
      ) : null}
    </main>
  )
}
