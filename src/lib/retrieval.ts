import {
  db,
  listEmbeddings,
  listBuckets,
  type Note,
} from "./db";
import { embedNote } from "./llm";

export type RetrievedNote = {
  noteId: string;
  cleanedText: string;
  createdAt: number;
  tags: string[];
  bucketLabel: string | null;
  score: number;
};

function cosine(a: Float32Array, b: Float32Array): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

export async function retrieve(
  query: string,
  k: number = 10
): Promise<RetrievedNote[]> {
  const queryVec = await embedNote(query);
  const embeddings = await listEmbeddings();
  if (embeddings.length === 0) return [];

  const scored: { noteId: string; score: number }[] = [];
  for (const e of embeddings) {
    if (!e.vector || e.vector.length === 0) continue;
    const score = cosine(queryVec, e.vector);
    scored.push({ noteId: e.noteId, score });
  }
  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, k);

  const buckets = await listBuckets();
  const bucketMap = new Map<string, string>();
  for (const b of buckets) {
    for (const nid of b.noteIds) bucketMap.set(nid, b.label);
  }

  const results: RetrievedNote[] = [];
  for (const { noteId, score } of top) {
    const note = await db.notes.get(noteId);
    if (!note) continue;
    let tags: string[] = [];
    if (note.analysisId) {
      const analysis = await db.analyses.get(note.analysisId);
      if (analysis) tags = analysis.tags;
    }
    results.push({
      noteId,
      cleanedText: note.cleanedText || note.rawText,
      createdAt: note.createdAt,
      tags,
      bucketLabel: bucketMap.get(noteId) ?? null,
      score,
    });
  }
  return results;
}

export function buildContextBlock(notes: RetrievedNote[], maxTokens: number = 6000): string {
  const lines: string[] = [];
  let approxTokens = 0;
  for (const n of notes) {
    const date = new Date(n.createdAt).toISOString().slice(0, 10);
    const tags = n.tags.length > 0 ? ` #${n.tags.join(" #")}` : "";
    const bucket = n.bucketLabel ? ` [${n.bucketLabel}]` : "";
    const text = n.cleanedText.slice(0, 400);
    const line = `Note ${date}${bucket}${tags}: ${text}`;
    const lineTokens = Math.ceil(line.length / 4);
    if (approxTokens + lineTokens > maxTokens) break;
    approxTokens += lineTokens;
    lines.push(line);
  }
  return lines.join("\n");
}

export function buildProfilePreamble(profile: {
  totals: { notes: number; words: number };
  moodBaseline: { rollingSentiment: number; topMoods: { mood: string; count: number }[] };
  recurringTopics: { topic: string; count: number }[];
  cadencePattern: { byHour: number[]; byDow: number[] };
}): string {
  const sentiment =
    profile.moodBaseline.rollingSentiment > 0.2
      ? "positive"
      : profile.moodBaseline.rollingSentiment < -0.2
        ? "negative"
        : "neutral";
  const topMoods = profile.moodBaseline.topMoods
    .slice(0, 3)
    .map((m) => m.mood)
    .join(", ");
  const topTopics = profile.recurringTopics
    .slice(0, 5)
    .map((t) => t.topic)
    .join(", ");
  const peakHour = profile.cadencePattern.byHour.indexOf(
    Math.max(...profile.cadencePattern.byHour)
  );
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const peakDay = days[
    profile.cadencePattern.byDow.indexOf(Math.max(...profile.cadencePattern.byDow))
  ];

  return `The user has written ${profile.totals.notes} notes (${profile.totals.words} words). Their mood baseline is ${sentiment} (top moods: ${topMoods || "unknown"}). They write most on ${peakDay} around ${peakHour}:00. Their recurring topics are: ${topTopics || "none yet"}.`;
}

export type { Note };
