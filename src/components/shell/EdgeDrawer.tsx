import { AnimatePresence, motion } from "framer-motion"
import { Menu, Search, Settings, X } from "lucide-react"
import { useEffect, useRef, type TouchEvent } from "react"
import { cn } from "@/lib/utils"
import type { Tab } from "@/components/shell/TabBar"

type Props = {
  open: boolean
  onOpen: () => void
  onClose: () => void
  tab: Tab
  onTabChange: (t: Tab) => void
  onSearch: () => void
  onSettings: () => void
}

const TABS: Tab[] = ["write", "analytics"]

const TAB_LABELS: Record<Tab, string> = {
  write: "Write",
  analytics: "Analytics",
}

export function EdgeDrawer({
  open,
  onOpen,
  onClose,
  tab,
  onTabChange,
  onSearch,
  onSettings,
}: Props) {
  const openTimer = useRef<number | null>(null)
  const closeTimer = useRef<number | null>(null)
  const touchStart = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, onClose])

  useEffect(() => {
    return () => {
      if (openTimer.current) window.clearTimeout(openTimer.current)
      if (closeTimer.current) window.clearTimeout(closeTimer.current)
    }
  }, [])

  const scheduleOpen = () => {
    if (openTimer.current) return
    openTimer.current = window.setTimeout(() => {
      onOpen()
      openTimer.current = null
    }, 150)
  }

  const cancelOpen = () => {
    if (openTimer.current) {
      window.clearTimeout(openTimer.current)
      openTimer.current = null
    }
  }

  const scheduleClose = () => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current)
    closeTimer.current = window.setTimeout(() => {
      onClose()
      closeTimer.current = null
    }, 200)
  }

  const cancelClose = () => {
    if (closeTimer.current) {
      window.clearTimeout(closeTimer.current)
      closeTimer.current = null
    }
  }

  const onTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    const t = e.touches[0]
    touchStart.current = { x: t.clientX, y: t.clientY }
  }

  const onTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    const start = touchStart.current
    if (!start) return
    const t = e.changedTouches[0]
    if (t.clientX - start.x > 30) onOpen()
    touchStart.current = null
  }

  const select = (fn: () => void) => () => {
    fn()
    onClose()
  }

  return (
    <>
      {/* Desktop hover trigger */}
      <div
        aria-hidden
        onMouseEnter={scheduleOpen}
        onMouseLeave={cancelOpen}
        className="fixed left-0 top-0 z-30 hidden h-full w-[12px] md:block"
      />

      {/* Mobile swipe trigger */}
      <div
        aria-hidden
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        className="fixed left-0 top-0 z-30 h-full w-[20px] md:hidden"
      />

      {/* Persistent hint button */}
      <button
        type="button"
        onClick={onOpen}
        aria-label="Open menu"
        className={cn(
          "fixed bottom-4 left-4 z-30 text-faint transition-opacity duration-200",
          "opacity-[0.04] hover:opacity-100 focus:opacity-100 focus:outline-none",
          open && "pointer-events-none opacity-0",
        )}
      >
        <Menu className="h-3 w-3" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            key="backdrop"
            className="fixed inset-0 z-40 bg-black/40 md:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
        )}
        {open && (
          <motion.aside
            key="panel"
            initial={{ x: -280 }}
            animate={{ x: 0 }}
            exit={{ x: -280 }}
            transition={{ duration: 0.26, ease: "easeOut" }}
            onMouseEnter={cancelClose}
            onMouseLeave={scheduleClose}
            className="fixed left-0 top-0 z-40 flex h-full w-[280px] flex-col border-r border-white/10 bg-[#0a0a0c]/95 backdrop-blur-xl"
          >
            <div className="flex justify-end p-3">
              <button
                type="button"
                onClick={onClose}
                aria-label="Close menu"
                className="text-faint transition hover:text-fg"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-col gap-0.5 px-2">
              {TABS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={select(() => onTabChange(t))}
                  className={cn(
                    "w-full px-3 py-2 text-left text-sm rounded-md transition",
                    "text-muted hover:bg-white/5 hover:text-fg",
                    tab === t && "bg-white/[0.06] text-fg",
                  )}
                >
                  {TAB_LABELS[t]}
                </button>
              ))}

              <button
                type="button"
                onClick={select(onSearch)}
                className={cn(
                  "flex w-full items-center gap-2 px-3 py-2 text-left text-sm rounded-md transition",
                  "text-muted hover:bg-white/5 hover:text-fg",
                )}
              >
                <Search className="h-4 w-4" />
                Search
              </button>

              <button
                type="button"
                onClick={select(onSettings)}
                className={cn(
                  "flex w-full items-center gap-2 px-3 py-2 text-left text-sm rounded-md transition",
                  "text-muted hover:bg-white/5 hover:text-fg",
                )}
              >
                <Settings className="h-4 w-4" />
                Settings
              </button>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  )
}
