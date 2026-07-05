import { motion } from "framer-motion";
import type { Profile } from "@/lib/db";

type Props = {
  profile: Profile | null;
};

const DAYS = ["S", "M", "T", "W", "T", "F", "S"];
const CYAN_RGB = "103, 232, 249";

export function ProfilePanel({ profile }: Props) {
  if (!profile) {
    return (
      <p className="py-10 text-center text-xs text-faint">
        your patterns will appear as you write
      </p>
    );
  }

  const { totals, moodBaseline, cadencePattern, recurringTopics } = profile;
  const sentiment = moodBaseline.rollingSentiment;
  const trend =
    sentiment > 0.2 ? "positive" : sentiment < -0.2 ? "negative" : "neutral";

  const { byDow, byHour } = cadencePattern;
  let maxIntensity = 0;
  for (let d = 0; d < byDow.length; d++) {
    for (let h = 0; h < byHour.length; h++) {
      const v = (byDow[d] ?? 0) * (byHour[h] ?? 0);
      if (v > maxIntensity) maxIntensity = v;
    }
  }

  const topTopics = recurringTopics.slice(0, 5);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className="rounded-lg border border-white/10 bg-white/[0.03] p-4"
    >
      <div className="flex gap-6">
        <Stat value={totals.notes} label="notes" />
        <Stat value={totals.words} label="words" />
        <Stat value={totals.streakDays} label="streak" />
      </div>

      <div className="mt-4">
        <p className="text-xs text-faint">
          mood: <span className="text-muted">{trend}</span>
        </p>
        {moodBaseline.topMoods.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {moodBaseline.topMoods.map((m) => (
              <span
                key={m.mood}
                className="rounded-full border border-white/10 px-2 py-0.5 text-xs text-muted"
              >
                {m.mood}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="mt-4">
        <p className="mb-1.5 text-[11px] uppercase tracking-[0.2em] text-faint">
          cadence
        </p>
        <div className="flex flex-col gap-[1px]">
          {DAYS.map((dayLabel, d) => (
            <div key={d} className="flex items-center gap-[3px] leading-none">
              <span className="w-[8px] text-[8px] text-faint">{dayLabel}</span>
              <div className="flex gap-[1px]">
                {byHour.map((hv, h) => {
                  const intensity = (byDow[d] ?? 0) * (hv ?? 0);
                  const opacity =
                    maxIntensity > 0 ? (intensity / maxIntensity) * 0.9 : 0;
                  return (
                    <div
                      key={h}
                      style={{
                        width: 2,
                        height: 2,
                        backgroundColor: `rgba(${CYAN_RGB}, ${opacity})`,
                      }}
                    />
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {topTopics.length > 0 && (
        <div className="mt-4">
          <p className="mb-1.5 text-[11px] uppercase tracking-[0.2em] text-faint">
            recurring topics
          </p>
          <div className="flex flex-wrap gap-1.5">
            {topTopics.map((t) => (
              <span
                key={t.topic}
                className="rounded-full border border-white/10 px-2 py-0.5 text-xs text-accent-violet/80"
              >
                {t.topic}
              </span>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex flex-col">
      <span className="text-lg text-fg">{value}</span>
      <span className="text-xs text-faint">{label}</span>
    </div>
  );
}
