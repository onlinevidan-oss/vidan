/**
 * Захиалгад хавчуулах хуудас (хөтөлбөрийн 4.3: "Захиалга бүрт «Найзаа урих»
 * код, 5 дахь захиалгын бэлгийн мэдээлэл бүхий хуудас") — юу бичихийг
 * шийдэх цэвэр логик. Хэвлэх хуудас: /admin/orders/hevleh.
 */

const ORDINAL: Record<number, string> = {
  1: "1 дэх",
  2: "2 дахь",
  3: "3 дахь",
  4: "4 дэх",
  5: "5 дахь",
};

export type FifthInput = {
  /** Хөтөлбөр асаалттай, хугацаандаа, хязгаар дүүрээгүй, хасагдаагүй */
  active: boolean;
  amount: number;
  /** Энэ захиалга хэрэглэгчийн хэд дэх төлөгдсөн захиалга вэ (энэ захиалгыг оруулаад) */
  position: number;
  /** Бэлэг ЭНЭ захиалгаар олгогдсон */
  rewardedHere: boolean;
  /** Бэлэг өмнө нь өөр захиалгаар олгогдсон */
  rewardedBefore: boolean;
};

export type FifthBlock =
  | { kind: "progress"; filled: number; title: string; text: string }
  | { kind: "reward"; title: string; text: string };

const mnt = (n: number) => `₮${n.toLocaleString("en-US")}`;

export function fifthOrderBlock(f: FifthInput): FifthBlock | null {
  if (f.rewardedHere) {
    return {
      kind: "reward",
      title: "Баяр хүргэе! Энэ таны 5 дахь захиалга",
      text: `${mnt(f.amount)}-ийн бэлгийн эрх таны бүртгэлд орлоо — дараагийн захиалгадаа нэг товчоор ашиглаарай.`,
    };
  }
  if (!f.active || f.rewardedBefore) return null;
  if (f.position < 1 || f.position >= 5) return null;
  const left = 5 - f.position;
  return {
    kind: "progress",
    filled: f.position,
    title: `Энэ таны ${ORDINAL[f.position]} захиалга`,
    text: `Дахиад ${left} захиалга хийгээд 5 дахь захиалгадаа ${mnt(f.amount)}-ийн бүтээгдэхүүний бэлэг аваарай.`,
  };
}

/** Хэвлэх захиалгын id-ууд — URL-ээс (?ids=a,b) хамгаалалттайгаар */
export function parseInsertIds(raw: string | string[] | undefined, max = 40): string[] {
  const s = Array.isArray(raw) ? raw.join(",") : (raw ?? "");
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return [...new Set(s.split(",").map((x) => x.trim()).filter((x) => uuid.test(x)))].slice(0, max);
}
