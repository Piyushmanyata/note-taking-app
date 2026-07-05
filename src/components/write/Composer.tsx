import { useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent } from "react";
import { useCanvas } from "@/components/canvas/SpaceCanvas";
import { getCaretCoordinates, getGlyphPositions } from "@/lib/caret";
import { rafThrottle } from "@/lib/motion";

export function Composer({ onSave }: { onSave: (text: string) => void }) {
  const [value, setValue] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvas = useCanvas();
  const canvasRef = useRef(canvas);
  canvasRef.current = canvas;

  const sparkRef = useRef<((x: number, y: number, key: string) => void) | null>(null);
  if (!sparkRef.current) {
    sparkRef.current = rafThrottle((x: number, y: number, key: string) =>
      canvasRef.current?.emitSparkGraded(x, y, key)
    );
  }

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const charge = canvasRef.current?.getComboCharge() ?? 0;
      if (wrapRef.current) {
        wrapRef.current.style.setProperty("--combo", String(charge));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const autosize = () => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 320) + "px";
  };

  const emitAtCaret = (key: string) => {
    const el = ref.current;
    if (!el || !canvasRef.current) return;
    const pos = el.selectionStart ?? value.length;
    const { x, y } = getCaretCoordinates(el, pos);
    sparkRef.current?.(x, y, key);
  };

  const onChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    setValue(e.target.value);
    requestAnimationFrame(() => {
      autosize();
    });
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
      return;
    }
    if (e.key.length === 1 || e.key === " ") {
      emitAtCaret(e.key);
    }
  };

  const submit = () => {
    const text = value.trim();
    if (!text) return;

    const el = ref.current;
    if (el && canvasRef.current) {
      const glyphs = getGlyphPositions(el);
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      canvasRef.current.triggerBlackHole(glyphs, cx, cy);
    }

    onSave(text);
    setValue("");
    requestAnimationFrame(autosize);
  };

  return (
    <div
      ref={wrapRef}
      className="relative w-full"
      style={{
        textShadow: "0 0 calc(var(--combo, 0) * 15px) rgba(103, 232, 249, calc(var(--combo, 0) * 0.5))",
        transition: "text-shadow 0.3s ease-out",
      }}
    >
      <textarea
        ref={ref}
        value={value}
        onChange={onChange}
        onKeyDown={onKeyDown}
        rows={1}
        placeholder="the universe is listening... start writing"
        aria-label="New note"
        className="w-full resize-none border-none bg-transparent text-center text-xl font-light leading-relaxed text-fg outline-none transition placeholder:text-white/25 focus:outline-none focus:ring-0 md:text-2xl lg:text-3xl"
      />
    </div>
  );
}
