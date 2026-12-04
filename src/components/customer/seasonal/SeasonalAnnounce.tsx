"use client";

import { useSeasonId } from "./useSeason";

/** Дээд улаан мөрийн эхэнд гацуур (огноогоор асна). */
export function SeasonalAnnounce() {
  const season = useSeasonId();
  if (season !== "new-year") return null;
  return <span aria-hidden>🎄 </span>;
}
