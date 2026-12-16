/**
 * "Дахин захиалах" сануулга SMS (хөтөлбөрийн 4.2-5) — өдөр бүр УБ 11:00-д
 * pg_cron-оос дуудагдана (0065, payment-reminder-тэй ижил аргаар).
 *
 * Хэнд явахыг `lib/sms/reorder.ts` шийднэ: сүүлийн захиалга төлөгдсөнөөс
 * хойш `reorder_days` (25) хоног өнгөрсөн, дахин захиалаагүй, ажилтан биш.
 * Нэг захиалгад нэг л удаа — илгээхийн ӨМНӨ order_events-д `sms_reorder`
 * бичнэ, unique index (0065) хоёр дахь бичилтийг таслана.
 *
 * Анхдагчаар УНТРААЛТТАЙ — эзэн текстээ батлаад Тохиргоо → SMS-ээс асаана.
 * Хамгаалалт: `Authorization: Bearer $CRON_SECRET`.
 */
import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { normalizePhone, sendSms } from "@/lib/sms/client";
import { renderSmsTemplate } from "@/lib/sms/notifications";
import { SMS_SETTINGS_DEFAULTS, type SmsSettings } from "@/lib/queries/settings";
import { ubHour } from "@/lib/order-hold";
import {
  REORDER_DAYS_MAX,
  REORDER_DAYS_MIN,
  pickReorderReminders,
  reorderText,
  reorderWindow,
  type ReorderOrder,
} from "@/lib/sms/reorder";

export const dynamic = "force-dynamic";

/** Өдрийн цагаар л — [эхлэл, төгсгөл) УБ цаг */
const SEND_FROM_HOUR = 10;
const SEND_UNTIL_HOUR = 20;

const ORDER_FIELDS =
  "id, user_id, order_number, total, created_at, payment_status, status, contact_phone, profiles:user_id(phone)";

type Row = {
  id: string;
  user_id: string | null;
  order_number: string;
  total: number;
  created_at: string;
  payment_status: string;
  status: string;
  contact_phone: string | null;
  profiles: { phone: string | null } | { phone: string | null }[] | null;
};

function toReorder(r: Row): ReorderOrder {
  const profile = Array.isArray(r.profiles) ? r.profiles[0] : r.profiles;
  return {
    id: r.id,
    user_id: r.user_id,
    created_at: r.created_at,
    payment_status: r.payment_status,
    status: r.status,
    // Захиалга дээрх утас тэргүүн — sendOrderSms-тэй ижил дараалал
    phone: normalizePhone(r.contact_phone) || normalizePhone(profile?.phone),
  };
}

function chunks<T>(xs: T[], n = 150): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < xs.length; i += n) out.push(xs.slice(i, i + n));
  return out;
}

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    return NextResponse.json({ error: "CRON_SECRET тохируулаагүй" }, { status: 503 });
  }
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Зөвшөөрөлгүй" }, { status: 401 });
  }
  if (!process.env.SMS_API_KEY || !process.env.SMS_FROM_NUMBER) {
    return NextResponse.json({ ok: true, skipped: "SMS тохируулаагүй орчин" });
  }

  const admin = createAdminClient();
  const { data: cfgRow } = await admin
    .from("site_settings")
    .select("value")
    .eq("key", "sms_settings")
    .maybeSingle();
  const cfg: SmsSettings = {
    ...SMS_SETTINGS_DEFAULTS,
    ...((cfgRow?.value ?? {}) as Partial<SmsSettings>),
  };
  if (!cfg.reorder_enabled || !cfg.reorder_template.trim()) {
    return NextResponse.json({ ok: true, skipped: "сануулга унтраалттай" });
  }

  const now = new Date();
  const hour = ubHour(now);
  if (hour < SEND_FROM_HOUR || hour >= SEND_UNTIL_HOUR) {
    return NextResponse.json({ ok: true, skipped: "илгээх цаг биш" });
  }

  const days = Math.min(Math.max(Math.round(cfg.reorder_days), REORDER_DAYS_MIN), REORDER_DAYS_MAX);
  const { from, to } = reorderWindow(now, days);

  // 1) Хүрээн доторх төлөгдсөн захиалгууд
  const { data: inWindow, error: e1 } = await admin
    .from("orders")
    .select(ORDER_FIELDS)
    .eq("payment_status", "paid")
    .neq("status", "cancelled")
    .gte("created_at", from)
    .lte("created_at", to);
  if (e1) return NextResponse.json({ error: e1.message }, { status: 500 });
  const cands = (inWindow ?? []) as unknown as Row[];
  if (cands.length === 0) return NextResponse.json({ ok: true, candidates: 0, sent: 0 });

  const userIds = [...new Set(cands.map((r) => r.user_id).filter((x): x is string => !!x))];
  const byId = new Map<string, Row>(cands.map((r) => [r.id, r]));

  // 2) Тэдгээр хэрэглэгчийн хүрээнээс хойшхи бүх захиалга — дахин захиалсан эсэх
  const later: Row[] = [];
  const staffIds = new Set<string>();
  for (const ids of chunks(userIds)) {
    const [{ data: rows, error: e2 }, { data: staff, error: e3 }] = await Promise.all([
      admin.from("orders").select(ORDER_FIELDS).in("user_id", ids).gte("created_at", from),
      admin.from("staff").select("id").in("id", ids),
    ]);
    if (e2 || e3) return NextResponse.json({ error: (e2 ?? e3)!.message }, { status: 500 });
    later.push(...((rows ?? []) as unknown as Row[]));
    for (const s of staff ?? []) staffIds.add(s.id);
  }
  for (const r of later) if (!byId.has(r.id)) byId.set(r.id, r);

  // 3) Аль хэдийн сануулсан захиалгууд
  const alreadySent = new Set<string>();
  for (const ids of chunks(cands.map((r) => r.id))) {
    const { data: ev } = await admin
      .from("order_events")
      .select("order_id")
      .eq("event_type", "sms_reorder")
      .in("order_id", ids);
    for (const e of ev ?? []) alreadySent.add(e.order_id);
  }

  const picks = pickReorderReminders({
    orders: [...byId.values()].map(toReorder),
    now,
    days,
    staffIds,
    alreadySent,
  });

  const template = reorderText(cfg.reorder_template.trim(), days);
  let sent = 0;
  let failed = 0;
  for (const p of picks) {
    const order = byId.get(p.id)!;
    // Илгээхийн ӨМНӨ тэмдэглэнэ — зэрэг ажилласан ч нэг л удаа (unique index)
    const { error: claimErr } = await admin.from("order_events").insert({
      order_id: p.id,
      event_type: "sms_reorder",
      description: `SMS (reorder ${days} хоног) → ${p.phone}`,
    });
    if (claimErr) {
      if (claimErr.code !== "23505") console.error("[reorder sms claim failed]", claimErr);
      continue;
    }
    try {
      const text = renderSmsTemplate(template, { order_number: order.order_number, total: Number(order.total) });
      const result = await sendSms({ to: p.phone!, text });
      await admin
        .from("order_events")
        .update({ description: `SMS (reorder ${days} хоног) → ${p.phone} [${result.message_id}]` })
        .eq("order_id", p.id)
        .eq("event_type", "sms_reorder");
      sent++;
    } catch (e) {
      // Тэмдэглэгээ үлдэнэ — маргааш дахин оролдож спам болгохгүй
      failed++;
      console.error(`[reorder sms send failed] order=${p.id}`, e);
    }
  }

  return NextResponse.json({ ok: true, days, candidates: cands.length, picked: picks.length, sent, failed });
}
