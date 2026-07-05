import { type ReactNode, useMemo, useState } from "react";
import type { Analysis, Bucket, Profile } from "@/lib/db";
import { cn } from "@/lib/utils";
import { CadenceBars } from "./charts/CadenceBars";
import { KeywordCloud } from "./charts/KeywordCloud";
import { SentimentLine } from "./charts/SentimentLine";
import { TagTrends } from "./charts/TagTrends";
import { TopicDonut } from "./charts/TopicDonut";
import { WritingHeatmap } from "./charts/WritingHeatmap";
import { BucketsPanel } from "@/components/buckets/BucketsPanel";
import { ProfilePanel } from "./ProfilePanel";

const RANGES = [
  { id: "7d", label: "7d", ms: 7 * 86_400_000 },
  { id: "30d", label: "30d", ms: 30 * 86_400_000 },
  { id: "90d", label: "90d", ms: 90 * 86_400_000 },
  { id: "all", label: "all", ms: Infinity },
] as const;

type RangeId = (typeof RANGES)[number]["id"];

type Props = {
  analyses: Map<string, Analysis>;
  buckets: Bucket[];
  profile: Profile | null;
  onBucketFilter: (id: string | null) => void;
};

export function AnalyticsView({
  analyses,
  buckets,
  profile,
  onBucketFilter,
}: Props) {
  const [range, setRange] = useState<RangeId>("30d");
  const [activeBucket, setActiveBucket] = useState<string | null>(null);

  const r = RANGES.find((x) => x.id === range)!;
  const filtered = useMemo(() => {
    if (analyses.size === 0) return [];
    const cutoff = Date.now() - r.ms;
    return [...analyses.values()].filter((a) => a.createdAt >= cutoff);
  }, [analyses, r]);

  const handleBucketClick = (id: string | null) => {
    setActiveBucket(id);
    onBucketFilter(id);
  };

  if (analyses.size === 0) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col items-center justify-center gap-3 px-4 py-24 text-center">
        <p className="text-xs tracking-[0.3em] text-faint">ANALYTICS</p>
        <p className="text-sm text-muted">
          write a few notes and your patterns will chart themselves here.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl h-full overflow-y-auto px-4 pb-28 pt-5 scrollbar-thin">
      <div className="mb-5 flex items-center justify-between">
        <p className="text-xs tracking-[0.3em] text-faint">ANALYTICS</p>
        <div className="flex gap-0.5 rounded-lg border border-white/10 p-0.5">
          {RANGES.map((x) => (
            <button
              key={x.id}
              onClick={() => setRange(x.id)}
              className={cn(
                "rounded-md px-2.5 py-1 text-[11px] transition",
                range === x.id
                  ? "bg-white/10 text-fg"
                  : "text-faint hover:text-muted"
              )}
            >
              {x.label}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        <ChartCard title="Mood over time">
          <SentimentLine analyses={filtered} />
        </ChartCard>
        <ChartCard title="Topics">
          <TopicDonut analyses={filtered} />
        </ChartCard>
        <ChartCard title="Cadence · words/day">
          <CadenceBars analyses={filtered} />
        </ChartCard>
        <ChartCard title="Writing heatmap">
          <WritingHeatmap analyses={filtered} />
        </ChartCard>
        <ChartCard title="Keywords">
          <KeywordCloud analyses={filtered} />
        </ChartCard>
        <ChartCard title="Tag trends">
          <TagTrends analyses={filtered} />
        </ChartCard>
      </div>

      {buckets.length > 0 && (
        <div className="mt-5">
          <h3 className="mb-3 text-[11px] uppercase tracking-[0.2em] text-faint">
            Buckets
          </h3>
          <BucketsPanel
            buckets={buckets}
            onFilter={handleBucketClick}
            activeFilter={activeBucket}
          />
        </div>
      )}

      <div className="mt-5">
        <h3 className="mb-3 text-[11px] uppercase tracking-[0.2em] text-faint">
          Your patterns
        </h3>
        <ProfilePanel profile={profile} />
      </div>
    </div>
  );
}

function ChartCard({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-white/10 bg-white/[0.03] p-4 backdrop-blur-sm">
      <h3 className="mb-3 text-[11px] uppercase tracking-[0.2em] text-faint">
        {title}
      </h3>
      {children}
    </section>
  );
}
