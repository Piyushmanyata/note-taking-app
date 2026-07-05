import {
  db,
  getProfile,
  putProfile,
  listBuckets,
  type Analysis,
  type Note,
  type Profile,
} from "./db";

function defaultProfile(): Profile {
  return {
    id: "singleton",
    moodBaseline: { rollingSentiment: 0, topMoods: [] },
    recurringTopics: [],
    cadencePattern: { byHour: new Array(24).fill(0), byDow: new Array(7).fill(0) },
    bucketDistribution: [],
    totals: { notes: 0, words: 0, streakDays: 0, lastWriteAt: 0 },
    updatedAt: Date.now(),
  };
}

export async function getOrCreateProfile(): Promise<Profile> {
  const existing = await getProfile();
  return existing ?? defaultProfile();
}

function computeStreak(dates: number[]): number {
  if (dates.length === 0) return 0;
  const dayKeys = new Set(
    dates.map((ts) => {
      const d = new Date(ts);
      return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    })
  );
  const sorted = [...dayKeys].sort();
  const last = sorted[sorted.length - 1];
  const [ly, lm, ld] = last.split("-").map(Number);
  let streak = 0;
  const cursor = new Date(ly, lm, ld);
  while (dayKeys.has(
    `${cursor.getFullYear()}-${cursor.getMonth()}-${cursor.getDate()}`
  )) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export async function updateProfileOnAnalysis(
  analysis: Analysis,
  note: Note
): Promise<void> {
  const p = await getOrCreateProfile();

  const alpha = 0.1;
  p.moodBaseline.rollingSentiment =
    p.moodBaseline.rollingSentiment * (1 - alpha) + analysis.sentiment * alpha;

  const moodList = [...p.moodBaseline.topMoods];
  const existing = moodList.find((m) => m.mood === analysis.mood);
  if (existing) existing.count++;
  else moodList.push({ mood: analysis.mood, count: 1 });
  moodList.sort((a, b) => b.count - a.count);
  p.moodBaseline.topMoods = moodList.slice(0, 6);

  const ninetyDaysAgo = Date.now() - 90 * 24 * 60 * 60 * 1000;
  for (const topic of analysis.topics) {
    const existingTopic = p.recurringTopics.find((t) => t.topic === topic);
    if (existingTopic) {
      existingTopic.count++;
      existingTopic.lastSeen = note.createdAt;
    } else {
      p.recurringTopics.push({ topic, count: 1, lastSeen: note.createdAt });
    }
  }
  p.recurringTopics = p.recurringTopics.filter(
    (t) => t.lastSeen >= ninetyDaysAgo || t.count >= 3
  );
  p.recurringTopics.sort((a, b) => b.count - a.count);

  const date = new Date(note.createdAt);
  p.cadencePattern.byHour[date.getHours()]++;
  p.cadencePattern.byDow[date.getDay()]++;

  p.totals.notes++;
  p.totals.words += analysis.wordCount;
  p.totals.lastWriteAt = note.createdAt;

  const allNotes = await db.notes.toArray();
  p.totals.streakDays = computeStreak(allNotes.map((n) => n.createdAt));

  p.updatedAt = Date.now();
  await putProfile(p);
}

export async function updateProfileOnBuckets(): Promise<void> {
  const p = await getOrCreateProfile();
  const buckets = await listBuckets();
  p.bucketDistribution = buckets.map((b) => ({
    bucketId: b.id,
    count: b.count,
  }));
  p.updatedAt = Date.now();
  await putProfile(p);
}
