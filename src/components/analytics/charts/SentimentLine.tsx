import {
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Analysis } from "@/lib/db";
import { AXIS, CYAN, GRID, TICK, TOOLTIP_STYLE, TOOLTIP_ITEM_STYLE, TOOLTIP_LABEL_STYLE } from "./theme";
import { Empty } from "./Empty";

export function SentimentLine({ analyses }: { analyses: Analysis[] }) {
  if (analyses.length === 0) return <Empty />;
  const data = [...analyses]
    .reverse()
    .map((a) => ({
      t: new Date(a.createdAt).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      }),
      s: Number(a.sentiment.toFixed(2)),
    }));
  return (
    <ResponsiveContainer width="100%" height={180}>
      <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -26 }}>
        <XAxis
          dataKey="t"
          tick={{ fontSize: 10, fill: TICK }}
          axisLine={{ stroke: AXIS }}
          tickLine={false}
          minTickGap={24}
        />
        <YAxis
          domain={[-1, 1]}
          tick={{ fontSize: 10, fill: TICK }}
          axisLine={false}
          tickLine={false}
          width={32}
        />
        <ReferenceLine y={0} stroke={GRID} />
        <Tooltip
          contentStyle={TOOLTIP_STYLE}
          itemStyle={TOOLTIP_ITEM_STYLE}
          labelStyle={TOOLTIP_LABEL_STYLE}
        />
        <Line
          type="monotone"
          dataKey="s"
          name="sentiment"
          stroke={CYAN}
          strokeWidth={2}
          dot={false}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
