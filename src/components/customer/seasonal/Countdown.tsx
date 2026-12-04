"use client";

import { useNowSecond } from "./useSeason";

/**
 * Шинэ он (1-р сарын 1, УБ 00:00) хүртэл секунд тоологч.
 * Сервер дээр болон mount-ын өмнө `fallback` (хоногийн тоо) харагдана.
 */
export function Countdown({ year, fallbackDays }: { year: number; fallbackDays: number }) {
  const now = useNowSecond();
  // УБ = UTC+8 → 1-р сарын 1 00:00 УБ = 12-31 16:00 UTC
  const target = Date.UTC(year, 0, 1) / 1000 - 8 * 3600;
  const left = now === null ? fallbackDays * 86400 : Math.max(0, target - now);

  const parts: [number, string][] = [
    [Math.floor(left / 86400), "хоног"],
    [Math.floor((left % 86400) / 3600), "цаг"],
    [Math.floor((left % 3600) / 60), "мин"],
    [left % 60, "сек"],
  ];
  const shown = now === null ? parts.slice(0, 1) : parts;

  return (
    <div className="flex gap-1.5" role="timer" aria-label={`${year} он хүртэл`}>
      {shown.map(([n, label]) => (
        <div
          key={label}
          className="grid min-w-[52px] place-items-center rounded-xl bg-white/95 px-2 py-1.5 text-brand-700 shadow-sm ring-1 ring-white/40"
        >
          <span className="font-display text-[22px] font-black leading-none tabular-nums">
            {String(n).padStart(label === "хоног" ? 1 : 2, "0")}
          </span>
          <span className="mt-0.5 text-[10px] font-bold uppercase tracking-wide text-ink-500">{label}</span>
        </div>
      ))}
    </div>
  );
}
