"use client";

import { useEffect, useState } from "react";

/**
 * Нүүр хуудсанд орох үед ~12 секунд бууж ирээд алга болох цас.
 * · Сесст нэг л удаа (дахин дахин орох бүрд саад болохгүй).
 * · `prefers-reduced-motion` бол огт гарахгүй.
 * · Дарж болохгүй (pointer-events-none) — товч, бараанд саад болохгүй.
 */
const KEY = "vidan-first-snow";
const COUNT = 34;
const LIFETIME_MS = 13_500;

type Flake = { left: number; size: number; delay: number; dur: number; drift: number; glyph: string };

export function FirstSnow() {
  const [flakes, setFlakes] = useState<Flake[] | null>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const forced = new URL(window.location.href).searchParams.get("snow") === "1";
    try {
      if (!forced && sessionStorage.getItem(KEY) === "1") return;
    } catch {
      // сан хаалттай — гаргачихна
    }
    // Эхлэл ба "үзсэн" тэмдгийг timer-ээр: dev-ийн StrictMode effect-ийг
    // хоёр удаа ажиллуулахад эхнийх нь цуцлагдаж, цас гацаж үлдэхгүй.
    const start = setTimeout(() => {
      try {
        sessionStorage.setItem(KEY, "1");
      } catch {
        // өнгөрнө
      }
      setFlakes(
        Array.from({ length: COUNT }, (_, i) => ({
          left: Math.random() * 100,
          size: 8 + Math.random() * 12,
          delay: Math.random() * 3.5,
          dur: 5.5 + Math.random() * 3.5,
          drift: (Math.random() - 0.5) * 120,
          glyph: i % 4 === 0 ? "❄" : "●",
        })),
      );
    }, 250);
    const end = setTimeout(() => setFlakes(null), 250 + LIFETIME_MS);
    return () => {
      clearTimeout(start);
      clearTimeout(end);
    };
  }, []);

  if (!flakes) return null;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[55] overflow-hidden">
      {flakes.map((f, i) => (
        <span
          key={i}
          className="absolute top-0 select-none text-white [filter:drop-shadow(0_0_2px_rgb(90_120_160/0.55))]"
          style={
            {
              left: `${f.left}%`,
              fontSize: f.glyph === "❄" ? f.size + 6 : f.size * 0.6,
              animation: `snowfall ${f.dur}s linear ${f.delay}s 1 both`,
              "--drift": `${f.drift}px`,
            } as React.CSSProperties
          }
        >
          {f.glyph}
        </span>
      ))}
    </div>
  );
}
