"use client";

import { useSeasonId } from "./useSeason";

/** Логоны зүүн дээд буланд өвлийн өвгөний малгай. Дарагдахгүй (лого руу дамжина). */
export function SantaHat() {
  const season = useSeasonId();
  if (season !== "new-year") return null;

  return (
    <svg
      aria-hidden
      viewBox="0 0 64 52"
      className="pointer-events-none absolute -left-2 -top-4 w-[38px] origin-bottom-left motion-safe:animate-[sway_3s_ease-in-out_infinite] md:-left-3.5 md:-top-[18px] md:w-[44px]"
      style={{ transform: "rotate(-18deg)" }}
    >
      {/* Малгайн бие */}
      <path d="M6 40 C10 18 26 4 44 6 C52 7 58 14 60 24 C54 18 46 18 42 22 C36 28 40 36 40 40 Z" fill="#d72327" />
      <path d="M40 40 C40 36 36 28 42 22 C46 18 54 18 60 24 C57 20 50 19 46 22 C41 26 43 34 43 40 Z" fill="#a8171b" />
      {/* Бөмбөлөг */}
      <circle cx="60" cy="26" r="5" fill="#fff" stroke="#e5e7eb" />
      {/* Цагаан хөвөө */}
      <rect x="2" y="37" width="46" height="11" rx="5.5" fill="#fff" stroke="#e5e7eb" />
    </svg>
  );
}
