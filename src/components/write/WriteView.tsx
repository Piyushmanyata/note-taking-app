import { useVirtualizer } from "@tanstack/react-virtual";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef } from "react";
import { Composer } from "./Composer";
import { NoteCard } from "./NoteCard";
import type { Analysis, Note } from "@/lib/db";
import { cn } from "@/lib/utils";

type Props = {
  notes: Note[];
  analyses: Map<string, Analysis>;
  onSave: (text: string) => void;
  onDelete: (id: string) => void;
  highlight: string | null;
  buckets: Map<string, { label: string; color: string }>;
  streamVisible: boolean;
  bucketFilter: string | null;
  onClearFilter: () => void;
};

export function WriteView({
  notes,
  analyses,
  onSave,
  onDelete,
  highlight,
  buckets,
  streamVisible,
  bucketFilter,
  onClearFilter,
}: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: notes.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 120,
    overscan: 8,
    lanes: 1,
  });

  const items = virtualizer.getVirtualItems();

  useEffect(() => {
    if (!highlight || !streamVisible) return;
    const idx = notes.findIndex((n) => n.id === highlight);
    if (idx >= 0) {
      virtualizer.scrollToIndex(idx, { align: "center", behavior: "smooth" });
    }
  }, [highlight, notes, virtualizer, streamVisible]);

  const filterLabel = bucketFilter
    ? buckets.get(bucketFilter)?.label ?? "bucket"
    : null;

  return (
    <div className="mx-auto flex h-full w-full max-w-[70ch] flex-col px-4">
      <div
        className={cn(
          "transition-all duration-300",
          streamVisible ? "pb-4 pt-5" : "flex-1 grid place-items-center pb-28"
        )}
      >
        <Composer onSave={onSave} />
      </div>

      <AnimatePresence>
        {streamVisible && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.32, ease: "easeOut" }}
            className="min-h-0 flex-1"
          >
            {filterLabel && (
              <div className="mb-2 flex items-center gap-2 text-xs">
                <span className="text-faint">filtered: {filterLabel}</span>
                <button
                  onClick={onClearFilter}
                  className="text-accent-cyan transition hover:text-accent-cyan/80"
                >
                  clear
                </button>
              </div>
            )}

            {notes.length === 0 ? (
              <div className="mt-10 text-center text-sm text-faint">
                <p className="tracking-[0.25em]">EMPTY SPACE</p>
                <p className="mt-2 text-faint/70">
                  start writing. the universe is listening.
                </p>
              </div>
            ) : (
              <div
                ref={scrollRef}
                className="h-full overflow-y-auto pb-28"
              >
                <div
                  style={{
                    height: virtualizer.getTotalSize(),
                    position: "relative",
                    width: "100%",
                  }}
                >
                  {items.map((vi) => {
                    const note = notes[vi.index];
                    const bucket = note.bucketId
                      ? buckets.get(note.bucketId)
                      : undefined;
                    return (
                      <div
                        key={note.id}
                        data-index={vi.index}
                        ref={virtualizer.measureElement}
                        style={{
                          position: "absolute",
                          top: vi.start,
                          width: "100%",
                        }}
                        className="pb-3"
                      >
                        <AnimatePresence>
                          <NoteCard
                            key={note.id}
                            note={note}
                            analysis={analyses.get(note.id)}
                            onDelete={onDelete}
                            highlighted={highlight === note.id}
                            bucket={bucket}
                          />
                        </AnimatePresence>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
