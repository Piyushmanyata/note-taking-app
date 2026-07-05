import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { Analysis } from "@/lib/db";
import { PALETTE, TOOLTIP_STYLE, TOOLTIP_ITEM_STYLE, TOOLTIP_LABEL_STYLE } from "./theme";
import { Empty } from "./Empty";

export function TopicDonut({ analyses }: { analyses: Analysis[] }) {
  const counts = new Map<string, number>();
  for (const a of analyses)
    for (const t of a.topics) counts.set(t, (counts.get(t) ?? 0) + 1);
  const data = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, value]) => ({ name, value }));
  if (data.length === 0) return <Empty label="no topics yet" />;
  return (
    <ResponsiveContainer width="100%" height={180}>
      <PieChart>
        <Pie
          data={data}
          dataKey="value"
          nameKey="name"
          innerRadius={48}
          outerRadius={76}
          stroke="none"
          paddingAngle={2}
          isAnimationActive={false}
        >
          {data.map((_, i) => (
            <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
          ))}
        </Pie>
        <Tooltip
          contentStyle={TOOLTIP_STYLE}
          itemStyle={TOOLTIP_ITEM_STYLE}
          labelStyle={TOOLTIP_LABEL_STYLE}
        />
      </PieChart>
    </ResponsiveContainer>
  );
}
