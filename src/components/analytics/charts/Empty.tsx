export function Empty({ label = "no data yet" }: { label?: string }) {
  return (
    <div className="grid h-[180px] place-items-center text-xs text-faint">
      {label}
    </div>
  );
}
