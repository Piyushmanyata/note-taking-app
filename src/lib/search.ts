import type { Analysis, Note } from "./db";

const STOPWORDS = new Set([
  "the", "a", "an", "and", "or", "but", "if", "then", "of", "to", "in", "on",
  "at", "for", "is", "it", "this", "that", "i", "im", "you", "my", "me", "we",
  "was", "were", "be", "been", "so", "just", "very", "really", "with", "from",
  "as", "by", "not", "no", "do", "did", "have", "has", "had", "they", "he",
  "she", "them", "his", "her", "its", "are", "am", "been", "being",
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

export type SearchIndex = Map<string, Map<string, number>>;

export function buildIndex(
  notes: Note[],
  analyses: Map<string, Analysis>
): SearchIndex {
  const idx: SearchIndex = new Map();
  for (const note of notes) {
    const tags = analyses.get(note.id)?.tags ?? [];
    const tokens = tokenize(
      `${note.rawText} ${note.cleanedText} ${tags.join(" ")}`
    );
    const freq = new Map<string, number>();
    for (const t of tokens) freq.set(t, (freq.get(t) ?? 0) + 1);
    idx.set(note.id, freq);
  }
  return idx;
}

export function query(
  index: SearchIndex,
  q: string
): { noteId: string; score: number }[] {
  const terms = tokenize(q);
  if (terms.length === 0) return [];
  const results: { noteId: string; score: number }[] = [];
  for (const [noteId, freq] of index) {
    let score = 0;
    for (const term of terms) score += freq.get(term) ?? 0;
    if (score > 0) results.push({ noteId, score });
  }
  results.sort((a, b) => b.score - a.score);
  return results;
}
