export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function rafThrottle<A extends unknown[]>(
  fn: (...args: A) => void
): (...args: A) => void {
  let queued = false;
  let lastArgs: A;
  return (...args: A) => {
    lastArgs = args;
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      fn(...lastArgs);
    });
  };
}

export function onVisibilityPause(
  pause: () => void,
  resume: () => void
): () => void {
  const handler = () => {
    if (document.hidden) pause();
    else resume();
  };
  document.addEventListener("visibilitychange", handler);
  return () => document.removeEventListener("visibilitychange", handler);
}

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}
