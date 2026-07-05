import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Analysis } from "@/lib/db";
import { AXIS, PALETTE, TICK, TOOLTIP_STYLE, TOOLTIP_ITEM_STYLE, TOOLTIP_LABEL_STYLE } from "./theme";
import { Empty } from "./Empty";

export function TagTrends({ analyses }: { analyses: Analysis[] }) {
  const tagTotals = new Map<string, number>();
  for (const a of analyses)
    for (const t of a.tags) tagTotals.set(t, (tagTotals.get(t) ?? 0) + 1);
  const topTags = [...tagTotals.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([t]) => t);
  if (topTags.length === 0) return <Empty label="no tags yet" />;

  const sorted = [...analyses].reverse();
  const weeks = new Map<string, Record<string, number>>();
  const weekKeys: string[] = [];
  for (const a of sorted) {
    const d = new Date(a.createdAt);
    d.setHours(0, 0, 0, 0);
    const wk = String(Math.floor(d.getTime() / (7 * 86400000)));
    if (!weeks.has(wk)) {
      weeks.set(wk, {});
      weekKeys.push(wk);
    }
    const bin = weeks.get(wk)!;
    for (const t of a.tags)
      if (topTags.includes(t)) bin[t] = (bin[t] ?? 0) + 1;
  }
  const data = weekKeys.map((k, i) => ({ wk: `w${i + 1}`, ...weeks.get(k) }));

  return (
    <ResponsiveContainer width="100%" height={180}>
      <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -26 }}>
        <XAxis
          dataKey="wk"
          tick={{ fontSize: 10, fill: TICK }}
          axisLine={{ stroke: AXIS }}
          tickLine={false}
          minTickGap={20}
        />
        <YAxis
          tick={{ fontSize: 10, fill: TICK }}
          axisLine={false}
          tickLine={false}
          allowDecimals={false}
          width={32}
        />
        <Tooltip
          contentStyle={TOOLTIP_STYLE}
          itemStyle={TOOLTIP_ITEM_STYLE}
          labelStyle={TOOLTIP_LABEL_STYLE}
        />
        {topTags.map((t, i) => (
          <Line
            key={t}
            type="monotone"
            dataKey={t}
            stroke={PALETTE[i % PALETTE.length]}
            strokeWidth={1.8}
            dot={false}
            isAnimationActive={false}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
