import { motion } from "framer-motion"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import type { ChatMessage as ChatMessageType } from "@/lib/db"

type Props = {
  message: ChatMessageType
  streaming?: boolean
}

export function ChatMessage({ message, streaming }: Props) {
  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[80%] rounded-2xl rounded-br-md bg-white/[0.06] px-3 py-2 text-sm text-fg">
          {message.content}
        </div>
      </div>
    )
  }

  return (
    <div className="flex justify-start">
      <div className="max-w-[90%] text-sm leading-relaxed text-muted">
        {message.content && (
          <ReactMarkdown remarkPlugins={[remarkGfm]}>
            {message.content}
          </ReactMarkdown>
        )}
        {streaming && (
          <motion.span
            className="inline-block text-accent-cyan"
            animate={{ opacity: [1, 0, 1] }}
            transition={{ duration: 1, repeat: Infinity, ease: "easeInOut" }}
            aria-hidden
          >
            ▎
          </motion.span>
        )}
      </div>
    </div>
  )
}
