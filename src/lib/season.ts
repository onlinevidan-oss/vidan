/**
 * Улирлын / баярын чимэглэл — огноогоор (УБ цаг) өөрөө асч, унтарна.
 *
 * Шинэ баяр нэмэхдээ энд нэг мөр нэмж, түүний бүрэлдэхүүнийг
 * `components/customer/seasonal/`-д бичнэ. Хугацаа дуусахад код устгах
 * шаардлагагүй — чимэглэл өөрөө алга болно.
 *
 * Цэвэр функц (server-only биш) — тестлэгдэнэ.
 */
import { ubParts } from "./datetime.ts";

export type Season = {
  id: "new-year";
  /** Удахгүй ирэх (эсвэл саяхан болсон) шинэ он, жнь. 2027 */
  year: number;
  /**
   * 1-р сарын 1 хүртэл үлдсэн хоног (УБ). 12-31 → 1 ("өнөө шөнө"),
   * 01-01 → 0, 01-05 → -4 (шинэ он болчихсон).
   */
  daysLeft: number;
};

/** Шинэ жилийн чимэглэл: 12-01 … 01-05 (УБ) */
export function activeSeason(now: Date = new Date()): Season | null {
  const { year, month, day } = ubParts(now);
  if (month === 12) return { id: "new-year", year: year + 1, daysLeft: 32 - day };
  if (month === 1 && day <= 5) return { id: "new-year", year, daysLeft: 1 - day };
  return null;
}
