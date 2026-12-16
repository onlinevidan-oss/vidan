/**
 * Админд мэдэгдэл хүлээн авах утасны жагсаалтыг задлах — цэвэр функц.
 *
 * Тохиргоонд нэг мөр текстээр хадгална ("94070800, 80012476"). Буруу
 * бичсэн дугаарыг чимээгүй хаявал админ мэдэгдэл ирэхгүй байгааг
 * анзаарахгүй тул хүчингүйг тусад нь буцааж, хадгалах үед хэлнэ.
 *
 * `client.ts` нь server-only тул тестлэгдэхийн тулд тусдаа файлд байна.
 */

/** Монгол гар утас: 8 орон, 6-9-өөр эхэлнэ */
const MN_MOBILE = /^[6-9]\d{7}$/;

export function parseRecipients(raw: string | null | undefined): {
  valid: string[];
  invalid: string[];
} {
  const valid: string[] = [];
  const invalid: string[] = [];

  for (const part of (raw ?? "").split(/[,;\n]+/)) {
    const token = part.trim();
    if (!token) continue;

    let digits = token.replace(/\D/g, "");
    if (digits.length === 11 && digits.startsWith("976")) {
      digits = digits.slice(3);
    }

    if (!MN_MOBILE.test(digits)) invalid.push(token);
    else if (!valid.includes(digits)) valid.push(digits);
  }

  return { valid, invalid };
}

/**
 * Масс SMS-ийн хүлээн авагчид — бүртгэлтэй хэрэглэгчдийн утас (0047).
 * Ажилтныг хасна, давхардлыг арилгана, зөвхөн Монгол гар утас.
 */
export function broadcastRecipients(
  profiles: { id: string; phone: string | null }[],
  staffIds: Set<string>,
): string[] {
  const out = new Set<string>();
  for (const p of profiles) {
    if (staffIds.has(p.id) || !p.phone) continue;
    const { valid } = parseRecipients(p.phone);
    if (valid.length === 1) out.add(valid[0]);
  }
  return [...out];
}

/**
 * Масс SMS-ийн хүрээ (0067) — хөтөлбөрийн 4.3: "Өмнө нь захиалсан
 * хэрэглэгч, баримт бүртгүүлсэн хэрэглэгчдэд сар бүр SMS".
 *   all        — бүртгэлтэй бүх хэрэглэгч (0047-оос хойшхи анхдагч)
 *   all_raffle — бүртгэлтэй + азтан шалгаруулалтад баримт бүртгүүлсэн дугаар
 *   raffle     — зөвхөн баримт бүртгүүлсэн дугаар
 */
export const BROADCAST_AUDIENCES = ["all", "all_raffle", "raffle"] as const;
export type BroadcastAudience = (typeof BROADCAST_AUDIENCES)[number];

export const AUDIENCE_LABEL: Record<BroadcastAudience, string> = {
  all: "Бүртгэлтэй хэрэглэгч",
  all_raffle: "Бүртгэлтэй + баримт бүртгүүлсэн",
  raffle: "Зөвхөн баримт бүртгүүлсэн",
};

export function isBroadcastAudience(v: unknown): v is BroadcastAudience {
  return typeof v === "string" && (BROADCAST_AUDIENCES as readonly string[]).includes(v);
}

/**
 * Хүрээний дагуу дугааруудыг нэгтгэнэ. Ажилтныг id-аар (бүртгэлтэй) болон
 * утсаар (баримт бүртгүүлсэн — тэнд id байхгүй) хасна.
 */
export function audienceRecipients(opts: {
  audience: BroadcastAudience;
  profiles: { id: string; phone: string | null }[];
  staffIds: Set<string>;
  rafflePhones: (string | null)[];
}): string[] {
  const out = new Set<string>();
  if (opts.audience !== "raffle") {
    for (const p of broadcastRecipients(opts.profiles, opts.staffIds)) out.add(p);
  }
  if (opts.audience !== "all") {
    const staffPhones = new Set<string>();
    for (const p of opts.profiles) {
      if (!opts.staffIds.has(p.id)) continue;
      const v = parseRecipients(p.phone).valid[0];
      if (v) staffPhones.add(v);
    }
    for (const raw of opts.rafflePhones) {
      const v = parseRecipients(raw).valid;
      if (v.length === 1 && !staffPhones.has(v[0])) out.add(v[0]);
    }
  }
  return [...out];
}

/**
 * Кирилл SMS-ийн хэсгийн тоо. CallPro төгсгөлд " VIDAN" (6 тэмдэгт)
 * залгадаг. Нэг хэсэг 70, олон хэсэгтэй бол хэсэг бүр 67 тэмдэгт.
 */
export function smsSegments(text: string): number {
  const n = text.length + 6;
  return n <= 70 ? 1 : Math.ceil(n / 67);
}
