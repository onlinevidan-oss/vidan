import Link from "next/link";
import { TopBar } from "@/components/admin/TopBar";
import { DrawButton, ReceiptStatusButtons, WinnerButtons } from "@/components/admin/RaffleButtons";
import {
  getRaffleReceipts,
  getRaffleRounds,
  getRaffleStats,
  getRaffleWinners,
} from "@/lib/queries/raffle";
import { normalizeRafflePhone, raffleState, type RaffleRound } from "@/lib/raffle";
import { formatPhone } from "@/lib/utils";
import { formatUbDateTime } from "@/lib/datetime";

export const metadata = { title: "Сугалаа | VIDAN Backoffice" };
export const dynamic = "force-dynamic";

const PAGE = 50;

const RECEIPT_CHIP = {
  pending: { label: "Шалгаагүй", cls: "bg-ink-100 text-ink-700" },
  approved: { label: "Зөв", cls: "bg-lime-100 text-lime-700" },
  rejected: { label: "Татгалзсан", cls: "bg-brand-100 text-brand-700" },
} as const;

const WINNER_CHIP = {
  pending: { label: "Шалгаж буй", cls: "bg-[#fff4d6] text-[#9a6b00]" },
  confirmed: { label: "Баталгаажсан", cls: "bg-lime-100 text-lime-700" },
  void: { label: "Хүчингүй", cls: "bg-ink-100 text-ink-500 line-through" },
} as const;

const dt = (iso: string) =>
  formatUbDateTime(iso, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

/** Тодруулах товч идэвхгүй байх шалтгаан (эс бөгөөс undefined) */
function drawBlock(round: RaffleRound, activeWinners: number, nowMs: number): string | undefined {
  if (nowMs < Date.parse(round.ends_at)) {
    return `Баримт бүртгэл ${dt(round.ends_at)}-нд хаагдсаны дараа тодруулна.`;
  }
  if (activeWinners >= round.winners) return `${round.winners} азтан тодорсон.`;
  return undefined;
}

export default async function AdminRaffle({ searchParams }: PageProps<"/admin/raffle">) {
  const sp = await searchParams;
  const rounds = await getRaffleRounds();
  const nowMs = new Date().getTime();
  const state = raffleState(rounds, new Date(nowMs));
  const roundId = typeof sp.round === "string" ? sp.round : (state.open ?? state.last ?? state.upcoming)?.id;
  const round = rounds.find((r) => r.id === roundId);

  if (!round) {
    return (
      <>
        <TopBar title="Сугалаа" />
        <div className="flex-1 p-7 text-sm text-ink-500">Шалгаруулалт олдсонгүй.</div>
      </>
    );
  }

  const status = typeof sp.status === "string" && sp.status in RECEIPT_CHIP ? sp.status : undefined;
  const phone = typeof sp.phone === "string" ? normalizeRafflePhone(sp.phone) ?? undefined : undefined;
  const page = Math.max(1, Number(sp.page) || 1);

  const [stats, winners, receipts] = await Promise.all([
    getRaffleStats(round),
    getRaffleWinners(round.id),
    getRaffleReceipts(round.id, { status, phone, limit: PAGE, offset: (page - 1) * PAGE }),
  ]);
  const activeWinners = winners.filter((w) => w.status !== "void").length;
  const pages = Math.max(1, Math.ceil(receipts.total / PAGE));

  const href = (patch: Record<string, string | undefined>) => {
    const q = new URLSearchParams();
    const merged = { round: round.id, status, phone, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) q.set(k, v);
    return `/admin/raffle?${q.toString()}`;
  };

  return (
    <>
      <TopBar title="Сугалаа" crumb={round.name} />
      <div className="flex-1 p-4 sm:p-7">
        <div className="mb-5">
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink-900">
            Баримтаар азтан шалгаруулах
          </h1>
          <div className="mt-0.5 text-[13px] text-ink-500">
            Бүртгэл {dt(round.starts_at)} – {dt(round.ends_at)} · Тодруулах {dt(round.draw_at)} ·{" "}
            {round.winners} азтан · {round.prize} ·{" "}
            <Link href="/sugalaa" target="_blank" className="font-bold text-brand-700 hover:underline">
              Хэрэглэгчийн хуудас ↗
            </Link>
          </div>
        </div>

        <div className="mb-4 flex flex-wrap gap-2">
          {rounds.map((r) => (
            <Chip key={r.id} href={`/admin/raffle?round=${r.id}`} active={r.id === round.id} label={r.name} />
          ))}
        </div>

        <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <Stat label="Бүртгэсэн баримт" value={stats.receipts} hint="Зорилт 800" />
          <Stat label="Оролцогч дугаар" value={stats.phones} />
          <Stat label="Шинэ дугаар" value={stats.newPhones} hint="Сайтад бүртгэлгүй байсан" />
          <Stat label="vidan.mn захиалга" value={stats.orders} hint="Тус бүр 2 эрх" />
          <Stat label="Нийт эрх" value={stats.tickets} />
          <Stat label="Татгалзсан" value={stats.rejected} />
        </div>

        <section className="mb-6 rounded-2xl border border-ink-200 bg-white p-5">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="font-display text-lg font-extrabold text-ink-900">Азтнууд</h2>
            <span className="text-[12px] text-ink-500">
              {activeWinners}/{round.winners}
            </span>
          </div>
          <DrawButton roundId={round.id} disabledReason={drawBlock(round, activeWinners, nowMs)} />
          {winners.length > 0 && (
            <ul className="mt-4 divide-y divide-ink-100">
              {winners.map((w) => (
                <li key={w.id} className="flex flex-wrap items-center gap-3 py-3">
                  <span className="font-display w-8 text-lg font-black text-brand-700">{w.place}</span>
                  <a href={`tel:${w.phone}`} className="font-bold text-ink-900">
                    📞 {formatPhone(w.phone)}
                  </a>
                  <span className="text-[12px] text-ink-500">{w.tickets} эрх</span>
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${WINNER_CHIP[w.status].cls}`}>
                    {WINNER_CHIP[w.status].label}
                  </span>
                  <Link href={href({ phone: w.phone, status: undefined, page: undefined })} className="text-[12px] font-bold text-brand-700 hover:underline">
                    Баримтууд →
                  </Link>
                  <div className="ml-auto">
                    <WinnerButtons id={w.id} status={w.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-[11px] leading-relaxed text-ink-500">
            Эрхийн тоогоор жинлэн санамсаргүй сонгоно. Азтны баримтыг шалгаад «Баталгаажуулах»; баримт
            зөрвөл «Хүчингүй» болгоод дахин тодруулна. vidan.mn-ийн захиалгын эрхийг «Захиалга»
            цэснээс дугаараар нь шалгана.
          </p>
        </section>

        <section className="rounded-2xl border border-ink-200 bg-white">
          <div className="flex flex-wrap items-center gap-2 border-b border-ink-100 p-4">
            <h2 className="font-display mr-2 text-lg font-extrabold text-ink-900">Баримтууд</h2>
            <span className="basis-full text-[11px] text-ink-500 sm:order-last">
              Зургаас VIDAN бүтээгдэхүүн байгаа эсэхийг шалгана — байхгүй бол «Татгалзах» (эрхэд тооцогдохгүй).
              Зураг дээр дарвал томоор нээгдэнэ.
            </span>
            <Chip href={href({ status: undefined, page: undefined })} active={!status} label="Бүгд" />
            <Chip href={href({ status: "pending", page: undefined })} active={status === "pending"} label="Шалгаагүй" />
            <Chip href={href({ status: "approved", page: undefined })} active={status === "approved"} label="Зөв" />
            <Chip href={href({ status: "rejected", page: undefined })} active={status === "rejected"} label="Татгалзсан" />
            {phone && (
              <Chip href={href({ phone: undefined, page: undefined })} active label={`📞 ${formatPhone(phone)} ✕`} />
            )}
            <form action="/admin/raffle" className="ml-auto flex gap-1.5">
              <input type="hidden" name="round" value={round.id} />
              <input
                name="phone"
                inputMode="numeric"
                placeholder="Утсаар хайх"
                defaultValue={phone ?? ""}
                className="w-36 rounded-[8px] border-[1.5px] border-ink-200 px-2.5 py-1 text-[12px] outline-none focus:border-brand-500"
              />
            </form>
          </div>

          {receipts.rows.length === 0 ? (
            <div className="grid place-items-center py-14 text-center">
              <div className="mb-2 text-4xl opacity-40">🎟</div>
              <div className="font-display text-base font-bold text-ink-700">Баримт алга</div>
            </div>
          ) : (
            <ul className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
              {receipts.rows.map((r) => (
                <li key={r.id} className={`flex gap-3 rounded-xl border border-ink-200 p-3 ${r.status === "rejected" ? "opacity-60" : ""}`}>
                  {r.imageUrl ? (
                    <a href={r.imageUrl} target="_blank" rel="noopener noreferrer" className="shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element -- хаалттай bucket-ийн түр холбоос */}
                      <img src={r.imageUrl} alt="Баримт" className="h-28 w-20 rounded-lg border border-ink-100 object-cover" />
                    </a>
                  ) : (
                    <div className="grid h-28 w-20 shrink-0 place-items-center rounded-lg bg-ink-100 text-ink-400">?</div>
                  )}
                  <div className="min-w-0 flex-1 text-[12px]">
                    <div className="flex items-center justify-between gap-2">
                      <a href={`tel:${r.phone}`} className="font-bold text-ink-900">
                        {formatPhone(r.phone)}
                      </a>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${RECEIPT_CHIP[r.status].cls}`}>
                        {RECEIPT_CHIP[r.status].label}
                      </span>
                    </div>
                    <div className="mt-1 break-all font-mono text-[11px] text-ink-700">
                      {r.ddtd ?? <span className="font-sans text-ink-500">ДДТД-гүй (зургаар шалгана)</span>}
                    </div>
                    <div className="mt-0.5 text-[11px] text-ink-500">{dt(r.created_at)}</div>
                    <div className="mt-2">
                      <ReceiptStatusButtons id={r.id} status={r.status} />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {pages > 1 && (
            <div className="flex items-center justify-center gap-3 border-t border-ink-100 p-3 text-[12px]">
              {page > 1 && (
                <Link href={href({ page: String(page - 1) })} className="font-bold text-brand-700">
                  ← Өмнөх
                </Link>
              )}
              <span className="text-ink-500">
                {page}/{pages} хуудас · {receipts.total} баримт
              </span>
              {page < pages && (
                <Link href={href({ page: String(page + 1) })} className="font-bold text-brand-700">
                  Дараах →
                </Link>
              )}
            </div>
          )}
        </section>
      </div>
    </>
  );
}

function Stat({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div className="rounded-2xl border border-ink-200 bg-white p-4">
      <div className="text-[11px] font-bold uppercase tracking-wide text-ink-500">{label}</div>
      <div className="font-display mt-1 text-2xl font-black text-ink-900">{value.toLocaleString("en-US")}</div>
      {hint && <div className="mt-0.5 text-[11px] text-ink-500">{hint}</div>}
    </div>
  );
}

function Chip({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <Link
      href={href}
      className={
        active
          ? "rounded-full bg-brand-600 px-3.5 py-1.5 text-xs font-bold text-white"
          : "rounded-full border-[1.5px] border-ink-200 bg-white px-3.5 py-1.5 text-xs font-bold text-ink-700 transition hover:border-brand-500 hover:text-brand-700"
      }
    >
      {label}
    </Link>
  );
}
