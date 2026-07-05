import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { buildIndex, query } from "@/lib/search";
import type { Analysis, Note } from "@/lib/db";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

type Props = {
  notes: Note[];
  analyses: Map<string, Analysis>;
  open: boolean;
  onClose: () => void;
  onSelect: (id: string) => void;
};

export function SearchPalette({ notes, analyses, open, onClose, onSelect }: Props) {
  const [q, setQ] = useState("");
  const headerRef = useRef<HTMLDivElement>(null);
  const index = useMemo(() => buildIndex(notes, analyses), [notes, analyses]);

  const results = useMemo(() => {
    if (!q.trim()) return [];
    return query(index, q)
      .slice(0, 8)
      .map((r) => notes.find((n) => n.id === r.noteId))
      .filter((n): n is Note => Boolean(n));
  }, [q, index, notes]);

  useEffect(() => {
    if (open) {
      setQ("");
      requestAnimationFrame(() => headerRef.current?.querySelector("input")?.focus());
    }
  }, [open]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (open) window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-[12vh]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-white/10 bg-[#0a0a0c]/95 shadow-2xl"
          >
            <Command
              shouldFilter={false}
              className="bg-transparent text-fg [&_[data-slot=command-input-wrapper]]:h-auto [&_[data-slot=command-input-wrapper]]:border-white/10 [&_[data-slot=command-input-wrapper]]:px-4 [&_[data-slot=command-input-wrapper]]:py-3 [&_[data-slot=command-input-wrapper]_svg]:text-faint [&_[data-slot=command-input-wrapper]_svg]:opacity-100 [&_[data-slot=command-input]]:h-auto [&_[data-slot=command-input]]:pr-8 [&_[data-slot=command-input]]:py-0 [&_[data-slot=command-input]]:text-sm [&_[data-slot=command-input]]:text-fg [&_[data-slot=command-input]]:placeholder:text-faint"
            >
              <div ref={headerRef} className="relative">
                <CommandInput
                  value={q}
                  onValueChange={setQ}
                  placeholder="search your notes…"
                  aria-label="Search notes"
                />
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close search"
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-faint transition hover:text-fg"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <CommandList className="max-h-[50vh]">
                <CommandEmpty className="px-4 py-6 text-center text-xs text-faint">
                  {q.trim() ? "no matches" : "type to search"}
                </CommandEmpty>
                <CommandGroup className="p-0">
                  {results.map((n) => (
                    <CommandItem
                      key={n.id}
                      value={n.id}
                      onSelect={() => onSelect(n.id)}
                      className="w-full items-start border-b border-white/5 px-4 py-2.5 transition data-[selected=true]:bg-white/5 data-[selected=true]:text-fg"
                    >
                      <p className="line-clamp-2 text-sm text-muted">
                        {n.cleanedText || n.rawText}
                      </p>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
