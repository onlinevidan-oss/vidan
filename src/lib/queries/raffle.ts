/**
 * Баримтаар азтан шалгаруулах (0064) — серверийн query-үүд.
 *
 * Баримт, эрх нь service role-оор уншигдана (RLS нийтэд хаалттай).
 * Админы функцуудыг дуудахын өмнө дуудагч requireStaff()-аар шалгана.
 */
import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { createPublicClient } from "@/lib/supabase/public";
import { raffleState, ticketsOf, type RaffleRound, type TicketRow } from "@/lib/raffle";

export const RAFFLE_BUCKET = "raffle";

/** Бүх шалгаруулалт (нийтэд нээлттэй) — хүснэгт байхгүй бол хоосон */
export async function getRaffleRounds(): Promise<RaffleRound[]> {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("raffle_rounds")
    .select("id, name, starts_at, ends_at, draw_at, winners, prize")
    .order("starts_at");
  if (error) return [];
  return data ?? [];
}

export async function getRaffleState(now: Date = new Date()) {
  return raffleState(await getRaffleRounds(), now);
}

/** Шалгаруулалтын дугаар бүрийн эрх */
export async function getRaffleTickets(roundId: string): Promise<TicketRow[]> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("raffle_tickets", { p_round: roundId });
  if (error) throw error;
  return (data ?? []).map((r) => ({
    phone: r.phone,
    receipts: Number(r.receipts),
    orders: Number(r.orders),
  }));
}

/** Нэг дугаарын эрх — бүртгүүлсний дараа хэрэглэгчид харуулна */
export async function getPhoneTickets(roundId: string, phone: string) {
  const row = (await getRaffleTickets(roundId)).find((r) => r.phone === phone);
  const receipts = row?.receipts ?? 0;
  const orders = row?.orders ?? 0;
  return { receipts, orders, tickets: ticketsOf({ receipts, orders }) };
}

export type AdminReceipt = {
  id: string;
  phone: string;
  ddtd: string | null;
  status: "pending" | "approved" | "rejected";
  note: string | null;
  created_at: string;
  imageUrl: string | null;
};

/** Админ: баримтын жагсаалт (шинэ нь эхэнд), зурагт 1 цагийн түр холбоос */
export async function getRaffleReceipts(
  roundId: string,
  opts: { status?: string; phone?: string; limit?: number; offset?: number } = {},
): Promise<{ rows: AdminReceipt[]; total: number }> {
  const admin = createAdminClient();
  const limit = opts.limit ?? 50;
  const offset = opts.offset ?? 0;
  let q = admin
    .from("raffle_receipts")
    .select("id, phone, ddtd, status, note, created_at, image_path", { count: "exact" })
    .eq("round_id", roundId)
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);
  if (opts.status) q = q.eq("status", opts.status);
  if (opts.phone) q = q.eq("phone", opts.phone);
  const { data, error, count } = await q;
  if (error) throw error;

  const rows = data ?? [];
  const signed = rows.length
    ? await admin.storage.from(RAFFLE_BUCKET).createSignedUrls(rows.map((r) => r.image_path), 3600)
    : { data: [] as { path: string | null; signedUrl: string }[] };
  const urlByPath = new Map((signed.data ?? []).map((s) => [s.path, s.signedUrl]));

  return {
    total: count ?? 0,
    rows: rows.map((r) => ({
      id: r.id,
      phone: r.phone,
      ddtd: r.ddtd,
      status: r.status as AdminReceipt["status"],
      note: r.note,
      created_at: r.created_at,
      imageUrl: urlByPath.get(r.image_path) ?? null,
    })),
  };
}

export type RaffleStats = {
  receipts: number;
  rejected: number;
  phones: number;
  /** Өмнө нь vidan.mn-д бүртгэлгүй (хэрэглэгч, захиалгагүй) дугаар */
  newPhones: number;
  orderPhones: number;
  orders: number;
  tickets: number;
};

/** Админ: шалгаруулалтын тоон үзүүлэлт (хөтөлбөр: баримт 800, шинэ дугаар 600) */
export async function getRaffleStats(round: RaffleRound): Promise<RaffleStats> {
  const admin = createAdminClient();
  const [tickets, { count: receipts }, { count: rejected }] = await Promise.all([
    getRaffleTickets(round.id),
    admin.from("raffle_receipts").select("id", { count: "exact", head: true }).eq("round_id", round.id),
    admin
      .from("raffle_receipts")
      .select("id", { count: "exact", head: true })
      .eq("round_id", round.id)
      .eq("status", "rejected"),
  ]);

  // "Шинэ дугаар" — шалгаруулалт эхлэхээс өмнө сайтад бүртгэлгүй, захиалгагүй
  const receiptPhones = tickets.filter((t) => t.receipts > 0).map((t) => t.phone);
  let known = new Set<string>();
  if (receiptPhones.length) {
    const variants = receiptPhones.flatMap((p) => [p, `+976${p}`, `976${p}`]);
    const [{ data: profs }, { data: ords }] = await Promise.all([
      admin.from("profiles").select("phone").in("phone", variants).lt("created_at", round.starts_at),
      admin.from("orders").select("contact_phone").in("contact_phone", variants).lt("created_at", round.starts_at),
    ]);
    const norm = (p: string | null) => (p ?? "").replace(/\D/g, "").slice(-8);
    known = new Set([
      ...(profs ?? []).map((r) => norm(r.phone)),
      ...(ords ?? []).map((r) => norm(r.contact_phone)),
    ]);
  }

  return {
    receipts: receipts ?? 0,
    rejected: rejected ?? 0,
    phones: tickets.length,
    newPhones: receiptPhones.filter((p) => !known.has(p)).length,
    orderPhones: tickets.filter((t) => t.orders > 0).length,
    orders: tickets.reduce((s, t) => s + t.orders, 0),
    tickets: tickets.reduce((s, t) => s + ticketsOf(t), 0),
  };
}

export type RaffleWinner = {
  id: string;
  phone: string;
  tickets: number;
  place: number;
  status: "pending" | "confirmed" | "void";
  note: string | null;
  drawn_at: string;
};

export async function getRaffleWinners(roundId: string): Promise<RaffleWinner[]> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("raffle_winners")
    .select("id, phone, tickets, place, status, note, drawn_at")
    .eq("round_id", roundId)
    .order("place");
  if (error) throw error;
  return (data ?? []).map((w) => ({ ...w, status: w.status as RaffleWinner["status"] }));
}
