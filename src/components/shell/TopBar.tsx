import { Search, Settings } from "lucide-react";

type Props = {
  onSearch: () => void;
  onSettings: () => void;
};

export function TopBar({ onSearch, onSettings }: Props) {
  return (
    <header className="sticky top-0 z-20 flex items-center justify-between border-b border-white/10 bg-black/40 px-4 py-3 backdrop-blur-md">
      <h1 className="select-none text-xs font-medium tracking-[0.3em] text-muted">
        SPACE&nbsp;NOTES
      </h1>
      <div className="flex items-center gap-1">
        <button
          onClick={onSearch}
          aria-label="Search notes"
          className="grid h-8 w-8 place-items-center rounded-md text-muted transition hover:bg-white/5 hover:text-fg"
        >
          <Search className="h-4 w-4" />
        </button>
        <button
          onClick={onSettings}
          aria-label="Settings"
          className="grid h-8 w-8 place-items-center rounded-md text-muted transition hover:bg-white/5 hover:text-fg"
        >
          <Settings className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
