import { useCallback, useEffect, useRef } from "react";
import { db, putAnalysis, type Analysis, type Note } from "@/lib/db";
import { analyzeNote, cleanupNote, embedNote } from "@/lib/llm";
import { runAssignBucket } from "@/lib/buckets";
import { updateProfileOnAnalysis } from "@/lib/profile";
import { now, uid } from "@/lib/utils";
import { putEmbedding } from "@/lib/db";
import { toast } from "sonner";

const GAP_MS = 200;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function useAnalysis(onUpdate: () => void) {
  const queue = useRef<Promise<void>>(Promise.resolve());
  const onUpdateRef = useRef(onUpdate);
  useEffect(() => {
    onUpdateRef.current = onUpdate;
  }, [onUpdate]);

  const enqueue = useCallback((note: Note) => {
    queue.current = queue.current
      .then(() => process(note, onUpdateRef.current))
      .catch(() => {
        /* swallow; next note still processes */
      });
  }, []);

  return { enqueue };
}

async function process(note: Note, onUpdate: () => void) {
  const cur = await db.notes.get(note.id);
  if (!cur) return;

  let cleaned = cur.cleanedText;
  try {
    const result = (await cleanupNote(cur.rawText)).trim();
    if (result) {
      cleaned = result;
      await db.notes.update(note.id, {
        cleanedText: cleaned,
        cleanedAt: now(),
        updatedAt: now(),
      });
      onUpdate();
      toast.success("note cleaned up");
    }
  } catch {
    toast.error("cleanup failed — raw kept");
    return;
  }

  await sleep(GAP_MS);

  let analysis: Analysis | null = null;
  try {
    const payload = await analyzeNote(cleaned);
    analysis = {
      id: uid(),
      noteId: note.id,
      createdAt: now(),
      wordCount: cleaned.trim() ? cleaned.trim().split(/\s+/).length : 0,
      ...payload,
    };
    await putAnalysis(analysis);
    onUpdate();
    toast.success("analysis ready");
  } catch {
    toast.error("analysis failed");
    return;
  }

  await sleep(GAP_MS);

  try {
    const vec = await embedNote(cleaned);
    await putEmbedding({
      id: uid(),
      noteId: note.id,
      vector: vec,
      model: "text-embedding-3-small",
      dim: vec.length,
      createdAt: now(),
    });
  } catch {
    toast.error("embedding failed — will retry next launch");
  }

  await sleep(GAP_MS);

  if (analysis) {
    try {
      await runAssignBucket(note, analysis);
      onUpdate();
    } catch {
      /* bucket assignment failure is non-critical */
    }
  }

  try {
    await updateProfileOnAnalysis(analysis, note);
  } catch {
    /* profile update failure is non-critical */
  }
}
