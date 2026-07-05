import { z } from "zod";

const MODEL = "nvidia/nemotron-3-ultra-550b-a55b:free";
const EMBEDDING_MODEL = "text-embedding-3-small";
const CHAT_ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";
const EMBED_ENDPOINT = "https://openrouter.ai/api/v1/embeddings";

const CLEANUP_SYSTEM = `You are a light editor for a personal notes app. Tighten phrasing, remove filler and redundancy, fix grammar, and add minimal paragraph breaks for readability. Preserve the author's voice, tone, and meaning exactly. Never add new information. Return ONLY the cleaned text, no preamble, no quotes.`;

const ANALYSIS_SYSTEM = `You are an analyzer for a personal journal. Read the note and return STRICT JSON only, no prose, no markdown fences. Schema:
{
  "sentiment": number,
  "mood": string,
  "topics": string[],
  "tags": string[],
  "keywords": [{ "term": string, "weight": number }]
}`;

const BUCKET_REFINE_SYSTEM = `You are a clustering engine for a personal journal. You will receive the current buckets (if any) and a JSON array of note analyses (each with tags, topics, keywords, sentiment, mood, and a truncated cleaned text). Produce 3–8 buckets that group the notes into emergent, recurring themes.

Rules:
- Labels must be GENERAL enough to recur across future notes but PERSONAL enough to fit this user's actual content. Think "Friction", "Flow", "People", "Wonder", not "Tuesday meeting", not "Thoughts".
- Reuse existing bucket labels where they still fit. Evolve them where the content has shifted. Merge buckets that converged. Split buckets that diverged.
- Every note must belong to EXACTLY one bucket.
- Return STRICT JSON only, no prose, no markdown fences. Schema:
{
  "buckets": [
    {
      "label": string,
      "description": string,
      "noteIds": string[]
    }
  ]
}`;

const BUCKET_ASSIGN_SYSTEM = `You assign a single note to one of the user's existing buckets. Given the note's analysis and the current bucket set (label + description), return the id of the single best-fitting bucket, or "new" if no existing bucket fits and a new one is warranted. Return STRICT JSON only: { "bucketId": string }`;

const CHAT_SYSTEM = `You are the user's quiet thinking partner. You have access to excerpts from their past notes (provided below as context). Speak plainly and briefly, in second person. Reflect patterns, answer questions, surface connections between notes. Never invent notes that aren't in the context — if you're unsure whether something was written, say so. You cannot create, edit, or delete notes. Markdown is allowed.`;

export const analysisSchema = z.object({
  sentiment: z.number().min(-1).max(1),
  mood: z.string(),
  topics: z.array(z.string()),
  tags: z.array(z.string()),
  keywords: z.array(
    z.object({ term: z.string(), weight: z.number().min(0).max(1) })
  ),
});

export type AnalysisPayload = z.infer<typeof analysisSchema>;

export const bucketRefineSchema = z.object({
  buckets: z.array(
    z.object({
      label: z.string(),
      description: z.string(),
      noteIds: z.array(z.string()),
    })
  ),
});

export type BucketRefinePayload = z.infer<typeof bucketRefineSchema>;

export const bucketAssignSchema = z.object({
  bucketId: z.string(),
});

export type BucketAssignPayload = z.infer<typeof bucketAssignSchema>;

export type ChatMessagePayload = {
  role: "system" | "user" | "assistant";
  content: string;
};

function getKey(): string {
  const key = import.meta.env.VITE_OPENROUTER_API_KEY;
  if (!key) {
    throw new Error(
      "Missing VITE_OPENROUTER_API_KEY. Add it to .env.local — see .env.example."
    );
  }
  return key;
}

function headers(): Record<string, string> {
  return {
    Authorization: `Bearer ${getKey()}`,
    "Content-Type": "application/json",
    "HTTP-Referer": window.location.origin,
    "X-Title": "Space Notes",
  };
}

async function chat(
  system: string,
  user: string,
  signal: AbortSignal
): Promise<string> {
  const res = await fetch(CHAT_ENDPOINT, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      model: MODEL,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
    signal,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`OpenRouter ${res.status}: ${text.slice(0, 200)}`);
  }
  const data = await res.json();
  return data?.choices?.[0]?.message?.content ?? "";
}

function withTimeout<T>(
  fn: (signal: AbortSignal) => Promise<T>,
  ms: number
): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  return fn(ctrl.signal).finally(() => clearTimeout(timer));
}

function stripFences(raw: string): string {
  let s = raw.trim();
  if (s.startsWith("```")) {
    s = s
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/```\s*$/i, "")
      .trim();
  }
  return s;
}

export async function cleanupNote(rawText: string): Promise<string> {
  return withTimeout((signal) => chat(CLEANUP_SYSTEM, rawText, signal), 45000);
}

export async function analyzeNote(
  cleanedText: string
): Promise<AnalysisPayload> {
  return withTimeout(async (signal) => {
    const raw = await chat(ANALYSIS_SYSTEM, cleanedText, signal);
    const json = JSON.parse(stripFences(raw));
    return analysisSchema.parse(json);
  }, 45000);
}

export async function embedNote(text: string): Promise<Float32Array> {
  return withTimeout(async (signal) => {
    const res = await fetch(EMBED_ENDPOINT, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({ model: EMBEDDING_MODEL, input: text }),
      signal,
    });
    if (!res.ok) {
      const t = await res.text().catch(() => "");
      throw new Error(`Embedding ${res.status}: ${t.slice(0, 200)}`);
    }
    const data = await res.json();
    const vec: number[] = data?.data?.[0]?.embedding ?? [];
    return new Float32Array(vec);
  }, 30000);
}

export async function refineBuckets(
  currentBuckets: { id: string; label: string; description: string }[],
  notes: {
    id: string;
    tags: string[];
    topics: string[];
    keywords: { term: string; weight: number }[];
    sentiment: number;
    mood: string;
    text: string;
  }[]
): Promise<BucketRefinePayload> {
  return withTimeout(async (signal) => {
    const user = JSON.stringify({
      currentBuckets: currentBuckets.map((b) => ({
        id: b.id,
        label: b.label,
        description: b.description,
      })),
      notes: notes.map((n) => ({
        id: n.id,
        tags: n.tags,
        topics: n.topics,
        keywords: n.keywords,
        sentiment: n.sentiment,
        mood: n.mood,
        text: n.text.slice(0, 200),
      })),
    });
    const raw = await chat(BUCKET_REFINE_SYSTEM, user, signal);
    const json = JSON.parse(stripFences(raw));
    return bucketRefineSchema.parse(json);
  }, 60000);
}

export async function assignBucket(
  buckets: { id: string; label: string; description: string }[],
  analysis: {
    tags: string[];
    topics: string[];
    keywords: { term: string; weight: number }[];
    sentiment: number;
    mood: string;
    text: string;
  }
): Promise<BucketAssignPayload> {
  return withTimeout(async (signal) => {
    const user = JSON.stringify({
      buckets: buckets.map((b) => ({
        id: b.id,
        label: b.label,
        description: b.description,
      })),
      analysis: {
        tags: analysis.tags,
        topics: analysis.topics,
        keywords: analysis.keywords,
        sentiment: analysis.sentiment,
        mood: analysis.mood,
        text: analysis.text.slice(0, 400),
      },
    });
    const raw = await chat(BUCKET_ASSIGN_SYSTEM, user, signal);
    const json = JSON.parse(stripFences(raw));
    return bucketAssignSchema.parse(json);
  }, 20000);
}

export async function chatComplete(
  messages: ChatMessagePayload[],
  onToken: (token: string) => void,
  signal: AbortSignal
): Promise<string> {
  const res = await fetch(CHAT_ENDPOINT, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      model: MODEL,
      messages: [{ role: "system", content: CHAT_SYSTEM }, ...messages],
      stream: true,
    }),
    signal,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`OpenRouter ${res.status}: ${text.slice(0, 200)}`);
  }
  const reader = res.body?.getReader();
  if (!reader) throw new Error("No response body");
  const decoder = new TextDecoder();
  let buffer = "";
  let full = "";

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || !trimmed.startsWith("data:")) continue;
      const data = trimmed.slice(5).trim();
      if (data === "[DONE]") continue;
      try {
        const json = JSON.parse(data);
        const token = json?.choices?.[0]?.delta?.content ?? "";
        if (token) {
          full += token;
          onToken(token);
        }
      } catch {
        /* skip malformed chunks */
      }
    }
  }
  return full;
}
