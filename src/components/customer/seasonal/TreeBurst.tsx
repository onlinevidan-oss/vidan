"use client";

import { useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Гацуур — дарахад баярын конфетти цацагдана (жижиг тоглоом).
 * `prefers-reduced-motion` үед конфетти гарахгүй, зөвхөн бага зэрэг томорно.
 */
const COLORS = ["#f6c445", "#ffffff", "#2fa84f", "#3b82f6", "#f97316", "#ff8fa3"];
const GLYPHS = ["●", "★", "❄", "■", "●", "✦"];

type Piece = { id: number; x: number; y: number; dx: number; dy: number; rot: number; color: string; glyph: string; size: number };

export function TreeBurst() {
  const [pieces, setPieces] = useState<Piece[]>([]);
  const [pop, setPop] = useState(false);
  const seq = useRef(0);

  function fire(e: React.MouseEvent<HTMLButtonElement>) {
    // Туузны overflow-hidden-д тайрагдахгүйн тулд body-д fixed байрлалаар цацна
    const r = e.currentTarget.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    setPop(true);
    setTimeout(() => setPop(false), 250);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const N = 44;
    const batch: Piece[] = Array.from({ length: N }, (_, i) => {
      const angle = (Math.PI * 2 * i) / N + Math.random() * 0.3;
      const dist = 80 + Math.random() * 150;
      return {
        id: ++seq.current,
        x,
        y,
        dx: Math.cos(angle) * dist,
        dy: Math.sin(angle) * dist - 40,
        rot: (Math.random() - 0.5) * 720,
        color: COLORS[i % COLORS.length],
        glyph: GLYPHS[i % GLYPHS.length],
        size: 11 + Math.random() * 10,
      };
    });
    setPieces((p) => [...p, ...batch]);
    const ids = new Set(batch.map((b) => b.id));
    setTimeout(() => setPieces((p) => p.filter((q) => !ids.has(q.id))), 1300);
  }

  return (
    <button
      type="button"
      onClick={fire}
      title="Шинэ оны мэнд!"
      aria-label="Гацуур — дарж баярлаарай"
      className={`relative grid h-14 w-14 shrink-0 place-items-center rounded-full bg-white/15 text-[30px] ring-1 ring-white/25 transition hover:bg-white/25 ${
        pop ? "scale-110" : "scale-100"
      }`}
    >
      <span aria-hidden>🎄</span>
      {pieces.length > 0 &&
        createPortal(
          <div aria-hidden className="pointer-events-none fixed inset-0 z-[70] overflow-hidden">
            {pieces.map((p) => (
              <span
                key={p.id}
                className="absolute -translate-x-1/2 -translate-y-1/2 [text-shadow:0_0_2px_rgb(0_0_0/0.3)]"
                style={
                  {
                    left: p.x,
                    top: p.y,
                    color: p.color,
                    fontSize: p.size,
                    animation: "burst 1.2s cubic-bezier(.15,.7,.3,1) forwards",
                    "--dx": `${p.dx}px`,
                    "--dy": `${p.dy}px`,
                    "--rot": `${p.rot}deg`,
                  } as React.CSSProperties
                }
              >
                {p.glyph}
              </span>
            ))}
          </div>,
          document.body,
        )}
    </button>
  );
}
