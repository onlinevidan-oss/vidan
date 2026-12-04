"use client";

import { useSeasonId } from "./useSeason";

/** Хөлийн (footer) дээд ирмэг дээр хунгарласан цас. */
export function FooterSnowcap() {
  const season = useSeasonId();
  if (season !== "new-year") return null;

  return (
    <svg
      aria-hidden
      viewBox="0 0 1200 40"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-x-0 top-0 h-[26px] w-full md:h-[34px]"
    >
      <path
        d="M0 0 H1200 V14 C1150 30 1110 10 1060 22 C1010 34 980 12 930 18 C880 24 860 36 800 24
           C750 14 720 30 670 26 C620 22 600 8 550 18 C500 28 470 38 420 26 C370 14 340 24 300 30
           C250 38 230 16 180 20 C130 24 110 34 70 26 C40 20 20 12 0 18 Z"
        fill="#fff"
      />
      <path
        d="M0 18 C20 12 40 20 70 26 C110 34 130 24 180 20 C230 16 250 38 300 30 C340 24 370 14 420 26
           C470 38 500 28 550 18 C600 8 620 22 670 26 C720 30 750 14 800 24 C860 36 880 24 930 18
           C980 12 1010 34 1060 22 C1110 10 1150 30 1200 14"
        fill="none"
        stroke="#cfe0ef"
        strokeWidth="2"
      />
    </svg>
  );
}
