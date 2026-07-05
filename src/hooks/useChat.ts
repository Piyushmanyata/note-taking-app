import { useCallback, useEffect, useRef, useState } from "react"
import { chatComplete, type ChatMessagePayload } from "@/lib/llm"
import {
  buildContextBlock,
  buildProfilePreamble,
  retrieve,
} from "@/lib/retrieval"
import { getOrCreateProfile } from "@/lib/profile"
import {
  db,
  listChats,
  putChat,
  type Chat,
  type ChatMessage,
} from "@/lib/db"
import { now, uid } from "@/lib/utils"

type StreamState = { id: string; content: string; scheduled: boolean }

export function useChat() {
  const [chat, setChat] = useState<Chat | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [loading, setLoading] = useState(false)
  const [history, setHistory] = useState<Chat[]>([])

  const streamRef = useRef<StreamState | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    listChats()
      .then(setHistory)
      .catch(() => setHistory([]))
  }, [])

  useEffect(() => {
    return () => abortRef.current?.abort()
  }, [])

  const flush = useCallback(() => {
    const s = streamRef.current
    if (!s) return
    s.scheduled = false
    setMessages((prev) =>
      prev.map((m) => (m.id === s.id ? { ...m, content: s.content } : m))
    )
  }, [])

  const onToken = useCallback(
    (token: string) => {
      const s = streamRef.current
      if (!s) return
      s.content += token
      if (!s.scheduled) {
        s.scheduled = true
        requestAnimationFrame(flush)
      }
    },
    [flush]
  )

  const newChat = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    setChat(null)
    setMessages([])
  }, [])

  const selectChat = useCallback(async (id: string) => {
    abortRef.current?.abort()
    abortRef.current = null
    const c = await db.chats.get(id)
    if (!c) return
    setChat(c)
    setMessages(c.messages)
  }, [])

  const send = useCallback(
    async (text: string) => {
      const trimmed = text.trim()
      if (!trimmed || loading) return

      const userMsg: ChatMessage = {
        id: uid(),
        role: "user",
        content: trimmed,
        ts: now(),
      }
      const assistantId = uid()
      const assistantMsg: ChatMessage = {
        id: assistantId,
        role: "assistant",
        content: "",
        ts: now(),
      }

      const existing = chat
      const workingChat: Chat = existing ?? {
        id: uid(),
        title: trimmed.slice(0, 40),
        messages: [],
        createdAt: now(),
        updatedAt: now(),
      }
      if (!existing) {
        setChat(workingChat)
        await putChat(workingChat)
        setHistory((prev) => [workingChat, ...prev])
      }

      const baseMessages = [...messages, userMsg]
      setMessages([...baseMessages, assistantMsg])
      setLoading(true)
      streamRef.current = { id: assistantId, content: "", scheduled: false }

      const ctrl = new AbortController()
      abortRef.current = ctrl

      let finalContent = ""
      try {
        const retrieved = await retrieve(trimmed).catch(() => [])
        const profile = await getOrCreateProfile().catch(() => null)
        const contextBlock = buildContextBlock(retrieved)
        const preamble = profile ? buildProfilePreamble(profile) : ""
        const systemContent = [preamble, contextBlock ? `Context:\n${contextBlock}` : ""]
          .filter(Boolean)
          .join("\n\n")

        const payload: ChatMessagePayload[] = [
          { role: "system", content: systemContent },
          ...baseMessages.map((m) => ({ role: m.role, content: m.content })),
        ]

        finalContent = await chatComplete(payload, onToken, ctrl.signal)
      } catch {
        if (ctrl.signal.aborted) return
        finalContent = "connection issue — try again"
      } finally {
        flush()
        streamRef.current = null
        setLoading(false)
        if (abortRef.current === ctrl) abortRef.current = null
      }

      const finalMessages: ChatMessage[] = [
        ...baseMessages,
        { ...assistantMsg, content: finalContent },
      ]
      setMessages(finalMessages)

      const updated: Chat = {
        ...workingChat,
        messages: finalMessages,
        updatedAt: now(),
      }
      setChat(updated)
      await putChat(updated)
      setHistory((prev) =>
        prev.some((c) => c.id === updated.id)
          ? [updated, ...prev.filter((c) => c.id !== updated.id)]
          : [updated, ...prev]
      )
    },
    [chat, messages, loading, onToken, flush]
  )

  return { chat, messages, loading, history, send, newChat, selectChat }
}
