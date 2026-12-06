"use client"

import * as React from "react"
import { useSafeRouter } from "@/lib/hooks/use-safe-router"
import { refreshAuditAction } from "@/lib/actions"
import { toast } from "@/components/ui/toast"

export function useAuditRefresh(
  startTransition: React.TransitionStartFunction
) {
  const router = useSafeRouter()
  const [isRefreshing, setIsRefreshing] = React.useState(false)

  const handleRefresh = React.useCallback(() => {
    setIsRefreshing(true)
    startTransition(async () => {
      try {
        await refreshAuditAction()
        router.refresh()
        try {
          toast.add({
            title: "Audit Refreshed",
            description: "Latest playback and request states loaded.",
            type: "info",
          })
        } catch {}
      } catch (err: unknown) {
        try {
          const msg =
            err instanceof Error ? err.message : "Failed to refresh audit data"
          toast.add({
            title: "Refresh Failed",
            description: msg,
            type: "error",
          })
        } catch {}
      } finally {
        setIsRefreshing(false)
      }
    })
  }, [router, startTransition])

  return { isRefreshing, handleRefresh }
}
