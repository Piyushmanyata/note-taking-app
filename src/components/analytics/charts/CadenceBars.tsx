import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Analysis } from "@/lib/db";
import { AXIS, CYAN, TICK, TOOLTIP_STYLE, TOOLTIP_ITEM_STYLE, TOOLTIP_LABEL_STYLE } from "./theme";
import { Empty } from "./Empty";

export function CadenceBars({ analyses }: { analyses: Analysis[] }) {
  const byDay = new Map<string, number>();
  for (const a of analyses) {
    const d = new Date(a.createdAt).toISOString().slice(0, 10);
    byDay.set(d, (byDay.get(d) ?? 0) + a.wordCount);
  }
  const data = [...byDay.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([d, w]) => ({ d: d.slice(5), w }));
  if (data.length === 0) return <Empty label="no words logged yet" />;
  return (
    <ResponsiveContainer width="100%" height={180}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -22 }}>
        <XAxis
          dataKey="d"
          tick={{ fontSize: 10, fill: TICK }}
          axisLine={{ stroke: AXIS }}
          tickLine={false}
          minTickGap={16}
        />
        <YAxis
          tick={{ fontSize: 10, fill: TICK }}
          axisLine={false}
          tickLine={false}
          width={36}
        />
        <Tooltip
          contentStyle={TOOLTIP_STYLE}
          itemStyle={TOOLTIP_ITEM_STYLE}
          labelStyle={TOOLTIP_LABEL_STYLE}
        />
        <Bar
          dataKey="w"
          name="words"
          fill={CYAN}
          radius={[3, 3, 0, 0]}
          maxBarSize={28}
          isAnimationActive={false}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
