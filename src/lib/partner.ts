/**
 * Харилцагч дэлгүүрийн сар бүрийн шат (хөтөлбөрийн 4.6) — цэвэр логик.
 *
 *   "Урамшууллыг тасралтгүй захиалсан сард олгоно. Захиалга тасарвал шат
 *    1 дэх сараас эхэлнэ."
 *
 * Сар = УБ-ын хуанлийн сар. Харилцагчаар бүртгүүлсэн сараас хойшхи,
 * төлөгдсөн, цуцлагдаагүй захиалгыг л тоолно (өмнө нь энгийн хэрэглэгчээр
 * захиалсан нь шатанд орохгүй).
 */
import { ubDateKey } from "./datetime.ts";
import { PARTNER_LADDER, type LadderStep } from "./partner-program.ts";

export type PartnerStatus = "pending" | "approved" | "rejected";

export const PARTNER_STATUS_LABEL: Record<PartnerStatus, string> = {
  pending: "Хүлээгдэж буй",
  approved: "Батлагдсан",
  rejected: "Татгалзсан",
};

/** "2027-01" — УБ сар */
export function ubMonthKey(at: Date | string): string {
  return ubDateKey(typeof at === "string" ? new Date(at) : at).slice(0, 7);
}

function prevMonth(key: string): string {
  const [y, m] = key.split("-").map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
}

/** Шат (1, 2, 3 …) → хөтөлбөрийн мөр. 4, 5, 7+ дэх сар нь "4 дэх сар"-ын нөхцөлтэй, бэлэггүй */
export function ladderFor(step: number): LadderStep {
  if (step <= 1) return PARTNER_LADDER[0];
  if (step === 2) return PARTNER_LADDER[1];
  if (step === 3) return PARTNER_LADDER[2];
  if (step === 6) return PARTNER_LADDER[4];
  return PARTNER_LADDER[3];
}

export type PartnerMonth = {
  month: string;
  /** Энэ сарын төлөгдсөн захиалгын нийт дүн */
  total: number;
  orders: number;
  /** Энэ сард захиалсан бол хэд дэх тасралтгүй сар; захиалаагүй бол захиалбал хэд дэх болох */
  step: number;
  orderedThisMonth: boolean;
  ladder: LadderStep;
  targetMet: boolean;
  /** Сар бүрийн захиалгатай эсэх (сүүлийн 6 сар, хуучнаас шинэ рүү) — харуулахад */
  history: { month: string; total: number }[];
};

export function partnerMonth(opts: {
  orders: { created_at: string; total: number }[];
  /** Харилцагчаар бүртгүүлсэн агшин — түүний сараас эхэлж тоолно */
  since: string;
  now: Date;
}): PartnerMonth {
  const sinceKey = ubMonthKey(opts.since);
  const byMonth = new Map<string, { total: number; orders: number }>();
  for (const o of opts.orders) {
    const k = ubMonthKey(o.created_at);
    if (k < sinceKey) continue;
    const cur = byMonth.get(k) ?? { total: 0, orders: 0 };
    cur.total += Number(o.total) || 0;
    cur.orders += 1;
    byMonth.set(k, cur);
  }

  const month = ubMonthKey(opts.now);
  const here = byMonth.get(month);
  const orderedThisMonth = !!here;

  // Өмнөх саруудын тасралтгүй цуврал (энэ сараас өмнөх)
  let streakBefore = 0;
  for (let k = prevMonth(month); k >= sinceKey && byMonth.has(k); k = prevMonth(k)) streakBefore++;
  const step = streakBefore + 1;
  const ladder = ladderFor(step);

  const history: { month: string; total: number }[] = [];
  let k = month;
  for (let i = 0; i < 6; i++) {
    history.unshift({ month: k, total: byMonth.get(k)?.total ?? 0 });
    k = prevMonth(k);
  }

  return {
    month,
    total: here?.total ?? 0,
    orders: here?.orders ?? 0,
    step,
    orderedThisMonth,
    ladder,
    targetMet: (here?.total ?? 0) >= ladder.target,
    history,
  };
}

/** apply_partner()-ийн алдааг монгол мессеж болгоно */
export function partnerApplyError(message: string): string {
  if (message.includes("not_authenticated")) return "Эхлээд нэвтэрнэ үү";
  if (message.includes("bad_shop_name")) return "Дэлгүүрийн нэрээ бичнэ үү (2–80 тэмдэгт)";
  if (message.includes("bad_address")) return "Дэлгүүрийн хаягаа дэлгэрэнгүй бичнэ үү";
  if (message.includes("bad_tin")) return "ТТД 7 оронтой тоо байна (байхгүй бол хоосон орхино)";
  if (message.includes("bad_contact_name")) return "Холбогдох хүний нэр хэт урт байна";
  return "Хадгалж чадсангүй. Дахин оролдоно уу";
}
