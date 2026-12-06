"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { IconLayoutGrid, IconListCheck } from "@tabler/icons-react"
import { Logo } from "@/components/logo"
import { cn } from "@/lib/utils"

export function NavHeader() {
  const pathname = usePathname()
  const isMatrix = pathname === "/matrix"
  const isQueue = pathname === "/"

  const [isVisible, setIsVisible] = React.useState(true)
  const lastScrollY = React.useRef(0)

  React.useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY

      if (currentScrollY <= 10) {
        setIsVisible(true)
      } else if (currentScrollY > lastScrollY.current && currentScrollY > 50) {
        setIsVisible(false)
      } else if (currentScrollY < lastScrollY.current) {
        setIsVisible(true)
      }

      lastScrollY.current = currentScrollY
    }

    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  return (
    <header
      className={cn(
        "sticky top-0 z-40 border-b border-border bg-background/95 px-3 pt-[calc(0.5rem+env(safe-area-inset-top,0px))] pb-2 backdrop-blur transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] sm:px-6 sm:pt-[calc(0.75rem+env(safe-area-inset-top,0px))] sm:pb-3",
        isVisible ? "translate-y-0" : "-translate-y-full"
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/"
          className="flex min-w-0 items-center gap-2.5 transition-opacity select-none [-webkit-touch-callout:none] hover:opacity-90 sm:gap-3"
        >
          <Logo />
          <div className="min-w-0">
            <span className="block truncate font-title text-xs font-semibold tracking-tight uppercase sm:text-sm">
              WatchedSeerr
            </span>
            <p className="hidden text-2xs text-muted-foreground sm:block">
              Media retention &amp; lifecycle auditor
            </p>
          </div>
        </Link>

        <nav
          aria-label="Main Navigation"
          className="flex shrink-0 items-center gap-1.5 sm:gap-2"
        >
          <Link
            href="/"
            className={cn(
              "flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium transition-colors select-none [-webkit-touch-callout:none] active:scale-[0.97]",
              isQueue
                ? "border border-primary bg-primary/10 text-primary"
                : "border border-border text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            <IconListCheck className="size-3.5" />
            Audit Queue
          </Link>
          <Link
            href="/matrix"
            className={cn(
              "flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium transition-colors select-none [-webkit-touch-callout:none] active:scale-[0.97]",
              isMatrix
                ? "border border-primary bg-primary/10 text-primary"
                : "border border-border text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            <IconLayoutGrid className="size-3.5" />
            Watch Matrix
          </Link>
        </nav>
      </div>
    </header>
  )
}
