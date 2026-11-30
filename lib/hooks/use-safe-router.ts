"use client"

import * as React from "react"
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime"

const FALLBACK_ROUTER = { refresh: () => {} }

/**
 * Returns the Next.js App Router instance when mounted inside AppRouterContext,
 * or a no-op refresh fallback when rendered outside Next.js (e.g. unit tests).
 */
export function useSafeRouter(): { refresh: () => void } {
  const router = React.useContext(AppRouterContext)
  return router ?? FALLBACK_ROUTER
}
