import type { Analysis } from "@/lib/db";
import { HEATMAP_COLORS } from "./theme";
import { Empty } from "./Empty";

export function WritingHeatmap({ analyses }: { analyses: Analysis[] }) {
  const byDay = new Map<string, number>();
  for (const a of analyses) {
    const d = new Date(a.createdAt).toISOString().slice(0, 10);
    byDay.set(d, (byDay.get(d) ?? 0) + a.wordCount);
  }

  const weeks = 26;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = new Date(today);
  start.setDate(today.getDate() - (weeks - 1) * 7 - today.getDay());

  const cols: { key: string; w: number; future: boolean }[][] = [];
  for (let c = 0; c < weeks; c++) {
    const col: { key: string; w: number; future: boolean }[] = [];
    for (let r = 0; r < 7; r++) {
      const d = new Date(start);
      d.setDate(start.getDate() + c * 7 + r);
      const key = d.toISOString().slice(0, 10);
      col.push({
        key,
        w: byDay.get(key) ?? 0,
        future: d.getTime() > today.getTime(),
      });
    }
    cols.push(col);
  }

  const level = (w: number) =>
    w === 0 ? 0 : w < 50 ? 1 : w < 200 ? 2 : w < 500 ? 3 : 4;

  if (analyses.length === 0) return <Empty label="nothing to heatmap yet" />;

  return (
    <div className="flex gap-[3px] overflow-x-auto pb-1">
      {cols.map((col, ci) => (
        <div key={ci} className="flex flex-col gap-[3px]">
          {col.map((cell) => (
            <div
              key={cell.key}
              title={`${cell.key}: ${cell.w} words`}
              className="h-[11px] w-[11px] rounded-[2px]"
              style={{
                background: cell.future
                  ? "transparent"
                  : HEATMAP_COLORS[level(cell.w)],
              }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
