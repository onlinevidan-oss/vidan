"use client";

import { useSeasonId } from "./useSeason";

/** Дээд улаан мөрийн эхэнд баярын мэндчилгээ (огноогоор асна). */
export function SeasonalAnnounce() {
  const season = useSeasonId();
  if (season !== "new-year") return null;
  return <span className="hidden font-semibold sm:inline">🎄 Баярын захиалгаа эртхэн өгөөрэй · </span>;
}
