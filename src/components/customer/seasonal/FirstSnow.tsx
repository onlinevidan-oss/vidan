"use client";

import { useEffect, useState } from "react";
import { useSeasonId } from "./useSeason";

/**
 * Сайтад орох үед эхний ~10 секунд хуудас даяар цас бууж, дараа нь алга
 * болно (баярын үеэр, огноогоор асна).
 * · Сесст нэг л удаа — хуудас солих бүрд дахин гарахгүй.
 * · `prefers-reduced-motion` бол огт гарахгүй.
 * · Дарагдахгүй (pointer-events-none) — товч, бараанд саад болохгүй.
 * · Цайвар дэвсгэр дээр харагдахаар цайвар цэнхэр, цагаан туяатай.
 * · `?snow=1` — дахин үзэх.
 */
const KEY = "vidan-first-snow";
const COUNT = 48;
const SNOW_MS = 10_000;

type Flake = { left: number; size: number; delay: number; dur: number; drift: number; glyph: string; alpha: number };

export function FirstSnow() {
  const season = useSeasonId();
  const [flakes, setFlakes] = useState<Flake[] | null>(null);

  useEffect(() => {
    if (season !== "new-year") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const forced = new URL(window.location.href).searchParams.get("snow") === "1";
    try {
      if (!forced && sessionStorage.getItem(KEY) === "1") return;
    } catch {
      // сан хаалттай — гаргачихна
    }
    const mobile = window.innerWidth < 640;
    // Эхлэл ба "үзсэн" тэмдгийг timer-ээр: dev-ийн StrictMode effect-ийг
    // хоёр удаа ажиллуулахад эхнийх нь цуцлагдаж, цас гацаж үлдэхгүй.
    const start = setTimeout(() => {
      try {
        sessionStorage.setItem(KEY, "1");
      } catch {
        // өнгөрнө
      }
      setFlakes(
        Array.from({ length: mobile ? COUNT / 2 : COUNT }, (_, i) => {
          const dur = 5 + Math.random() * 3.5; // 5–8.5с унана
          return {
            left: Math.random() * 100,
            size: 12 + Math.random() * 14,
            // Бүгд 10 секундэд багтаж дуусна
            delay: Math.random() * (SNOW_MS / 1000 - dur),
            dur,
            drift: (Math.random() - 0.5) * 140,
            glyph: i % 3 === 0 ? "●" : "❄",
            alpha: 0.7 + Math.random() * 0.3,
          };
        }),
      );
    }, 200);
    const end = setTimeout(() => setFlakes(null), 200 + SNOW_MS + 300);
    return () => {
      clearTimeout(start);
      clearTimeout(end);
    };
  }, [season]);

  if (!flakes) return null;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[55] overflow-hidden">
      {flakes.map((f, i) => (
        <span
          key={i}
          className="absolute top-0 select-none [filter:drop-shadow(0_0_2px_rgb(255_255_255/0.9))]"
          style={
            {
              left: `${f.left}%`,
              color: `rgb(140 182 226 / ${f.alpha})`,
              fontSize: f.glyph === "❄" ? f.size : f.size * 0.55,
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
