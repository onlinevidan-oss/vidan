"use client";

import { useSeasonId } from "./useSeason";

/**
 * Хөлийн (footer) хар дэвсгэр дээр байнга, маш бүдэг, удаан бууж буй цас.
 * Зөвхөн footer дотор (overflow-hidden), дарагдахгүй, reduced-motion үед зогсоно.
 * Тогтмол байрлал — SSR-тэй зөрөхгүй.
 */
const FLAKES = Array.from({ length: 22 }, (_, i) => {
  const r = (n: number) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
  return {
    left: r(1) * 100,
    size: 5 + r(2) * 7,
    dur: 16 + r(3) * 12,
    delay: -r(4) * 28, // хуудас нээгдэхэд аль хэдийн бууж байгаа
    drift: (r(5) - 0.5) * 60,
    alpha: 0.18 + r(6) * 0.22,
  };
});

export function FooterSnow() {
  const season = useSeasonId();
  if (season !== "new-year") return null;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden motion-reduce:hidden">
      {FLAKES.map((f, i) => (
        <span
          key={i}
          className={`absolute -top-3 rounded-full bg-white ${i % 2 ? "max-sm:hidden" : ""}`}
          style={
            {
              left: `${f.left}%`,
              width: f.size,
              height: f.size,
              opacity: f.alpha,
              animation: `footer-snow ${f.dur}s linear ${f.delay}s infinite`,
              "--drift": `${f.drift}px`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
