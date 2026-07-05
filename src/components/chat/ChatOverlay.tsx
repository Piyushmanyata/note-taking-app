import { AnimatePresence, motion } from "framer-motion"
import { History, Plus, X } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { ChatInput } from "@/components/chat/ChatInput"
import { ChatMessage } from "@/components/chat/ChatMessage"
import type { Chat, ChatMessage as ChatMessageType } from "@/lib/db"
import { cn, relativeTime } from "@/lib/utils"

type Props = {
  open: boolean
  onClose: () => void
  chat: Chat | null
  messages: ChatMessageType[]
  onSend: (text: string) => void
  loading: boolean
  history: Chat[]
  onSelectChat: (id: string) => void
  onNewChat: () => void
}

function useIsMobile() {
  const [mobile, setMobile] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(max-width: 768px)").matches
      : false
  )
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px)")
    const handler = () => setMobile(mq.matches)
    mq.addEventListener("change", handler)
    return () => mq.removeEventListener("change", handler)
  }, [])
  return mobile
}

export function ChatOverlay({
  open,
  onClose,
  chat,
  messages,
  onSend,
  loading,
  history,
  onSelectChat,
  onNewChat,
}: Props) {
  const [showHistory, setShowHistory] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const mobile = useIsMobile()

  const offscreen = mobile ? { y: "100%" } : { x: "100%" }
  const onscreen = mobile ? { y: 0 } : { x: 0 }

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages])

  useEffect(() => {
    if (!open) return
    const focusTimer = setTimeout(() => {
      rootRef.current
        ?.querySelector<HTMLTextAreaElement>("textarea")
        ?.focus()
    }, 280)

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose()
        return
      }
      if (e.key === "Tab" && rootRef.current) {
        const focusables = rootRef.current.querySelectorAll<HTMLElement>(
          'button, [href], textarea, input, select, [tabindex]:not([tabindex="-1"])'
        )
        if (focusables.length === 0) return
        const first = focusables[0]
        const last = focusables[focusables.length - 1]
        const active = document.activeElement as HTMLElement | null
        if (e.shiftKey && active === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && active === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    window.addEventListener("keydown", onKey)
    return () => {
      clearTimeout(focusTimer)
      window.removeEventListener("keydown", onKey)
    }
  }, [open, onClose])

  let lastAssistantIdx = -1
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role === "assistant") {
      lastAssistantIdx = i
      break
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="backdrop"
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm md:hidden"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
        />
      )}
      {open && (
        <motion.div
          key="panel"
          ref={rootRef}
          role="dialog"
          aria-label="Cosmic Companion chat"
          aria-modal="true"
          className="fixed top-0 right-0 bottom-0 left-0 z-40 flex flex-col bg-[#0a0a0c]/95 backdrop-blur-xl md:left-auto md:w-[480px] md:border-l md:border-white/10"
          initial={offscreen}
          animate={onscreen}
          exit={offscreen}
          transition={{ duration: 0.26, ease: "easeOut" }}
        >
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <span className="truncate text-sm text-muted">
              {chat?.title || "cosmic companion"}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onNewChat}
                aria-label="New chat"
                className="text-faint transition hover:text-fg"
              >
                <Plus className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setShowHistory((v) => !v)}
                aria-label="Toggle chat history"
                className={cn(
                  "text-faint transition hover:text-fg",
                  showHistory && "text-accent-cyan"
                )}
              >
                <History className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close chat"
                className="text-faint transition hover:text-fg"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {showHistory && (
            <div className="max-h-48 overflow-y-auto border-b border-white/10">
              {history.length === 0 ? (
                <p className="px-4 py-3 text-xs text-faint">no past chats</p>
              ) : (
                history.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onSelectChat(c.id)}
                    className="flex w-full items-center justify-between gap-2 px-4 py-2 text-left transition hover:bg-white/5"
                  >
                    <span className="truncate text-sm text-fg">
                      {c.title || "untitled"}
                    </span>
                    <span className="shrink-0 text-xs text-faint">
                      {relativeTime(c.updatedAt)}
                    </span>
                  </button>
                ))
              )}
            </div>
          )}

          <div
            ref={scrollRef}
            role="log"
            aria-live="polite"
            className="flex-1 space-y-3 overflow-y-auto px-4 py-4"
          >
            {messages.length === 0 && !loading && (
              <p className="text-sm text-faint">ask the cosmos…</p>
            )}
            {messages.map((m, i) => (
              <ChatMessage
                key={m.id}
                message={m}
                streaming={loading && i === lastAssistantIdx}
              />
            ))}
          </div>

          <div className="border-t border-white/10 p-3">
            <ChatInput onSend={onSend} disabled={loading} />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
