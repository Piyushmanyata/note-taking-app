import {
  db,
  listAnalyses,
  listBuckets,
  listChats,
  listEmbeddings,
  setMeta,
  type Analysis,
  type Bucket,
  type Chat,
  type Embedding,
  type Note,
  type Profile,
} from "./db";
import { getOrCreateProfile } from "./profile";

type Backup = {
  version: 2;
  exportedAt: number;
  notes: Note[];
  analyses: Analysis[];
  meta: { key: string; value: unknown }[];
  embeddings: Embedding[];
  buckets: Bucket[];
  profile: Profile | null;
  chats: Chat[];
};

export type ImportPreview = {
  added: number;
  overwritten: number;
  orphanAnalyses: number;
};

export type ImportResult = {
  added: number;
  overwritten: number;
  skipped: number;
};

function download(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function dateStamp(): string {
  return new Date().toISOString().slice(0, 10);
}

function parseBackup(text: string): Partial<Backup> {
  return JSON.parse(text) as Partial<Backup>;
}

export async function exportJSON(): Promise<void> {
  const [notes, analyses, meta, embeddings, buckets, chats, profile] =
    await Promise.all([
      db.notes.toArray(),
      db.analyses.toArray(),
      db.meta.toArray(),
      listEmbeddings(),
      listBuckets(),
      listChats(),
      getOrCreateProfile(),
    ]);
  const backup: Backup = {
    version: 2,
    exportedAt: Date.now(),
    notes,
    analyses,
    meta,
    embeddings,
    buckets,
    profile,
    chats,
  };
  download(
    new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" }),
    `space-notes-${dateStamp()}.json`
  );
  await setMeta("lastBackupAt", Date.now());
}

export async function exportMarkdown(): Promise<void> {
  const notes = await db.notes.orderBy("createdAt").reverse().toArray();
  const analyses = await listAnalyses();
  const buckets = await listBuckets();
  const byNote = new Map<string, Analysis>();
  for (const a of analyses) byNote.set(a.noteId, a);
  const bucketByNote = new Map<string, string>();
  for (const b of buckets) {
    for (const nid of b.noteIds) bucketByNote.set(nid, b.label);
  }
  const lines: string[] = ["# Space Notes", ""];
  for (const n of notes) {
    const date = new Date(n.createdAt).toLocaleString();
    lines.push(`## ${date}`, "");
    const bucketLabel = bucketByNote.get(n.id);
    if (bucketLabel) {
      lines.push(`**Bucket:** ${bucketLabel}`, "");
    }
    const an = byNote.get(n.id);
    if (an && an.tags.length) {
      lines.push(`**Tags:** ${an.tags.map((t) => `#${t}`).join(", ")}`, "");
    }
    lines.push(n.cleanedText || n.rawText, "");
  }
  download(
    new Blob([lines.join("\n")], { type: "text/markdown" }),
    `space-notes-${dateStamp()}.md`
  );
  await setMeta("lastBackupAt", Date.now());
}

export async function previewImport(file: File): Promise<ImportPreview> {
  const data = parseBackup(await file.text());
  const incomingNotes = data.notes ?? [];
  const incomingIds = new Set(incomingNotes.map((n) => n.id));
  const existing = await db.notes.toArray();
  const existingIds = new Set(existing.map((n) => n.id));
  let added = 0;
  let overwritten = 0;
  for (const n of incomingNotes) {
    if (existingIds.has(n.id)) overwritten++;
    else added++;
  }
  let orphanAnalyses = 0;
  for (const a of data.analyses ?? []) {
    if (!incomingIds.has(a.noteId)) orphanAnalyses++;
  }
  return { added, overwritten, orphanAnalyses };
}

export async function applyImport(file: File): Promise<ImportResult> {
  const data = parseBackup(await file.text());
  const incomingNotes = data.notes ?? [];
  const incomingIds = new Set(incomingNotes.map((n) => n.id));
  let added = 0;
  let overwritten = 0;
  let skipped = 0;
  await db.transaction(
    "rw",
    [db.notes, db.analyses, db.meta, db.embeddings, db.buckets, db.profile, db.chats],
    async () => {
      for (const n of incomingNotes) {
        const existing = await db.notes.get(n.id);
        await db.notes.put(n);
        if (existing) overwritten++;
        else added++;
      }
      for (const a of data.analyses ?? []) {
        if (!incomingIds.has(a.noteId)) {
          skipped++;
          continue;
        }
        await db.analyses.put(a);
      }
      for (const e of data.embeddings ?? []) {
        if (!incomingIds.has(e.noteId)) {
          skipped++;
          continue;
        }
        await db.embeddings.put(e);
      }
      for (const b of data.buckets ?? []) {
        await db.buckets.put(b);
      }
      if (data.profile) {
        await db.profile.put(data.profile);
      }
      for (const c of data.chats ?? []) {
        await db.chats.put(c);
      }
      for (const m of data.meta ?? []) {
        await db.meta.put(m);
      }
    }
  );
  return { added, overwritten, skipped };
}
