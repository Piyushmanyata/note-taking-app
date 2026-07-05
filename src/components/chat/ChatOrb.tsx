import { motion } from "framer-motion"

type Props = {
  onOpen: () => void
  hidden: boolean
}

export function ChatOrb({ onOpen, hidden }: Props) {
  if (hidden) return null

  return (
    <motion.button
      type="button"
      onClick={onOpen}
      aria-label="Open chat"
      initial={{ opacity: 0.6, scale: 1 }}
      animate={{ opacity: 0.6, scale: [1, 1.05, 1] }}
      transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
      whileHover={{ scale: 1.1, opacity: 1 }}
      whileTap={{ scale: 0.95 }}
      className="fixed bottom-6 right-6 z-30 h-12 w-12 rounded-full"
    >
      <span
        className="absolute inset-0 rounded-full"
        style={{
          background:
            "radial-gradient(circle at 50% 50%, #67e8f9 0%, #0a0a0c 70%)",
        }}
      />
      <motion.span
        className="absolute inset-0 rounded-full border border-accent-cyan/40"
        animate={{ rotate: 360 }}
        transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
      />
    </motion.button>
  )
}
