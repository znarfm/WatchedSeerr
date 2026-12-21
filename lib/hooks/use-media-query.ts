"use client"

import * as React from "react"

export function useMediaQuery(query: string, defaultValue = true): boolean {
  const subscribe = React.useCallback(
    (onStoreChange: () => void) => {
      if (
        typeof window === "undefined" ||
        typeof window.matchMedia !== "function"
      ) {
        return () => {}
      }
      const mql = window.matchMedia(query)
      mql.addEventListener("change", onStoreChange)
      return () => mql.removeEventListener("change", onStoreChange)
    },
    [query]
  )

  const getSnapshot = React.useCallback(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return defaultValue
    }
    return window.matchMedia(query).matches
  }, [query, defaultValue])

  const getServerSnapshot = React.useCallback(
    () => defaultValue,
    [defaultValue]
  )

  return React.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}
