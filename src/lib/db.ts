import Dexie, { type Table } from "dexie";

export type Note = {
  id: string;
  rawText: string;
  cleanedText: string;
  cleanedAt?: number;
  analysisId?: string;
  bucketId?: string;
  createdAt: number;
  updatedAt: number;
};

export type Analysis = {
  id: string;
  noteId: string;
  sentiment: number;
  mood: string;
  topics: string[];
  tags: string[];
  keywords: { term: string; weight: number }[];
  wordCount: number;
  createdAt: number;
};

export type Embedding = {
  id: string;
  noteId: string;
  vector: Float32Array;
  model: string;
  dim: number;
  createdAt: number;
};

export type Bucket = {
  id: string;
  label: string;
  description: string;
  color: string;
  noteIds: string[];
  count: number;
  createdAt: number;
  updatedAt: number;
};

export type Profile = {
  id: "singleton";
  moodBaseline: {
    rollingSentiment: number;
    topMoods: { mood: string; count: number }[];
  };
  recurringTopics: { topic: string; count: number; lastSeen: number }[];
  cadencePattern: { byHour: number[]; byDow: number[] };
  bucketDistribution: { bucketId: string; count: number }[];
  totals: { notes: number; words: number; streakDays: number; lastWriteAt: number };
  updatedAt: number;
};

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  ts: number;
};

export type Chat = {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
};

type MetaRow = { key: string; value: unknown };

export const BUCKET_PALETTE = [
  "#67E8F9",
  "#A78BFA",
  "#93C5FD",
  "#F472B6",
  "#6EE7B7",
  "#FBBF24",
  "#E879F9",
  "#94A3B8",
] as const;

class SpaceNotesDB extends Dexie {
  notes!: Table<Note, string>;
  analyses!: Table<Analysis, string>;
  meta!: Table<MetaRow, string>;
  embeddings!: Table<Embedding, string>;
  buckets!: Table<Bucket, string>;
  profile!: Table<Profile, string>;
  chats!: Table<Chat, string>;

  constructor() {
    super("space-notes");
    this.version(1).stores({
      notes: "id, createdAt",
      analyses: "id, noteId, createdAt",
      meta: "key",
    });
    this.version(2).stores({
      notes: "id, createdAt, bucketId",
      analyses: "id, noteId, createdAt",
      meta: "key",
      embeddings: "id, noteId",
      buckets: "id",
      profile: "id",
      chats: "id, createdAt",
    });
  }
}

export const db = new SpaceNotesDB();

export async function listNotesDesc(): Promise<Note[]> {
  return db.notes.orderBy("createdAt").reverse().toArray();
}

export async function putNote(note: Note): Promise<void> {
  await db.notes.put(note);
}

export async function deleteNote(id: string): Promise<void> {
  const n = await db.notes.get(id);
  if (n?.analysisId) await db.analyses.delete(n.analysisId);
  await db.embeddings.where("noteId").equals(id).delete();
  await db.notes.delete(id);
}

export async function putAnalysis(a: Analysis): Promise<void> {
  await db.analyses.put(a);
  await db.notes.update(a.noteId, { analysisId: a.id });
}

export async function getAnalysisForNote(
  noteId: string
): Promise<Analysis | undefined> {
  const note = await db.notes.get(noteId);
  if (!note?.analysisId) return undefined;
  return db.analyses.get(note.analysisId);
}

export async function listAnalyses(): Promise<Analysis[]> {
  return db.analyses.orderBy("createdAt").reverse().toArray();
}

export async function getMeta<T>(key: string): Promise<T | undefined> {
  const row = await db.meta.get(key);
  return row?.value as T | undefined;
}

export async function setMeta<T>(key: string, value: T): Promise<void> {
  await db.meta.put({ key, value });
}

export async function putEmbedding(e: Embedding): Promise<void> {
  await db.embeddings.put(e);
}

export async function getEmbeddingForNote(
  noteId: string
): Promise<Embedding | undefined> {
  return db.embeddings.where("noteId").equals(noteId).first();
}

export async function listEmbeddings(): Promise<Embedding[]> {
  return db.embeddings.toArray();
}

export async function listBuckets(): Promise<Bucket[]> {
  return db.buckets.toArray();
}

export async function putBucket(b: Bucket): Promise<void> {
  await db.buckets.put(b);
}

export async function deleteAllBuckets(): Promise<void> {
  await db.buckets.clear();
}

export async function getProfile(): Promise<Profile | undefined> {
  return db.profile.get("singleton");
}

export async function putProfile(p: Profile): Promise<void> {
  await db.profile.put(p);
}

export async function listChats(): Promise<Chat[]> {
  return db.chats.orderBy("updatedAt").reverse().toArray();
}

export async function putChat(c: Chat): Promise<void> {
  await db.chats.put(c);
}

export async function deleteChat(id: string): Promise<void> {
  await db.chats.delete(id);
}

export async function deleteAllChats(): Promise<void> {
  await db.chats.clear();
}
