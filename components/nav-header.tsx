"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  IconLayoutGrid,
  IconListCheck,
  IconMoon,
  IconSun,
} from "@tabler/icons-react"
import { useTheme } from "next-themes"
import { Logo } from "@/components/logo"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

export function NavHeader() {
  const pathname = usePathname()
  const { resolvedTheme, setTheme } = useTheme()
  const isMatrix = pathname === "/matrix"
  const isQueue = pathname === "/"

  const [isVisible, setIsVisible] = React.useState(true)
  const lastScrollY = React.useRef(0)
  const headerRef = React.useRef<HTMLElement>(null)

  React.useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY

      if (headerRef.current?.contains(document.activeElement)) {
        setIsVisible(true)
        lastScrollY.current = currentScrollY
        return
      }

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
      ref={headerRef}
      onFocus={() => setIsVisible(true)}
      className={cn(
        "sticky top-0 z-40 border-b border-border bg-background/95 px-3 pt-safe-top pb-2 backdrop-blur transition-transform duration-200 ease-snappy sm:px-6 sm:pt-safe-top-sm sm:pb-3",
        isVisible ? "translate-y-0" : "-translate-y-full"
      )}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center justify-between gap-2 sm:min-w-0">
          <Link
            id="nav-brand-link"
            href="/"
            className="flex min-w-0 items-center gap-2.5 transition-opacity select-none hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none sm:gap-3"
          >
            <Logo className="size-7 sm:size-8" />
            <span className="truncate font-title text-xs font-semibold tracking-tight uppercase sm:text-sm">
              WatchedSeerr
            </span>
          </Link>

          <div className="sm:hidden">
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              aria-label="Toggle theme"
              onClick={() =>
                setTheme(resolvedTheme === "dark" ? "light" : "dark")
              }
            >
              <IconMoon className="size-3.5 dark:hidden" />
              <IconSun className="hidden size-3.5 dark:block" />
            </Button>
          </div>
        </div>

        <nav
          aria-label="Main Navigation"
          className="grid w-full grid-cols-2 gap-1.5 sm:flex sm:w-auto sm:shrink-0 sm:items-center sm:gap-2"
        >
          <Link
            id="nav-audit-queue"
            href="/"
            aria-current={isQueue ? "page" : undefined}
            className={cn(
              "flex h-9 items-center justify-center gap-1.5 px-2.5 text-xs font-medium transition-colors select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none active:scale-97 sm:h-7 sm:justify-start",
              isQueue
                ? "border border-primary bg-primary/10 text-primary"
                : "border border-border text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            <IconListCheck className="size-3.5" />
            Audit Queue
          </Link>
          <Link
            id="nav-watch-matrix"
            href="/matrix"
            aria-current={isMatrix ? "page" : undefined}
            className={cn(
              "flex h-9 items-center justify-center gap-1.5 px-2.5 text-xs font-medium transition-colors select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none active:scale-97 sm:h-7 sm:justify-start",
              isMatrix
                ? "border border-primary bg-primary/10 text-primary"
                : "border border-border text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            <IconLayoutGrid className="size-3.5" />
            Watch Matrix
          </Link>
          <div className="hidden sm:block">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      id="nav-theme-toggle"
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      aria-label="Toggle theme"
                      onClick={() =>
                        setTheme(resolvedTheme === "dark" ? "light" : "dark")
                      }
                    >
                      <IconMoon className="size-3.5 dark:hidden" />
                      <IconSun className="hidden size-3.5 dark:block" />
                    </Button>
                  }
                />
                <TooltipContent side="bottom">Toggle theme (D)</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        </nav>
      </div>
    </header>
  )
}
