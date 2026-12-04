"use client";

import { useSeasonId } from "./useSeason";

/**
 * Логоны баруун дээд буланд ("N" үсэг дээр) суусан өвлийн өвгөний малгай.
 * Цагаан хөвөө нь логоны улаан хайрцгийн ирмэг дээр сууж, бие нь цагаан
 * дэвсгэр дээр гарна — улаан дээр улаан болж уусахгүй. Дарагдахгүй.
 */
export function SantaHat() {
  const season = useSeasonId();
  if (season !== "new-year") return null;

  return (
    <svg
      aria-hidden
      viewBox="0 0 64 52"
      className="pointer-events-none absolute -right-[9px] -top-[17px] w-[36px] origin-bottom-left drop-shadow-[0_1px_1.5px_rgba(0,0,0,0.25)] motion-safe:animate-[hat-sway_3.2s_ease-in-out_infinite] md:-right-[10px] md:-top-[21px] md:w-[42px]"
      style={{ transform: "rotate(14deg)" }}
    >
      {/* Толгойг баруун тийш харуулахаар толин тусгал */}
      <g transform="translate(64 0) scale(-1 1)">
        <path d="M6 40 C10 18 26 4 44 6 C52 7 58 14 60 24 C54 18 46 18 42 22 C36 28 40 36 40 40 Z" fill="#e3262a" />
        <path d="M40 40 C40 36 36 28 42 22 C46 18 54 18 60 24 C57 20 50 19 46 22 C41 26 43 34 43 40 Z" fill="#a8171b" />
        <circle cx="60" cy="26" r="5.5" fill="#fff" stroke="#e5e7eb" />
        <rect x="2" y="36" width="46" height="12" rx="6" fill="#fff" stroke="#e5e7eb" />
      </g>
    </svg>
  );
}
