import type { Analysis } from "@/lib/db";
import { Empty } from "./Empty";

export function KeywordCloud({ analyses }: { analyses: Analysis[] }) {
  if (analyses.length === 0) return <Empty label="no keywords yet" />;
  const weights = new Map<string, number>();
  const half = Math.floor(analyses.length / 2);
  const firstHalf = new Map<string, number>();
  const secondHalf = new Map<string, number>();

  analyses.forEach((a, i) => {
    for (const k of a.keywords) {
      weights.set(k.term, (weights.get(k.term) ?? 0) + k.weight);
      const target = i < half ? firstHalf : secondHalf;
      target.set(k.term, (target.get(k.term) ?? 0) + k.weight);
    }
  });

  const top = [...weights.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 24);
  if (top.length === 0) return <Empty label="no keywords yet" />;
  const max = top[0][1];

  return (
    <div className="flex h-[180px] flex-wrap items-center gap-x-3 gap-y-1 overflow-hidden">
      {top.map(([term, w]) => {
        const size = 11 + (w / max) * 16;
        const prev = firstHalf.get(term) ?? 0;
        const next = secondHalf.get(term) ?? 0;
        const rising = next >= prev;
        return (
          <span
            key={term}
            style={{ fontSize: size, color: rising ? "#67e8f9" : "#71717a" }}
            className="lowercase"
          >
            {term}
          </span>
        );
      })}
    </div>
  );
}
