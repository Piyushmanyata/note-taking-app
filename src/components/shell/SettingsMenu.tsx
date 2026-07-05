import { AnimatePresence, motion } from "framer-motion";
import { FileJson, FileText, Layers, Trash2, Upload, X } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  applyImport,
  exportJSON,
  exportMarkdown,
  previewImport,
} from "@/lib/export";
import { deleteAllChats } from "@/lib/db";
import { runRefineBuckets } from "@/lib/buckets";
import { cn, relativeTime } from "@/lib/utils";
import { toast } from "sonner";

type Props = {
  open: boolean;
  onClose: () => void;
  reduced: boolean;
  onToggleReduced: (v: boolean) => void;
  onImported: () => void;
  streamDirection: "top" | "bottom";
  onToggleStreamDirection: (v: "top" | "bottom") => void;
  lastBackupAt: number | null;
};

type Pending = { file: File; added: number; overwritten: number };

export function SettingsMenu({
  open,
  onClose,
  reduced,
  onToggleReduced,
  onImported,
  streamDirection,
  onToggleStreamDirection,
  lastBackupAt,
}: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [clearChats, setClearChats] = useState(false);

  const handleImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      const { added, overwritten } = await previewImport(file);
      setPending({ file, added, overwritten });
    } catch {
      toast.error("import failed");
    }
  };

  const confirmImport = async () => {
    if (!pending) return;
    const file = pending.file;
    setPending(null);
    try {
      const { added, overwritten, skipped } = await applyImport(file);
      toast.success(
        `imported ${added + overwritten} note(s)${overwritten ? `, ${overwritten} overwritten` : ""}${skipped ? `, ${skipped} skipped` : ""}`
      );
      onImported();
    } catch {
      toast.error("import failed");
    }
  };

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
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
              className="relative w-full max-w-sm rounded-2xl border border-white/10 bg-[#0a0a0c]/95 p-5 shadow-2xl"
            >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xs uppercase tracking-[0.2em] text-faint">
                Settings
              </h2>
              <button
                onClick={onClose}
                aria-label="Close settings"
                className="text-faint transition hover:text-fg"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-col gap-0.5">
              <RowButton
                onClick={() =>
                  exportJSON().then(() => toast.success("exported JSON"))
                }
                icon={<FileJson className="h-4 w-4" />}
                label="Export JSON"
              />
              <RowButton
                onClick={() =>
                  exportMarkdown().then(() => toast.success("exported Markdown"))
                }
                icon={<FileText className="h-4 w-4" />}
                label="Export Markdown"
              />
              <RowButton
                onClick={() => fileRef.current?.click()}
                icon={<Upload className="h-4 w-4" />}
                label="Import JSON"
              />
              <input
                ref={fileRef}
                type="file"
                accept="application/json"
                className="hidden"
                onChange={(e) => {
                  handleImport(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-4">
              <div>
                <p className="text-sm text-fg">Reduced motion</p>
                <p className="text-xs text-faint">calm the starfield</p>
              </div>
              <button
                role="switch"
                aria-checked={reduced}
                aria-label="Toggle reduced motion"
                onClick={() => onToggleReduced(!reduced)}
                className={cn(
                  "relative h-6 w-11 rounded-full transition",
                  reduced ? "bg-accent-cyan/40" : "bg-white/10"
                )}
              >
                <span
                  className={cn(
                    "absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all",
                    reduced ? "left-[22px]" : "left-0.5"
                  )}
                />
              </button>
            </div>

            <div className="mt-4 border-t border-white/10 pt-4">
              <p className="text-sm text-fg">Stream order</p>
              <p className="text-xs text-faint">where new notes appear</p>
              <div
                role="radiogroup"
                aria-label="Stream order"
                className="mt-2 flex gap-1 rounded-md bg-white/5 p-1"
              >
                {(["top", "bottom"] as const).map((dir) => (
                  <button
                    key={dir}
                    role="radio"
                    aria-checked={streamDirection === dir}
                    onClick={() => onToggleStreamDirection(dir)}
                    className={cn(
                      "flex-1 rounded px-2 py-1 text-xs transition",
                      streamDirection === dir
                        ? "bg-white/10 text-fg"
                        : "text-faint hover:text-muted"
                    )}
                  >
                    {dir === "top" ? "Newest at top" : "Newest at bottom"}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between">
              <p className="text-xs text-faint">Last backup</p>
              <p className="text-xs text-muted">
                {lastBackupAt ? relativeTime(lastBackupAt) : "never"}
              </p>
            </div>

            <div className="mt-4 border-t border-white/10 pt-4">
              <p className="mb-2 text-xs uppercase tracking-[0.15em] text-faint">
                AI
              </p>
              <RowButton
                onClick={async () => {
                  try {
                    await runRefineBuckets();
                    toast.success("buckets refreshed");
                    onImported();
                  } catch {
                    toast.error("couldn't refresh buckets");
                  }
                }}
                icon={<Layers className="h-4 w-4" />}
                label="Recluster buckets now"
              />
              <RowButton
                onClick={() => setClearChats(true)}
                icon={<Trash2 className="h-4 w-4" />}
                label="Clear chat history"
              />
            </div>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>
      <Dialog
        open={!!pending}
        onOpenChange={(o) => !o && setPending(null)}
      >
        <DialogContent className="max-w-sm rounded-2xl border-white/10 bg-[#0a0a0c]/95">
          <DialogHeader>
            <DialogTitle className="text-fg">Confirm import</DialogTitle>
            <DialogDescription className="text-muted">
              {pending
                ? `Import will add ${pending.added} new and overwrite ${pending.overwritten} existing notes. Continue?`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button onClick={confirmImport}>Import</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog
        open={clearChats}
        onOpenChange={(o) => !o && setClearChats(false)}
      >
        <DialogContent className="max-w-sm rounded-2xl border-white/10 bg-[#0a0a0c]/95">
          <DialogHeader>
            <DialogTitle className="text-fg">Clear chat history?</DialogTitle>
            <DialogDescription className="text-muted">
              This will permanently delete all chat conversations. Your notes
              will not be affected.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button
              onClick={async () => {
                setClearChats(false);
                await deleteAllChats();
                toast.success("chat history cleared");
              }}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function RowButton({
  onClick,
  icon,
  label,
}: {
  onClick: () => void;
  icon: ReactNode;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-2 rounded-md px-2 py-2 text-sm text-muted transition hover:bg-white/5 hover:text-fg"
    >
      {icon}
      {label}
    </button>
  );
}
