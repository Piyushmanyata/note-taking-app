import { useCallback, useEffect, useState } from "react";
import {
  deleteNote,
  listAnalyses,
  listNotesDesc,
  putNote,
  type Analysis,
  type Note,
} from "@/lib/db";
import { now, uid } from "@/lib/utils";

export function useNotesData() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [analyses, setAnalyses] = useState<Map<string, Analysis>>(new Map());

  const refresh = useCallback(async () => {
    const [ns, an] = await Promise.all([listNotesDesc(), listAnalyses()]);
    setNotes(ns);
    setAnalyses(new Map(an.map((a) => [a.noteId, a])));
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const save = useCallback(async (rawText: string): Promise<Note> => {
    const text = rawText.trim();
    const note: Note = {
      id: uid(),
      rawText: text,
      cleanedText: text,
      createdAt: now(),
      updatedAt: now(),
    };
    await putNote(note);
    setNotes((prev) => [note, ...prev]);
    return note;
  }, []);

  const remove = useCallback(async (id: string) => {
    await deleteNote(id);
    setNotes((prev) => prev.filter((n) => n.id !== id));
    setAnalyses((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Map(prev);
      next.delete(id);
      return next;
    });
  }, []);

  return { notes, analyses, save, remove, refresh };
}
