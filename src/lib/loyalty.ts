/**
 * 5 дахь захиалгын бэлэг (0058) — хэрэглэгчид харуулах цэвэр логик.
 * Бэлэг олгох нь DB-д (issue_fifth_order_reward) — энд зөвхөн харуулна.
 */

export const FIFTH_ORDER_TARGET = 5;

export type FifthOrderView =
  | { state: "hidden" }
  | { state: "progress"; done: number; remaining: number; amount: number }
  | { state: "rewarded"; amount: number };

export function fifthOrderView(p: {
  active: boolean;
  paidOrders: number;
  rewarded: boolean;
  amount: number;
} | null): FifthOrderView {
  if (!p) return { state: "hidden" };
  if (p.rewarded) return { state: "rewarded", amount: p.amount };
  // Хөтөлбөр идэвхгүй, эсвэл 5-ыг аль хэдийн давсан (дахин олгогдохгүй)
  if (!p.active || p.paidOrders >= FIFTH_ORDER_TARGET) return { state: "hidden" };
  const done = Math.max(0, Math.floor(p.paidOrders));
  return {
    state: "progress",
    done,
    remaining: FIFTH_ORDER_TARGET - done,
    amount: p.amount,
  };
}

/**
 * Найзаа урих (0059) — урилгын холбоос ба тоо.
 * Холбоос нь чатаар тараагддаг тул `chat` шошготой — LinkBuilder-ийн
 * CHANNELS, traffic-source.ts-ийн UTM_KEYS-тэй ижил (GA4-д "Чат").
 */
export type ReferralView =
  | { state: "hidden" }
  | {
      state: "active";
      code: string;
      url: string;
      amount: number;
      invited: number;
      rewarded: number;
    };

export function referralUrl(code: string, siteUrl: string): string {
  const url = new URL(`/r/${encodeURIComponent(code)}`, siteUrl);
  url.searchParams.set("utm_source", "chat");
  url.searchParams.set("utm_medium", "chat");
  return url.toString();
}

export function referralView(
  r: {
    code: string | null;
    active: boolean;
    amount: number;
    invited: number;
    rewarded: number;
  } | null,
  siteUrl: string,
): ReferralView {
  if (!r || !r.active || !r.code) return { state: "hidden" };
  return {
    state: "active",
    code: r.code,
    url: referralUrl(r.code, siteUrl),
    amount: r.amount,
    invited: Math.max(0, Math.floor(r.invited)),
    rewarded: Math.max(0, Math.floor(r.rewarded)),
  };
}

/**
 * Хөтөлбөрийн тохиргоо — site_settings('loyalty') (0058, 0059).
 * Админ зөвхөн асаах/унтраах, дүн, хязгаарыг засна; хугацааг хадгална.
 */
export type LoyaltyProgramKey = "fifth_order" | "referral";
export const LOYALTY_PROGRAM_KEYS: LoyaltyProgramKey[] = ["fifth_order", "referral"];

export type LoyaltyProgram = {
  enabled: boolean;
  amount: number;
  limit: number;
  starts_at: string;
  /** Хөтөлбөр дуусах агшин (энэ агшинг оруулахгүй) */
  ends_at: string;
  /** Олгосон эрх хүчинтэй байх сүүлийн агшин */
  voucher_ends_at: string;
};
export type LoyaltySettings = Record<LoyaltyProgramKey, LoyaltyProgram>;

const PROGRAM_DEFAULT: LoyaltyProgram = {
  enabled: false,
  amount: 5000,
  limit: 50,
  starts_at: "2026-12-01T00:00:00+08:00",
  ends_at: "2027-06-01T00:00:00+08:00",
  voucher_ends_at: "2027-05-31T23:59:59+08:00",
};

function asObject(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

function normalizeProgram(v: unknown): LoyaltyProgram {
  const p = asObject(v);
  const num = (x: unknown, d: number) => (Number.isFinite(Number(x)) ? Number(x) : d);
  const str = (x: unknown, d: string) => (typeof x === "string" && x ? x : d);
  return {
    enabled: p.enabled === true,
    amount: num(p.amount, PROGRAM_DEFAULT.amount),
    limit: num(p.limit, PROGRAM_DEFAULT.limit),
    starts_at: str(p.starts_at, PROGRAM_DEFAULT.starts_at),
    ends_at: str(p.ends_at, PROGRAM_DEFAULT.ends_at),
    voucher_ends_at: str(p.voucher_ends_at, PROGRAM_DEFAULT.voucher_ends_at),
  };
}

export function normalizeLoyalty(value: unknown): LoyaltySettings {
  const v = asObject(value);
  return { fifth_order: normalizeProgram(v.fifth_order), referral: normalizeProgram(v.referral) };
}

export type LoyaltyEdit = { enabled: boolean; amount: number; limit: number };

/**
 * Админы засварыг хадгалагдсан утган дээр хэрэглэнэ. Санд байгаа
 * хөтөлбөрийг л засна (migration ороогүйг үүсгэхгүй), хугацаа болон
 * бусад түлхүүр хэвээр үлдэнэ.
 */
export function applyLoyaltyEdit(
  stored: unknown,
  edits: Partial<Record<LoyaltyProgramKey, LoyaltyEdit>>,
): { ok: true; value: Record<string, unknown> } | { ok: false; error: string } {
  const base = asObject(stored);
  const value: Record<string, unknown> = { ...base };
  for (const key of LOYALTY_PROGRAM_KEYS) {
    const e = edits[key];
    if (!e || !(key in base)) continue;
    const amount = Number(e.amount);
    const limit = Number(e.limit);
    if (!Number.isInteger(amount) || amount < 100 || amount > 1_000_000) {
      return { ok: false, error: "Бэлгийн дүн 100₮-1,000,000₮ хооронд бүхэл тоо байна" };
    }
    if (!Number.isInteger(limit) || limit < 0 || limit > 100_000) {
      return { ok: false, error: "Хязгаар 0-100,000 хооронд бүхэл тоо байна" };
    }
    value[key] = {
      ...asObject(base[key]),
      ...normalizeProgram(base[key]),
      enabled: e.enabled === true,
      amount,
      limit,
    };
  }
  return { ok: true, value };
}

/**
 * Толгойн хэрэглэгчийн цэс — "Найзаа урих", "5 дахь захиалгад бэлэг" мөр.
 * "Миний мэдээлэл" дээрх карт руу (anchor) шууд гүйлгэнэ. Карт харагдах
 * үед л гарна (DB-ийн my_referral / my_fifth_order_progress-той ижил):
 * урих нь хөтөлбөр асаалттай, хугацаандаа, хасагдаагүй (эзэн — 0061,
 * referral.excluded_user_ids) хүнд, ажилтанд ч; 5 дахь нь картын төлөвөөр
 * (my_fifth_order_progress — эзэн хасагдана, бусад ажилтанд гарна, 0062).
 */
export const LOYALTY_ANCHORS = { referral: "urih", fifthOrder: "beleg" } as const;

export type LoyaltyMenu = { referral: boolean; fifthOrder: boolean };

/** Хөтөлбөр асаалттай, [starts_at, ends_at) хугацаанд — DB-ийн referral_program_open-той ижил */
export function loyaltyProgramOpen(p: LoyaltyProgram, now: Date): boolean {
  const t = now.getTime();
  return p.enabled && t >= Date.parse(p.starts_at) && t < Date.parse(p.ends_at);
}

/** Урих хөтөлбөрөөс хасагдсан хэрэглэгчид (эзэн) — referral.excluded_user_ids (0061) */
export function referralExcludedIds(loyalty: unknown): string[] {
  const ids = asObject(asObject(loyalty).referral).excluded_user_ids;
  return Array.isArray(ids) ? ids.filter((x): x is string => typeof x === "string") : [];
}

export function loyaltyMenu(input: {
  userId: string;
  /** site_settings('loyalty').value */
  loyalty: unknown;
  fifth: FifthOrderView;
  now: Date;
}): LoyaltyMenu {
  return {
    referral:
      loyaltyProgramOpen(normalizeLoyalty(input.loyalty).referral, input.now) &&
      !referralExcludedIds(input.loyalty).includes(input.userId),
    fifthOrder: input.fifth.state !== "hidden",
  };
}
