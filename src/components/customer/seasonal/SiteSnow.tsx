"use client";

import { useSeasonId } from "./useSeason";

/**
 * Баярын үеэр бүх хуудсанд зөөлөн, тасралтгүй цас (огноогоор асна).
 * Тогтмол байрлал (SSR-тэй зөрөхгүй), зөвхөн CSS transform — хөнгөн.
 * Цайвар дэвсгэр дээр харагдахаар цайвар цэнхэр өнгөтэй, цагаан туяатай. Дарагдахгүй.
 * Гар утсанд цөөн ширхэг (`max-sm:hidden` — тэгш бус индексүүд).
 * prefers-reduced-motion үед огт гарахгүй.
 */
const FLAKES = Array.from({ length: 42 }, (_, i) => {
  // Детерминист "санамсаргүй" — i-ээс
  const r = (n: number) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
  return {
    left: r(1) * 100,
    size: 13 + r(2) * 15,
    dur: 9 + r(3) * 9,
    delay: -r(4) * 18, // сөрөг — хуудас нээгдэнгүүт аль хэдийн бууж байгаа
    drift: (r(5) - 0.5) * 140,
    glyph: r(6) > 0.45 ? "❄" : "●",
    opacity: 0.7 + r(7) * 0.3,
  };
});

export function SiteSnow() {
  const season = useSeasonId();
  if (season !== "new-year") return null;

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[55] overflow-hidden motion-reduce:hidden">
      {FLAKES.map((f, i) => (
        <span
          key={i}
          className={`absolute top-0 select-none [filter:drop-shadow(0_0_2px_rgb(255_255_255/0.9))] ${
            i % 2 ? "max-sm:hidden" : ""
          }`}
          style={
            {
              left: `${f.left}%`,
              fontSize: f.glyph === "❄" ? f.size : f.size * 0.55,
              color: `rgb(140 182 226 / ${f.opacity})`,
              animation: `snowfall ${f.dur}s linear ${f.delay}s infinite`,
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
