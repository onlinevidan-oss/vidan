"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/admin-guard";
import { logStaffActivity } from "@/lib/staff-activity";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { normalizePhone } from "@/lib/sms/client";
import { PARTNER_STATUS_LABEL, partnerApplyError, type PartnerStatus } from "@/lib/partner";

type Res = { ok: true } | { ok: false; error: string };

function revalidate() {
  revalidatePath("/admin/partners");
  revalidatePath("/admin/orders");
}

/** Хүсэлтийг батлах / татгалзах / хүлээгдэж буй болгох */
export async function setPartnerStatus(userId: string, status: PartnerStatus): Promise<Res> {
  const guard = await requireStaff();
  if (!guard.ok) return { ok: false, error: guard.error };
  if (!(status in PARTNER_STATUS_LABEL)) return { ok: false, error: "Төлөв буруу" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("partners")
    .update({
      status,
      reviewed_at: new Date().toISOString(),
      reviewed_by: guard.staff.id,
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", userId)
    .select("shop_name");
  if (error) return { ok: false, error: error.message };
  if (!data?.length) return { ok: false, error: "Дэлгүүр олдсонгүй" };

  await logStaffActivity({
    action: "partner_status",
    summary: `Харилцагч «${data[0].shop_name}» → ${PARTNER_STATUS_LABEL[status]}`,
    entityType: "partner",
    entityId: userId,
  });
  revalidate();
  return { ok: true };
}

/** Ажилтны тэмдэглэл — маршрут, түгээлтийн өдөр г.м. */
export async function savePartnerNote(userId: string, note: string): Promise<Res> {
  const guard = await requireStaff();
  if (!guard.ok) return { ok: false, error: guard.error };
  const clean = String(note ?? "").trim().slice(0, 500) || null;

  const supabase = await createClient();
  const { error } = await supabase
    .from("partners")
    .update({ note: clean, updated_at: new Date().toISOString() })
    .eq("user_id", userId);
  if (error) return { ok: false, error: error.message };
  revalidate();
  return { ok: true };
}

/**
 * Ажилтан дэлгүүрийг утасны дугаараар нь нэмнэ (шууд батлагдсан).
 * Тэр дугаар vidan.mn-д нэг удаа ч гэсэн нэвтэрсэн байх ёстой — хэрэглэгчийн
 * бүртгэл (profiles) байхгүй бол нэмэхгүй.
 */
export async function addPartnerByPhone(input: {
  phone: string;
  shop_name: string;
  address: string;
  tin: string;
}): Promise<Res> {
  const guard = await requireStaff();
  if (!guard.ok) return { ok: false, error: guard.error };

  const d8 = normalizePhone(input.phone);
  if (!d8 || d8.length !== 8) return { ok: false, error: "Утасны дугаар 8 оронтой байна" };
  const shop = String(input.shop_name ?? "").trim();
  const address = String(input.address ?? "").trim();
  const tin = String(input.tin ?? "").replace(/\D/g, "") || null;
  if (shop.length < 2 || shop.length > 80) return { ok: false, error: partnerApplyError("bad_shop_name") };
  if (address.length < 5 || address.length > 300) return { ok: false, error: partnerApplyError("bad_address") };
  if (tin && !/^\d{7}$/.test(tin)) return { ok: false, error: partnerApplyError("bad_tin") };

  const admin = createAdminClient();
  const { data: profiles, error: pe } = await admin
    .from("profiles")
    .select("id")
    .in("phone", [d8, `976${d8}`, `+976${d8}`])
    .limit(2);
  if (pe) return { ok: false, error: pe.message };
  if (!profiles?.length) {
    return {
      ok: false,
      error:
        "Энэ дугаараар vidan.mn-д нэвтэрсэн хэрэглэгч алга. Дэлгүүрийн хүн эхлээд сайтад утсаараа нэг удаа нэвтэрсний дараа нэмнэ үү.",
    };
  }
  const userId = profiles[0].id;

  const { data: existing } = await admin
    .from("partners")
    .select("shop_name, status")
    .eq("user_id", userId)
    .maybeSingle();
  if (existing) {
    return {
      ok: false,
      error: `Энэ дугаар аль хэдийн «${existing.shop_name}» (${PARTNER_STATUS_LABEL[existing.status as PartnerStatus] ?? existing.status}) нэрээр бүртгэлтэй байна`,
    };
  }

  const now = new Date().toISOString();
  const { error } = await admin.from("partners").insert({
    user_id: userId,
    shop_name: shop,
    address,
    tin,
    status: "approved",
    source: "staff",
    reviewed_at: now,
    reviewed_by: guard.staff.id,
  });
  if (error) return { ok: false, error: error.message };

  await logStaffActivity({
    action: "partner_add",
    summary: `Харилцагч нэмэв: «${shop}»`,
    entityType: "partner",
    entityId: userId,
  });
  revalidate();
  return { ok: true };
}

/** Энэ сарын амталгаа / бэлгийг олгосон гэж тэмдэглэх (нэг сард нэг удаа) */
export async function markPartnerReward(input: {
  userId: string;
  month: string;
  step: number;
  reward: string;
}): Promise<Res> {
  const guard = await requireStaff();
  if (!guard.ok) return { ok: false, error: guard.error };
  if (!/^\d{4}-\d{2}$/.test(input.month)) return { ok: false, error: "Сар буруу" };

  const supabase = await createClient();
  const { error } = await supabase.from("partner_rewards").insert({
    user_id: input.userId,
    month: input.month,
    step: Math.max(1, Math.min(60, Math.trunc(input.step))),
    reward: String(input.reward ?? "").slice(0, 200),
    given_by: guard.staff.id,
  });
  if (error) {
    if (error.code === "23505") return { ok: false, error: "Энэ сард аль хэдийн олгосон байна" };
    return { ok: false, error: error.message };
  }
  await logStaffActivity({
    action: "partner_reward",
    summary: `Харилцагчид урамшуулал олгов (${input.month}): ${String(input.reward).slice(0, 120)}`,
    entityType: "partner",
    entityId: input.userId,
  });
  revalidate();
  return { ok: true };
}

/** Буруу тэмдэглэснийг буцаах */
export async function undoPartnerReward(userId: string, month: string): Promise<Res> {
  const guard = await requireStaff();
  if (!guard.ok) return { ok: false, error: guard.error };
  const supabase = await createClient();
  const { error } = await supabase
    .from("partner_rewards")
    .delete()
    .eq("user_id", userId)
    .eq("month", month);
  if (error) return { ok: false, error: error.message };
  await logStaffActivity({
    action: "partner_reward_undo",
    summary: `Харилцагчийн урамшууллын тэмдэглэлийг буцаав (${month})`,
    entityType: "partner",
    entityId: userId,
  });
  revalidate();
  return { ok: true };
}
