import { createClient } from "@/lib/supabase/server";
import {
  normalizeLoyalty,
  type LoyaltyProgramKey,
  type LoyaltySettings,
} from "@/lib/loyalty";

export type HeroSettings = {
  badge: string;
  title: string;
  body: string;
  btn_label: string;
  btn_href: string;
  image_url: string;
  /** Зургийн alt. Постер хэлбэрийн слайд текстээ зурган дотроо агуулдаг
   *  тул дэлгэц уншигч, хайлтын системд энэ л цорын ганц мэдээлэл болно. */
  alt: string;
};

const HERO_DEFAULTS: HeroSettings = {
  badge: "Үндэсний үйлдвэрлэл · 1996 оноос",
  title: "Эрүүл хөрсөнд ургуулсан эрүүл хүнс",
  body: "VIDAN брэндийн 100% цэвэр, нэмэлтгүй даршилсан ногоо, жимсний чанамал, нухаш болон зөгийн бал.",
  btn_label: "Бүтээгдэхүүн үзэх",
  btn_href: "/products",
  image_url: "/vidan-leaf.png",
  alt: "",
};

export async function getHeroSettings(): Promise<HeroSettings> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("site_settings")
    .select("value")
    .eq("key", "hero")
    .maybeSingle();

  if (!data?.value) return HERO_DEFAULTS;
  return { ...HERO_DEFAULTS, ...(data.value as Partial<HeroSettings>) };
}

// ============================================================
// Hero slides (нүүр хуудасны эргэлддэг постерууд) — админ хэсгээс удирдана.
// site_settings key='hero_slides', value = { slides: HeroSlide[] }.
// Байхгүй бол одоогийн ганц hero-г нэг slide болгож буцаана (backward compat).
// ============================================================
export type HeroSlide = HeroSettings;

const SLIDE_EMPTY: HeroSlide = {
  badge: "",
  title: "",
  body: "",
  btn_label: "",
  btn_href: "",
  image_url: "",
  alt: "",
};

export async function getHeroSlides(): Promise<HeroSlide[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("site_settings")
    .select("value")
    .eq("key", "hero_slides")
    .maybeSingle();

  const raw = (data?.value as { slides?: Partial<HeroSlide>[] } | null)?.slides;
  if (Array.isArray(raw) && raw.length > 0) {
    return raw
      .map((s) => ({ ...SLIDE_EMPTY, ...s }))
      .filter((s) => s.image_url || s.title);
  }
  // Fallback — одоогийн ганц hero-г эхний slide болгоно
  return [await getHeroSettings()];
}

// ============================================================
// Худалдааны тохиргоо (хүргэлт, доод дүн) — админ хэсгээс удирдана.
// DB-ийн calc_order_totals() энэ утгуудыг мөн адил уншдаг тул
// client/server хоёр тал үргэлж ижил тооцоолно.
// Type + defaults нь client-safe pricing.ts дотор байрлана.
// ============================================================
import {
  COMMERCE_DEFAULTS,
  type CommerceSettings,
} from "@/lib/pricing";

export { COMMERCE_DEFAULTS, type CommerceSettings };

export async function getCommerceSettings(): Promise<CommerceSettings> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("site_settings")
    .select("value")
    .eq("key", "commerce")
    .maybeSingle();

  if (!data?.value) return COMMERCE_DEFAULTS;
  return { ...COMMERCE_DEFAULTS, ...(data.value as Partial<CommerceSettings>) };
}

// ============================================================
// Танилцуулга (PDF) — админ хэсгээс PDF байршуулахад хуудас бүр
// зураг болж хөрвөж, дараалалтайгаар энд хадгалагдана.
// site_settings key='about_brochure'.
// ============================================================
export type BrochurePage = { url: string; width: number; height: number };

export type AboutBrochure = {
  title: string;
  pages: BrochurePage[];
};

export async function getAboutBrochure(): Promise<AboutBrochure | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("site_settings")
    .select("value")
    .eq("key", "about_brochure")
    .maybeSingle();

  const value = data?.value as Partial<AboutBrochure> | null;
  if (!value || !Array.isArray(value.pages) || value.pages.length === 0) {
    return null;
  }
  return {
    title: value.title || "Танилцуулга",
    pages: value.pages.filter((p) => p?.url),
  };
}

// ============================================================
// Хямдралын кампанит ажил — админ хэсгээс удирдана.
// Үнийг DB-д бодитоор солидог (place_order нь products.price уншдаг),
// хугацаанд нь sync_sale_campaign() автоматаар асааж/унтраана.
// ============================================================
export type SaleCampaign = {
  code: string;
  name: string;
  brand_slug: string;
  percent: number;
  /** ISO (UTC) */
  starts_at: string;
  /** ISO (UTC) */
  ends_at: string;
  enabled: boolean;
};

export const SALE_CAMPAIGN_DEFAULTS: SaleCampaign = {
  code: "campaign",
  name: "",
  brand_slug: "",
  percent: 10,
  starts_at: "",
  ends_at: "",
  enabled: false,
};

export async function getSaleCampaign(): Promise<SaleCampaign> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("site_settings")
    .select("value")
    .eq("key", "sale_campaign")
    .maybeSingle();

  if (!data?.value) return SALE_CAMPAIGN_DEFAULTS;
  return { ...SALE_CAMPAIGN_DEFAULTS, ...(data.value as Partial<SaleCampaign>) };
}

/** Одоо хэдэн бараа энэ кампанит ажлаар хямдарсан бэ */
export async function getSaleCampaignCount(): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase
    .from("products")
    .select("id", { count: "exact", head: true })
    .not("sale_campaign", "is", null);
  return count ?? 0;
}

// ============================================================
// SMS мэдэгдлийн тохиргоо — админ хэсгээс удирдана.
// Аль SMS явах, ямар текстээр явахыг кодод биш энд хадгална.
// ============================================================
export type SmsSettings = {
  paid_enabled: boolean;
  paid_template: string;
  cancelled_enabled: boolean;
  cancelled_template: string;
  /** Төлбөр хийгээгүй орхисон захиалгад сануулга */
  unpaid_enabled: boolean;
  unpaid_template: string;
  /** Захиалга үүссэнээс хойш хэдэн минутын дараа сануулах вэ */
  unpaid_after_minutes: number;
  /** Шинэ захиалгын мэдэгдэл — админы утас руу, төлбөр баталгаажмагц */
  admin_enabled: boolean;
  /** Таслалаар тусгаарласан дугаарууд (parseRecipients задална) */
  admin_phones: string;
  admin_template: string;
  /** Ажилтан захиалгыг хүргэлтийн компанид "Шивсэн" үед — эзэнд (0046) */
  entered_enabled: boolean;
  entered_phones: string;
  /** {staff} — шивсэн ажилтны нэр, {order} — захиалгын дугаар */
  entered_template: string;
  /**
   * "Дахин захиалах" сануулга (хөтөлбөр 4.2-5, 0065) — сүүлийн захиалгаас
   * `reorder_days` хоногийн дараа нэг удаа. {days}, {order} орлуулагдана.
   */
  reorder_enabled: boolean;
  reorder_template: string;
  reorder_days: number;
};

export const SMS_SETTINGS_DEFAULTS: SmsSettings = {
  paid_enabled: true,
  paid_template:
    "Таны {order} дугаартай захиалга баталгаажлаа. Таны захиалга 24 цагийн дотор хүргэгдэнэ баярлалаа. Видан",
  cancelled_enabled: true,
  cancelled_template: "VIDAN: Захиалга {order} цуцлагдлаа.",
  // Захиалга 120 минутын дараа цуцлагддаг (release_stale_orders) тул
  // сануулга түүнээс эрт очиж, төлөх цаг үлдсэн байх ёстой.
  unpaid_enabled: false,
  unpaid_template:
    "VIDAN: {order} захиалгын {total} төлбөр хүлээгдэж байна. Барааг тань {left} нөөцөлсөн. Төлөх: {link}",
  unpaid_after_minutes: 25,
  // Дугаарууд кодод биш тохиргоонд байна (0041) — энд хоосон.
  admin_enabled: false,
  admin_phones: "",
  admin_template: "Шинэ захиалга {order}, {total}. Утас {phone}",
  // Дугаар нь тохиргоонд (0046-д 94070800 оруулсан) — энд хоосон
  entered_enabled: false,
  entered_phones: "",
  entered_template: "{staff} {order} захиалгыг шивлээ",
  // Эзэн текстээ батлаад өөрөө асаана. CallPro холбоостой SMS-ийг
  // татгалздаг тул холбоосгүй; " VIDAN" залгахад 64 тэмдэгт = 1 SMS.
  reorder_enabled: false,
  reorder_template: "Өмнөх захиалгаа «Дахин захиалах» товчоор нэг дор давтаарай",
  reorder_days: 25,
};

export async function getSmsSettings(): Promise<SmsSettings> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("site_settings")
    .select("value")
    .eq("key", "sms_settings")
    .maybeSingle();

  if (!data?.value) return SMS_SETTINGS_DEFAULTS;
  return { ...SMS_SETTINGS_DEFAULTS, ...(data.value as Partial<SmsSettings>) };
}

/**
 * Урамшууллын хөтөлбөр (0058, 0059) — админы тохиргоонд.
 * `ready` — тухайн хөтөлбөр санд орсон эсэх (migration). Ороогүй бол
 * асаах боломжгүй. `issued` — олгосон шагналын тоо (хязгаартай жиших).
 */
export type LoyaltyAdminData = {
  settings: LoyaltySettings;
  ready: Record<LoyaltyProgramKey, boolean>;
  issued: Record<LoyaltyProgramKey, number>;
};

export async function getLoyaltyAdminData(): Promise<LoyaltyAdminData> {
  const supabase = await createClient();
  const [{ data }, { data: rewards }] = await Promise.all([
    supabase.from("site_settings").select("value").eq("key", "loyalty").maybeSingle(),
    // Хүснэгт байхгүй (migration орохоос өмнө) бол алдаа → 0
    supabase.from("loyalty_rewards").select("kind"),
  ]);
  const stored =
    data?.value && typeof data.value === "object" && !Array.isArray(data.value)
      ? (data.value as Record<string, unknown>)
      : {};
  const count = (k: LoyaltyProgramKey) => (rewards ?? []).filter((r) => r.kind === k).length;
  return {
    settings: normalizeLoyalty(stored),
    ready: { fifth_order: "fifth_order" in stored, referral: "referral" in stored },
    issued: { fifth_order: count("fifth_order"), referral: count("referral") },
  };
}
