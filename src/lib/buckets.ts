import {
  BUCKET_PALETTE,
  db,
  listBuckets,
  putBucket,
  type Analysis,
  type Bucket,
  type Note,
} from "./db";
import { assignBucket, refineBuckets } from "./llm";
import { updateProfileOnBuckets } from "./profile";
import { now, uid } from "./utils";

const REFINE_THRESHOLD = 10;
let unbucketedSinceLastRefine = 0;

export async function getRefineThreshold(): Promise<number> {
  return REFINE_THRESHOLD;
}

export async function runRefineBuckets(): Promise<void> {
  const notes = await db.notes.toArray();
  const buckets = await listBuckets();

  const noteData: {
    id: string;
    tags: string[];
    topics: string[];
    keywords: { term: string; weight: number }[];
    sentiment: number;
    mood: string;
    text: string;
  }[] = [];

  for (const n of notes) {
    if (!n.analysisId) continue;
    const analysis = await db.analyses.get(n.analysisId);
    if (!analysis) continue;
    noteData.push({
      id: n.id,
      tags: analysis.tags,
      topics: analysis.topics,
      keywords: analysis.keywords,
      sentiment: analysis.sentiment,
      mood: analysis.mood,
      text: n.cleanedText || n.rawText,
    });
  }

  if (noteData.length === 0) return;

  const currentBuckets = buckets.map((b) => ({
    id: b.id,
    label: b.label,
    description: b.description,
  }));

  const payload = await refineBuckets(currentBuckets, noteData);

  const usedColors = new Set(buckets.map((b) => b.color));
  let colorIdx = 0;
  const labelToExisting = new Map(buckets.map((b) => [b.label, b]));

  const ts = now();
  const newBucketIds: Set<string> = new Set();

  for (const bp of payload.buckets) {
    const existing = labelToExisting.get(bp.label);
    const id = existing?.id ?? uid();
    let color = existing?.color;
    if (!color) {
      while (colorIdx < BUCKET_PALETTE.length && usedColors.has(BUCKET_PALETTE[colorIdx])) {
        colorIdx++;
      }
      color = BUCKET_PALETTE[colorIdx] ?? BUCKET_PALETTE[0];
      usedColors.add(color);
      colorIdx++;
    }

    const bucket: Bucket = {
      id,
      label: bp.label,
      description: bp.description,
      color,
      noteIds: bp.noteIds,
      count: bp.noteIds.length,
      createdAt: existing?.createdAt ?? ts,
      updatedAt: ts,
    };
    await putBucket(bucket);
    newBucketIds.add(id);

    for (const nid of bp.noteIds) {
      await db.notes.update(nid, { bucketId: id });
    }
  }

  const oldBuckets = await listBuckets();
  for (const old of oldBuckets) {
    if (!newBucketIds.has(old.id)) {
      await db.buckets.delete(old.id);
    }
  }

  unbucketedSinceLastRefine = 0;
  await updateProfileOnBuckets();
}

export async function runAssignBucket(
  note: Note,
  analysis: Analysis
): Promise<void> {
  const buckets = await listBuckets();
  if (buckets.length === 0) {
    unbucketedSinceLastRefine++;
    if (unbucketedSinceLastRefine >= REFINE_THRESHOLD) {
      await runRefineBuckets();
    }
    return;
  }

  try {
    const payload = await assignBucket(
      buckets.map((b) => ({
        id: b.id,
        label: b.label,
        description: b.description,
      })),
      {
        tags: analysis.tags,
        topics: analysis.topics,
        keywords: analysis.keywords,
        sentiment: analysis.sentiment,
        mood: analysis.mood,
        text: note.cleanedText || note.rawText,
      }
    );

    if (payload.bucketId === "new") {
      unbucketedSinceLastRefine++;
      if (unbucketedSinceLastRefine >= REFINE_THRESHOLD) {
        await runRefineBuckets();
      }
      return;
    }

    const bucket = buckets.find((b) => b.id === payload.bucketId);
    if (!bucket) {
      unbucketedSinceLastRefine++;
      return;
    }

    if (!bucket.noteIds.includes(note.id)) {
      bucket.noteIds.push(note.id);
      bucket.count = bucket.noteIds.length;
      bucket.updatedAt = now();
      await putBucket(bucket);
    }
    await db.notes.update(note.id, { bucketId: bucket.id });
  } catch {
    unbucketedSinceLastRefine++;
    if (unbucketedSinceLastRefine >= REFINE_THRESHOLD) {
      await runRefineBuckets();
    }
  }
}
