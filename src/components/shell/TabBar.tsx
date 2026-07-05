import { cn } from "@/lib/utils";

export type Tab = "write" | "analytics";

type Props = {
  tab: Tab;
  onChange: (t: Tab) => void;
};

const TABS: Tab[] = ["write", "analytics"];

export function TabBar({ tab, onChange }: Props) {
  return (
    <nav className="sticky bottom-0 z-20 flex border-t border-white/10 bg-black/40 backdrop-blur-md">
      {TABS.map((t) => (
        <button
          key={t}
          onClick={() => onChange(t)}
          className={cn(
            "flex-1 py-3 text-[11px] uppercase tracking-[0.25em] transition",
            tab === t ? "text-fg" : "text-faint hover:text-muted"
          )}
        >
          {t}
        </button>
      ))}
    </nav>
  );
}
