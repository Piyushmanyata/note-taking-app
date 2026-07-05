import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Scene } from "./scene";
import { onVisibilityPause } from "@/lib/motion";

type CanvasAPI = {
  emitSparkGraded: (x: number, y: number, key: string) => void;
  emitRing: (x: number, y: number) => void;
  emitCrystal: (x: number, y: number, char: string) => void;
  triggerBlackHole: (
    glyphs: { x: number; y: number }[],
    cx: number,
    cy: number
  ) => void;
  setMood: (sentiment: number) => void;
  setPointer: (x: number, y: number) => void;
  triggerMilestoneComet: () => void;
  nudge: (n: number) => void;
  getComboCharge: () => number;
};

const CanvasCtx = createContext<CanvasAPI | null>(null);

export function useCanvas(): CanvasAPI | null {
  return useContext(CanvasCtx);
}

export function SpaceCanvas({
  children,
  reduced,
}: {
  children: ReactNode;
  reduced: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<Scene | null>(null);
  const [api, setApi] = useState<CanvasAPI | null>(null);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const scene = new Scene(window.innerWidth, window.innerHeight, dpr, reduced);
    sceneRef.current = scene;

    const syncSize = () => {
      const d = Math.min(window.devicePixelRatio || 1, 2);
      scene.resize(window.innerWidth, window.innerHeight, d);
      canvas.width = Math.floor(window.innerWidth * d);
      canvas.height = Math.floor(window.innerHeight * d);
      canvas.style.width = window.innerWidth + "px";
      canvas.style.height = window.innerHeight + "px";
    };
    syncSize();

    setApi({
      emitSparkGraded: (x, y, key) => scene.emitSparkGraded(x, y, key),
      emitRing: (x, y) => scene.emitRing(x, y),
      emitCrystal: (x, y, char) => scene.emitCrystal(x, y, char),
      triggerBlackHole: (glyphs, cx, cy) =>
        scene.triggerBlackHole(glyphs, cx, cy),
      setMood: (sentiment) => scene.setMood(sentiment),
      setPointer: (x, y) => scene.setPointer(x, y),
      triggerMilestoneComet: () => scene.triggerMilestoneComet(),
      nudge: (n) => scene.nudge(n),
      getComboCharge: () => scene.comboCharge,
    });

    let raf = 0;
    let last = performance.now();
    let running = true;
    const loop = (t: number) => {
      if (!running) return;
      const dt = Math.min(t - last, 50);
      last = t;
      scene.update(dt, t);
      scene.draw(ctx);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    let resizeTimer: number | undefined;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(syncSize, 150);
    };
    window.addEventListener("resize", onResize);

    const onPointerMove = (e: PointerEvent) => {
      scene.setPointer(e.clientX, e.clientY);
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    const cleanupVis = onVisibilityPause(
      () => {
        running = false;
        cancelAnimationFrame(raf);
      },
      () => {
        if (!running) {
          running = true;
          last = performance.now();
          raf = requestAnimationFrame(loop);
        }
      }
    );

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      window.clearTimeout(resizeTimer);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointerMove);
      cleanupVis();
    };
  }, [reduced]);

  return (
    <CanvasCtx.Provider value={api}>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
      />
      <div className="relative z-10">{children}</div>
    </CanvasCtx.Provider>
  );
}
