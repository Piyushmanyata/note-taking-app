import { Send } from "lucide-react"
import {
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
} from "react"

type Props = {
  onSend: (text: string) => void
  disabled: boolean
}

export function ChatInput({ onSend, disabled }: Props) {
  const [value, setValue] = useState("")
  const ref = useRef<HTMLTextAreaElement>(null)

  const autosize = () => {
    const el = ref.current
    if (!el) return
    el.style.height = "auto"
    el.style.height = Math.min(el.scrollHeight, 120) + "px"
  }

  const onChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    setValue(e.target.value)
    requestAnimationFrame(autosize)
  }

  const submit = () => {
    const text = value.trim()
    if (!text || disabled) return
    onSend(text)
    setValue("")
    requestAnimationFrame(autosize)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      submit()
    }
  }

  return (
    <div className="relative">
      <textarea
        ref={ref}
        value={value}
        onChange={onChange}
        onKeyDown={onKeyDown}
        rows={1}
        placeholder="ask the cosmos…"
        aria-label="Chat input"
        disabled={disabled}
        className="w-full resize-none rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-fg outline-none transition placeholder:text-faint focus:border-accent-cyan/40 disabled:opacity-50"
      />
      {value.trim() && (
        <button
          type="button"
          onClick={submit}
          aria-label="Send message"
          disabled={disabled}
          className="absolute bottom-2 right-2 text-faint transition hover:text-accent-cyan disabled:opacity-40"
        >
          <Send className="h-4 w-4" />
        </button>
      )}
    </div>
  )
}
