/**
 * Баримтаар азтан шалгаруулах (хөтөлбөр 4.5, 0064).
 *
 *  · VIDAN бүтээгдэхүүнийг аль ч сувгаар авсан хүн баримтын зураг, ДДТД,
 *    утасны дугаараа /sugalaa-д бүртгэнэ — 1 баримт = 1 эрх.
 *  · vidan.mn-ийн төлөгдсөн захиалга автоматаар 2 эрх.
 *  · Азтныг жингээр (эрхийн тоогоор) санамсаргүй сонгоно, нэг дугаар нэг л
 *    удаа хожно.
 *
 * Цэвэр функцууд — тестлэгдэнэ (raffle.test.ts).
 */

export type RaffleRound = {
  id: string;
  name: string;
  /** Бүртгэл эхлэх (ISO) */
  starts_at: string;
  /** Бүртгэл дуусах — энэ мөчөөс хаагдана (ISO) */
  ends_at: string;
  /** Азтан тодруулах өдөр (ISO) */
  draw_at: string;
  winners: number;
  prize: string;
};

/** ДДТД — баримтын 33 оронтой дугаар. Зай, зураас зэргийг хасна. */
export const DDTD_LENGTH = 33;

export function normalizeDdtd(raw: string | null | undefined): string | null {
  const digits = (raw ?? "").replace(/\D/g, "");
  return digits.length === DDTD_LENGTH ? digits : null;
}

/** Монгол 8 оронтой дугаар (+976-г хасна); бусад нь null */
export function normalizeRafflePhone(raw: string | null | undefined): string | null {
  let digits = (raw ?? "").replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("976")) digits = digits.slice(3);
  return /^[6-9]\d{7}$/.test(digits) ? digits : null;
}

/** Шууд дамжуулалтад: 9911••34 */
export function maskPhone(phone: string): string {
  if (phone.length !== 8) return phone;
  return `${phone.slice(0, 4)}••${phone.slice(6)}`;
}

/**
 * Одоогийн байдал: бүртгэл нээлттэй шалгаруулалт (open), дараагийнх
 * (upcoming), хамгийн сүүлд хаагдсан (last).
 */
export function raffleState(rounds: RaffleRound[], now: Date = new Date()) {
  const t = now.getTime();
  const sorted = [...rounds].sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  const open =
    sorted.find((r) => Date.parse(r.starts_at) <= t && t < Date.parse(r.ends_at)) ?? null;
  const upcoming = sorted.find((r) => Date.parse(r.starts_at) > t) ?? null;
  const last =
    [...sorted].reverse().find((r) => Date.parse(r.ends_at) <= t) ?? null;
  return { open, upcoming, last };
}

export type TicketRow = {
  phone: string;
  receipts: number;
  orders: number;
};

/** 1 баримт = 1 эрх, vidan.mn-ийн захиалга = 2 эрх */
export const TICKETS_PER_RECEIPT = 1;
export const TICKETS_PER_ORDER = 2;

export function ticketsOf(row: Pick<TicketRow, "receipts" | "orders">): number {
  return row.receipts * TICKETS_PER_RECEIPT + row.orders * TICKETS_PER_ORDER;
}

/**
 * Жинтэй санамсаргүй сонголт. `randomInt(n)` нь [0, n) бүхэл тоо буцаана
 * (серверт crypto.randomInt). `exclude` — аль хэдийн сонгогдсон дугаарууд.
 */
export function pickWinner(
  rows: TicketRow[],
  exclude: ReadonlySet<string>,
  randomInt: (n: number) => number,
): { phone: string; tickets: number } | null {
  const pool = rows
    .filter((r) => !exclude.has(r.phone))
    .map((r) => ({ phone: r.phone, tickets: ticketsOf(r) }))
    .filter((r) => r.tickets > 0)
    // Дараалал тогтвортой байх — ижил өгөгдөлд ижил үр дүн (randomInt-ээс бусад)
    .sort((a, b) => a.phone.localeCompare(b.phone));
  const total = pool.reduce((s, r) => s + r.tickets, 0);
  if (total === 0) return null;
  let k = randomInt(total);
  for (const r of pool) {
    if (k < r.tickets) return r;
    k -= r.tickets;
  }
  return null;
}
