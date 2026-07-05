import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Trash2 } from "lucide-react";
import { type Analysis, type Note } from "@/lib/db";
import { cn, relativeTime } from "@/lib/utils";
import { BucketPill } from "@/components/buckets/BucketPill";

type Props = {
  note: Note;
  analysis?: Analysis;
  onDelete: (id: string) => void;
  highlighted?: boolean;
  bucket?: { label: string; color: string };
};

export function NoteCard({ note, analysis, onDelete, highlighted, bucket }: Props) {
  const [showRaw, setShowRaw] = useState(false);
  const hasCleaned = Boolean(note.cleanedAt);
  const text = showRaw ? note.rawText : note.cleanedText || note.rawText;

  return (
    <motion.article
      id={note.id}
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      className={cn(
        "group rounded-xl border px-4 py-3 backdrop-blur-sm transition-colors",
        highlighted
          ? "border-accent-cyan/60 bg-white/[0.06]"
          : "border-white/10 bg-white/[0.03]"
      )}
    >
      <AnimatePresence mode="wait">
        <motion.p
          key={showRaw ? "raw" : "cleaned"}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="whitespace-pre-wrap break-words text-[15px] leading-relaxed text-fg"
        >
          {text}
        </motion.p>
      </AnimatePresence>

      <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-faint">
        {bucket && <BucketPill label={bucket.label} color={bucket.color} />}
        <span>{relativeTime(note.createdAt)}</span>
        {analysis?.mood && (
          <span className="text-accent-violet/80">· {analysis.mood}</span>
        )}
        {analysis?.tags?.slice(0, 4).map((t) => (
          <span
            key={t}
            className="rounded-full border border-white/10 px-2 py-0.5 text-faint"
          >
            #{t}
          </span>
        ))}
        <div className="ml-auto flex items-center gap-1">
          {hasCleaned && (
            <button
              onClick={() => setShowRaw((v) => !v)}
              className="text-faint transition hover:text-muted"
            >
              {showRaw ? "cleaned" : "raw"}
            </button>
          )}
          <button
            onClick={() => onDelete(note.id)}
            aria-label="Delete note"
            className="text-faint opacity-0 transition hover:text-red-400 group-hover:opacity-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </motion.article>
  );
}
