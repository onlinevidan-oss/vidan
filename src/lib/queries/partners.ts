/**
 * Харилцагч дэлгүүр (0069) — уншилтууд.
 * Хүснэгт санд ороогүй (код түрүүлж гарсан) үед бүх функц хоосон буцаана —
 * захиалгын жагсаалт зэрэг үндсэн хуудас эвдрэхгүй.
 */
import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { partnerMonth, type PartnerMonth, type PartnerStatus } from "@/lib/partner";

export type Partner = {
  user_id: string;
  shop_name: string;
  address: string;
  tin: string | null;
  contact_name: string | null;
  status: PartnerStatus;
  note: string | null;
  source: string;
  created_at: string;
  reviewed_at: string | null;
};

const PARTNER_FIELDS =
  "user_id, shop_name, address, tin, contact_name, status, note, source, created_at, reviewed_at";

/** Нэвтэрсэн хэрэглэгчийн өөрийн дэлгүүр (RLS: self read) */
export async function getMyPartner(): Promise<Partner | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase
    .from("partners")
    .select(PARTNER_FIELDS)
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) return null;
  return (data as Partner | null) ?? null;
}

/** Хэрэглэгчийн төлөгдсөн захиалгаас энэ сарын шат (харилцагчийн өөрийн хуудсанд) */
export async function getMyPartnerMonth(p: Partner): Promise<PartnerMonth> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("orders")
    .select("created_at, total")
    .eq("user_id", p.user_id)
    .eq("payment_status", "paid")
    .neq("status", "cancelled")
    .gte("created_at", p.created_at.slice(0, 7) + "-01T00:00:00+08:00");
  return partnerMonth({
    orders: (data ?? []).map((o) => ({ created_at: o.created_at, total: Number(o.total) })),
    since: p.created_at,
    now: new Date(),
  });
}

/**
 * Батлагдсан харилцагчид: user_id → дэлгүүрийн нэр. Захиалгын жагсаалт,
 * дэлгэрэнгүйд "🏪" тэмдэг тавихад. Ажилтны RLS-ээр уншина.
 */
export const getPartnerNames = cache(async (): Promise<Map<string, string>> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("partners")
    .select("user_id, shop_name")
    .eq("status", "approved");
  if (error) return new Map();
  return new Map((data ?? []).map((p) => [p.user_id, p.shop_name]));
});

export type AdminPartner = Partner & {
  phone: string | null;
  month: PartnerMonth | null;
  /** Энэ сарын урамшуулал олгосон бол */
  rewardGiven: { reward: string; given_at: string } | null;
  lastOrderAt: string | null;
};

/** Админы "Харилцагч" хуудас — дэлгүүр бүрийн утас, энэ сарын шат, олголт */
export async function getAdminPartners(): Promise<AdminPartner[] | null> {
  const supabase = await createClient();
  const { data: rows, error } = await supabase
    .from("partners")
    .select(`${PARTNER_FIELDS}, profile:profiles(phone)`)
    .order("created_at", { ascending: false });
  if (error) return null; // хүснэгт байхгүй
  const partners = (rows ?? []) as unknown as (Partner & {
    profile: { phone: string | null } | { phone: string | null }[] | null;
  })[];
  if (partners.length === 0) return [];

  const approved = partners.filter((p) => p.status === "approved").map((p) => p.user_id);
  const admin = createAdminClient();
  const ordersBy = new Map<string, { created_at: string; total: number }[]>();
  if (approved.length) {
    const oldest = partners.reduce((m, p) => (p.created_at < m ? p.created_at : m), partners[0].created_at);
    const { data: orders } = await admin
      .from("orders")
      .select("user_id, created_at, total")
      .in("user_id", approved)
      .eq("payment_status", "paid")
      .neq("status", "cancelled")
      .gte("created_at", oldest.slice(0, 7) + "-01T00:00:00+08:00")
      .order("created_at", { ascending: true });
    for (const o of orders ?? []) {
      if (!o.user_id) continue;
      const list = ordersBy.get(o.user_id) ?? [];
      list.push({ created_at: o.created_at, total: Number(o.total) });
      ordersBy.set(o.user_id, list);
    }
  }

  const now = new Date();
  const monthKey = partnerMonth({ orders: [], since: now.toISOString(), now }).month;
  const { data: given } = await supabase
    .from("partner_rewards")
    .select("user_id, reward, given_at")
    .eq("month", monthKey);
  const givenBy = new Map((given ?? []).map((g) => [g.user_id, { reward: g.reward, given_at: g.given_at }]));

  return partners.map((p) => {
    const profile = Array.isArray(p.profile) ? p.profile[0] : p.profile;
    const orders = ordersBy.get(p.user_id) ?? [];
    return {
      user_id: p.user_id,
      shop_name: p.shop_name,
      address: p.address,
      tin: p.tin,
      contact_name: p.contact_name,
      status: p.status,
      note: p.note,
      source: p.source,
      created_at: p.created_at,
      reviewed_at: p.reviewed_at,
      phone: profile?.phone ?? null,
      month: p.status === "approved" ? partnerMonth({ orders, since: p.created_at, now }) : null,
      rewardGiven: givenBy.get(p.user_id) ?? null,
      lastOrderAt: orders.length ? orders[orders.length - 1].created_at : null,
    };
  });
}

/** Хүлээгдэж буй хүсэлтийн тоо — админы хонх, цэсэнд */
export async function getPartnerRequestCount(): Promise<number> {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("partners")
    .select("user_id", { count: "exact", head: true })
    .eq("status", "pending");
  return error ? 0 : (count ?? 0);
}
