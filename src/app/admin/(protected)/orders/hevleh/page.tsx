import Link from "next/link";
import { TopBar } from "@/components/admin/TopBar";
import { PrintButton } from "@/components/PrintButton";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireStaff } from "@/lib/admin-guard";
import { getRaffleState } from "@/lib/queries/raffle";
import { normalizeLoyalty, type LoyaltyProgram } from "@/lib/loyalty";
import { fifthOrderBlock, parseInsertIds, type FifthBlock } from "@/lib/order-insert";
import { qrSvgDataUrl } from "@/lib/qr-svg";
import { SITE_URL } from "@/lib/seo";
import { PARTNER_PHONES } from "@/lib/partner-program";

/**
 * Захиалгад хавчуулах хуудас — хөтөлбөрийн 4.3.
 * Хэрэглэгч бүрийн "Найзаа урих" код (QR), 5 дахь захиалгын явц,
 * азтан шалгаруулалтын эрх. A4 хуудсанд 2 хуудас, тасдах зураастай.
 *
 *   ?ids=<uuid>,<uuid>   — сонгосон захиалгууд (захиалгын дэлгэрэнгүйгээс)
 *   ?pending=1           — төлөгдсөн, хараахан жолоочид өгөөгүй бүх захиалга
 */
export const metadata = { title: "Хавчуулах хуудас | VIDAN Backoffice" };
export const dynamic = "force-dynamic";

const MAX = 40;

type Slip = {
  id: string;
  orderNumber: string;
  referral: { code: string; url: string; amount: number } | null;
  fifth: FifthBlock | null;
  raffle: { name: string; drawMd: string } | null;
};

function programOpen(p: LoyaltyProgram, now: number) {
  return p.enabled && now >= Date.parse(p.starts_at) && now < Date.parse(p.ends_at);
}

function excluded(cfg: unknown, uid: string) {
  const ids = (cfg as { excluded_user_ids?: unknown } | null)?.excluded_user_ids;
  return Array.isArray(ids) && ids.includes(uid);
}

/** "12.30" — УБ цагаар */
function md(iso: string) {
  const d = new Date(Date.parse(iso) + 8 * 3_600_000);
  return `${d.getUTCMonth() + 1}.${String(d.getUTCDate()).padStart(2, "0")}`;
}

async function buildSlips(ids: string[], pending: boolean): Promise<Slip[]> {
  const admin = createAdminClient();
  let q = admin
    .from("orders")
    .select("id, order_number, user_id, created_at, payment_status, status")
    .order("created_at", { ascending: true })
    .limit(MAX);
  q = pending
    ? q.eq("payment_status", "paid").in("status", ["new", "preparing"])
    : q.in("id", ids);
  const { data: orders, error } = await q;
  if (error) throw error;
  if (!orders?.length) return [];

  const { data: loyaltyRow } = await admin
    .from("site_settings")
    .select("value")
    .eq("key", "loyalty")
    .maybeSingle();
  const loyalty = normalizeLoyalty(loyaltyRow?.value);
  const rawLoyalty = (loyaltyRow?.value ?? {}) as Record<string, unknown>;
  const now = new Date().getTime();

  const { data: fifthRewards } = await admin
    .from("loyalty_rewards")
    .select("order_id, user_id")
    .eq("kind", "fifth_order");
  const fifthFull = (fifthRewards?.length ?? 0) >= loyalty.fifth_order.limit;

  const { open: raffle } = await getRaffleState();

  const slips: Slip[] = [];
  for (const o of orders) {
    const uid = o.user_id;
    let referral: Slip["referral"] = null;
    let fifth: FifthBlock | null = null;

    if (uid) {
      // Код байхгүй бол үүсгэнэ (0066). Функц санд ороогүй бол блок л алга болно.
      const { data: code, error: refErr } = await admin.rpc("referral_code_for", { p_uid: uid });
      if (refErr) console.error("[order insert] referral_code_for", refErr.message);
      if (code) {
        const url = new URL(`/r/${encodeURIComponent(code)}`, SITE_URL);
        url.searchParams.set("utm_source", "print");
        url.searchParams.set("utm_medium", "offline");
        referral = { code, url: url.toString(), amount: loyalty.referral.amount };
      }

      const { count } = await admin
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("user_id", uid)
        .eq("payment_status", "paid")
        .neq("status", "cancelled")
        .lte("created_at", o.created_at);
      const mine = (fifthRewards ?? []).filter((r) => r.user_id === uid);
      fifth = fifthOrderBlock({
        active:
          programOpen(loyalty.fifth_order, now) &&
          !fifthFull &&
          !excluded(rawLoyalty.fifth_order, uid),
        amount: loyalty.fifth_order.amount,
        position: o.payment_status === "paid" ? (count ?? 0) : 0,
        rewardedHere: mine.some((r) => r.order_id === o.id),
        rewardedBefore: mine.some((r) => r.order_id !== o.id),
      });
    }

    const inRound =
      raffle &&
      o.payment_status === "paid" &&
      Date.parse(o.created_at) >= Date.parse(raffle.starts_at) &&
      Date.parse(o.created_at) < Date.parse(raffle.ends_at);

    slips.push({
      id: o.id,
      orderNumber: o.order_number,
      referral,
      fifth,
      raffle: inRound ? { name: raffle.name, drawMd: md(raffle.draw_at) } : null,
    });
  }
  return slips;
}

function SlipCard({ s }: { s: Slip }) {
  return (
    <section className="insert-slip flex flex-col rounded-2xl border border-ink-200 bg-white p-6 text-ink-900">
      <div className="flex items-center justify-between gap-4 border-b border-ink-200 pb-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- хэвлэх хуудас */}
        <img src="/vidan-logo.png" alt="VIDAN" width={108} height={48} className="h-10 w-auto" />
        <div className="text-right">
          <div className="font-display text-[17px] font-black">Баярлалаа!</div>
          <div className="text-[12px] text-ink-500">Захиалга {s.orderNumber}</div>
        </div>
      </div>

      <div className="mt-4 flex flex-1 flex-col gap-3.5">
        {s.referral && (
          <div className="flex items-center gap-4 rounded-xl border-2 border-dashed border-brand-600/50 p-3.5">
            {/* eslint-disable-next-line @next/next/no-img-element -- data URL QR */}
            <img src={qrSvgDataUrl(s.referral.url, { pad: 1 })} alt="" width={104} height={104} className="h-[104px] w-[104px] shrink-0" />
            <div className="min-w-0">
              <div className="font-display text-[16px] font-extrabold leading-tight">
                👋 Найзаа уриад ₮{s.referral.amount.toLocaleString("en-US")}-ийн урамшууллын эзэн болоорой
              </div>
              <p className="mt-1 text-[12.5px] leading-snug text-ink-700">
                QR-ыг найздаа уншуулах эсвэл илгээгээрэй. Найз тань анх удаа захиалж төлбөл танд
                урамшуулал орно.
              </p>
              <div className="mt-1.5 text-[12px] text-ink-500">
                Таны код: <strong className="font-mono text-[14px] tracking-widest text-ink-900">{s.referral.code}</strong>
              </div>
            </div>
          </div>
        )}

        {s.fifth && (
          <div className="rounded-xl bg-cream p-3.5 print:border print:border-ink-200">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-display text-[15px] font-extrabold">🎁 {s.fifth.title}</div>
              {s.fifth.kind === "progress" && (
                <div className="flex gap-1.5" aria-hidden>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <span
                      key={n}
                      className={`flex h-6 w-6 items-center justify-center rounded-full border-2 text-[11px] font-black print:[print-color-adjust:exact] ${
                        n <= (s.fifth as { filled: number }).filled
                          ? "border-brand-600 bg-brand-600 text-white"
                          : n === 5
                            ? "border-brand-600 text-brand-700"
                            : "border-ink-300 text-ink-500"
                      }`}
                    >
                      {n === 5 ? "🎁" : n}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <p className="mt-1 text-[12.5px] leading-snug text-ink-700">{s.fifth.text}</p>
          </div>
        )}

        {s.raffle && (
          <div className="rounded-xl bg-cream p-3.5 print:border print:border-ink-200">
            <div className="font-display text-[15px] font-extrabold">🎟 Энэ захиалга азтан шалгаруулалтад 2 эрх</div>
            <p className="mt-1 text-[12.5px] leading-snug text-ink-700">
              {s.raffle.name} — {s.raffle.drawMd}-нд тодруулна. Дэлгүүрээс авсан VIDAN-ий баримтаа
              vidan.mn/sugalaa-д бүртгүүлбэл эрх тань нэмэгдэнэ.
            </p>
          </div>
        )}

        {!s.referral && !s.fifth && !s.raffle && (
          <p className="text-[14px] leading-relaxed text-ink-700">
            VIDAN-ийг сонгосонд баярлалаа. Эх орны хөрснөөс таны гарт.
          </p>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-ink-200 pt-2.5 text-[11.5px] text-ink-500">
        <span>Дахин захиалах: vidan.mn → Миний захиалга → «Дахин захиалах»</span>
        <span className="font-bold text-ink-700">📞 {PARTNER_PHONES[0].label}</span>
      </div>
    </section>
  );
}

export default async function OrderInsertPrintPage({
  searchParams,
}: {
  searchParams: Promise<{ ids?: string | string[]; pending?: string }>;
}) {
  const guard = await requireStaff();
  if (!guard.ok) {
    return <div className="p-7 text-sm text-ink-700">{guard.error}</div>;
  }
  const sp = await searchParams;
  const pending = sp.pending === "1";
  const ids = parseInsertIds(sp.ids, MAX);
  const slips = pending || ids.length ? await buildSlips(ids, pending) : [];

  return (
    <>
      <div className="print-hide">
        <TopBar title="Хавчуулах хуудас" crumb="Захиалга / Хавчуулах хуудас" />
      </div>
      {/* A4 хуудсанд 2 ширхэг; 2 тутамд шинэ хуудас */}
      <style>{`
        @media print {
          .insert-slip { height: 128mm; border-radius: 0 !important; break-inside: avoid; }
          .insert-slip:nth-of-type(2n) { margin-top: 8mm; }
          .insert-slip:nth-of-type(2n+1):not(:first-of-type) { break-before: page; }
        }
      `}</style>
      <div className="flex-1 p-4 sm:p-7 print:p-0">
        <div className="print-hide mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-ink-700">
            {pending
              ? "Төлөгдсөн, жолоочид хараахан өгөөгүй захиалгууд"
              : "Сонгосон захиалга"}{" "}
            — <strong>{slips.length}</strong> хуудас
            {slips.length >= MAX && ` (дээд тал нь ${MAX})`}
          </div>
          <div className="flex items-center gap-3">
            {!pending && (
              <Link
                href="/admin/orders/hevleh?pending=1"
                className="text-sm font-bold text-brand-700 hover:underline"
              >
                Савлах бүх захиалга
              </Link>
            )}
            {slips.length > 0 && <PrintButton />}
          </div>
        </div>

        {slips.length === 0 ? (
          <div className="rounded-2xl border border-ink-200 bg-white p-8 text-center text-sm text-ink-500">
            Хэвлэх захиалга алга.
          </div>
        ) : (
          <div className="mx-auto grid max-w-[640px] grid-cols-1 gap-5 print:block print:max-w-none">
            {slips.map((s) => (
              <SlipCard key={s.id} s={s} />
            ))}
          </div>
        )}
      </div>
    </>
  );
}
