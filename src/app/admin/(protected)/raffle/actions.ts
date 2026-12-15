"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/admin-guard";
import { logStaffActivity } from "@/lib/staff-activity";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { maskPhone, pickWinner } from "@/lib/raffle";
import { getRaffleTickets } from "@/lib/queries/raffle";

type Res<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const RECEIPT_LABEL = { pending: "шалгаагүй", approved: "зөв", rejected: "татгалзсан" } as const;

/** Баримтыг зөв / татгалзсан / шалгаагүй болгох. Татгалзсан баримт эрхэд тооцогдохгүй. */
export async function setRaffleReceiptStatus(
  id: string,
  status: keyof typeof RECEIPT_LABEL,
): Promise<Res> {
  const guard = await requireStaff();
  if (!guard.ok) return { ok: false, error: guard.error };
  if (!(status in RECEIPT_LABEL)) return { ok: false, error: "Төлөв буруу" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("raffle_receipts")
    .update({ status, reviewed_by: guard.staff.id, reviewed_at: new Date().toISOString() })
    .eq("id", id)
    .select("phone");
  if (error) return { ok: false, error: error.message };
  if (!data?.length) return { ok: false, error: "Баримт олдсонгүй" };

  await logStaffActivity({
    action: "raffle_receipt_status",
    summary: `Сугалааны баримт ${maskPhone(data[0].phone)} → ${RECEIPT_LABEL[status]}`,
    entityType: "raffle_receipt",
    entityId: id,
  });
  revalidatePath("/admin/raffle");
  return { ok: true };
}

/**
 * Азтан тодруулах — бүртгэл хаагдсаны дараа. Эрхийн тоогоор жинлэн
 * санамсаргүй (crypto) сонгоно; өмнө сонгогдсон (хүчингүй болсон ч)
 * дугаар дахин сонгогдохгүй.
 */
export async function drawRaffleWinner(
  roundId: string,
): Promise<Res<{ phone: string; masked: string; tickets: number; place: number }>> {
  const guard = await requireStaff();
  if (!guard.ok) return { ok: false, error: guard.error };

  const admin = createAdminClient();
  const { data: round } = await admin
    .from("raffle_rounds")
    .select("id, name, ends_at, winners")
    .eq("id", roundId)
    .maybeSingle();
  if (!round) return { ok: false, error: "Шалгаруулалт олдсонгүй" };
  if (Date.now() < Date.parse(round.ends_at)) {
    return { ok: false, error: "Баримт бүртгэл хаагдаагүй байна — хаагдсаны дараа тодруулна." };
  }

  const { data: winners } = await admin
    .from("raffle_winners")
    .select("phone, place, status")
    .eq("round_id", roundId);
  const active = (winners ?? []).filter((w) => w.status !== "void").length;
  if (active >= round.winners) {
    return { ok: false, error: `${round.winners} азтан аль хэдийн тодорсон.` };
  }

  const rows = await getRaffleTickets(roundId);
  const pick = pickWinner(rows, new Set((winners ?? []).map((w) => w.phone)), (n) => randomInt(n));
  if (!pick) return { ok: false, error: "Сонгох эрх үлдсэнгүй." };

  const place = Math.max(0, ...(winners ?? []).map((w) => w.place)) + 1;
  const { error } = await admin.from("raffle_winners").insert({
    round_id: roundId,
    phone: pick.phone,
    tickets: pick.tickets,
    place,
    drawn_by: guard.staff.id,
  });
  if (error) {
    // Хоёр хүн зэрэг дарвал place/phone давхцана — дахин дарахад болно
    return { ok: false, error: "Зэрэг тодруулалт давхацлаа. Дахин дарна уу." };
  }

  await logStaffActivity({
    action: "raffle_draw",
    summary: `${round.name}: ${place}-р азтан ${maskPhone(pick.phone)} (${pick.tickets} эрх)`,
    entityType: "raffle_round",
    entityId: roundId,
  });
  revalidatePath("/admin/raffle");
  return { ok: true, phone: pick.phone, masked: maskPhone(pick.phone), tickets: pick.tickets, place };
}

/** Азтныг баталгаажуулах эсвэл хүчингүй болгох (баримт нь зөрвөл → дахин тодруулна) */
export async function setRaffleWinnerStatus(
  id: string,
  status: "pending" | "confirmed" | "void",
): Promise<Res> {
  const guard = await requireStaff();
  if (!guard.ok) return { ok: false, error: guard.error };
  if (!["pending", "confirmed", "void"].includes(status)) return { ok: false, error: "Төлөв буруу" };

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("raffle_winners")
    .update({ status, decided_at: status === "pending" ? null : new Date().toISOString() })
    .eq("id", id)
    .select("phone, place");
  if (error) return { ok: false, error: error.message };
  if (!data?.length) return { ok: false, error: "Азтан олдсонгүй" };

  await logStaffActivity({
    action: "raffle_winner_status",
    summary: `${data[0].place}-р азтан ${maskPhone(data[0].phone)} → ${
      status === "confirmed" ? "баталгаажсан" : status === "void" ? "хүчингүй" : "шалгаагүй"
    }`,
    entityType: "raffle_winner",
    entityId: id,
  });
  revalidatePath("/admin/raffle");
  return { ok: true };
}
