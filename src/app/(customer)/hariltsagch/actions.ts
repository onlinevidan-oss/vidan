"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { partnerApplyError } from "@/lib/partner";

export type PartnerApplyPayload = {
  shop_name: string;
  address: string;
  tin: string;
  contact_name: string;
};

/**
 * Дэлгүүр өөрөө харилцагчаар бүртгүүлэх / мэдээллээ засах (0069
 * apply_partner — нэвтэрсэн хэрэглэгч зөвхөн ӨӨРИЙГӨӨ). Ажилтан батална.
 */
export async function applyPartner(
  payload: PartnerApplyPayload,
): Promise<{ ok: true; status: string } | { ok: false; error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Эхлээд нэвтэрнэ үү" };

  const { data, error } = await supabase.rpc("apply_partner", {
    p_shop_name: String(payload.shop_name ?? "").slice(0, 200),
    p_address: String(payload.address ?? "").slice(0, 600),
    p_tin: String(payload.tin ?? "").slice(0, 40),
    p_contact_name: String(payload.contact_name ?? "").slice(0, 200),
  });
  if (error) return { ok: false, error: partnerApplyError(error.message) };

  revalidatePath("/hariltsagch/burtgel");
  revalidatePath("/account");
  return { ok: true, status: String(data) };
}
