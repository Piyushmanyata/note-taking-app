import type { Bucket } from "@/lib/db";
import { cn } from "@/lib/utils";

type Props = {
  buckets: Bucket[];
  onFilter: (bucketId: string | null) => void;
  activeFilter: string | null;
};

export function BucketsPanel({ buckets, onFilter, activeFilter }: Props) {
  const allActive = activeFilter === null;

  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        onClick={() => onFilter(null)}
        className={cn(
          "rounded-full border px-3 py-1 text-xs transition",
          allActive
            ? "border-accent-cyan/40 bg-white/[0.06] text-fg"
            : "border-white/10 bg-white/[0.03] text-muted hover:text-fg"
        )}
      >
        All notes
      </button>
      {buckets.map((b) => {
        const active = activeFilter === b.id;
        return (
          <button
            key={b.id}
            type="button"
            onClick={() => onFilter(b.id)}
            style={{ borderLeft: `2px solid ${b.color}` }}
            className={cn(
              "flex w-[180px] flex-col gap-0.5 rounded-lg border p-3 text-left transition",
              active
                ? "border-accent-cyan/40 bg-white/[0.06]"
                : "border-white/10 bg-white/[0.03] hover:bg-white/[0.05]"
            )}
          >
            <span className="truncate text-sm text-fg">{b.label}</span>
            {b.description && (
              <span className="line-clamp-2 text-xs text-faint">
                {b.description}
              </span>
            )}
            <span className="text-xs text-muted">{b.count} notes</span>
          </button>
        );
      })}
    </div>
  );
}
