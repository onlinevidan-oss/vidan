import Link from "next/link";
import { TopBar } from "@/components/admin/TopBar";
import { KpiCard } from "@/components/admin/KpiCard";
import {
  AddPartnerForm,
  PartnerNote,
  PartnerRewardButton,
  PartnerStatusButtons,
} from "@/components/admin/PartnersPanel";
import { getAdminPartners, type AdminPartner } from "@/lib/queries/partners";
import { formatMnt, formatPhone } from "@/lib/utils";
import { formatUbDate } from "@/lib/datetime";

export const metadata = { title: "Харилцагч | VIDAN Backoffice" };
export const dynamic = "force-dynamic";

function Contact({ p }: { p: AdminPartner }) {
  return (
    <div className="min-w-0">
      <div className="font-display text-[15px] font-extrabold text-ink-900">🏪 {p.shop_name}</div>
      <div className="mt-0.5 text-[13px] text-ink-700">{p.address}</div>
      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-ink-500">
        {p.phone && (
          <a href={`tel:${p.phone.replace(/\D/g, "").slice(-8)}`} className="font-semibold text-brand-700">
            {formatPhone(p.phone)}
          </a>
        )}
        {p.contact_name && <span>{p.contact_name}</span>}
        {p.tin && <span>ТТД {p.tin}</span>}
        <span>
          {p.source === "staff" ? "Ажилтан нэмсэн" : "Өөрөө бүртгүүлсэн"} · {formatUbDate(p.created_at)}
        </span>
      </div>
    </div>
  );
}

function MonthCell({ p }: { p: AdminPartner }) {
  const m = p.month;
  if (!m) return null;
  const pct = Math.min(100, Math.round((m.total / m.ladder.target) * 100));
  return (
    <div>
      <div className="text-[13px] font-bold text-ink-900">
        {m.orderedThisMonth ? m.ladder.month : `Захиалбал ${m.ladder.month}`}
      </div>
      <div className="mt-1 text-xs tabular-nums text-ink-700">
        {formatMnt(m.total)} / {formatMnt(m.ladder.target)}
        {m.orders > 0 && <span className="text-ink-500"> · {m.orders} захиалга</span>}
      </div>
      <div className="mt-1 h-1.5 w-40 max-w-full overflow-hidden rounded-full bg-ink-100">
        <div className={`h-full rounded-full ${m.targetMet ? "bg-lime-600" : "bg-brand-600"}`} style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-1 text-[11px] text-ink-500">🚚 {m.ladder.delivery}</div>
    </div>
  );
}

function RewardCell({ p }: { p: AdminPartner }) {
  const m = p.month;
  if (!m) return null;
  if (!m.ladder.reward) return <span className="text-xs text-ink-400">Энэ шатанд бэлэггүй</span>;
  return (
    <div className="space-y-1.5">
      <div className="text-[13px] font-semibold text-ink-900">🎁 {m.ladder.reward}</div>
      {p.rewardGiven ? (
        <PartnerRewardButton
          userId={p.user_id}
          month={m.month}
          step={m.step}
          reward={m.ladder.reward}
          given={{ at: formatUbDate(p.rewardGiven.given_at, { month: "2-digit", day: "2-digit" }) }}
        />
      ) : !m.orderedThisMonth ? (
        <span className="text-xs text-ink-400">Энэ сард захиалаагүй</span>
      ) : !m.targetMet ? (
        <span className="text-xs font-semibold text-[#9a6200]">
          Зорилтод {formatMnt(m.ladder.target - m.total)} дутуу
        </span>
      ) : (
        <PartnerRewardButton userId={p.user_id} month={m.month} step={m.step} reward={m.ladder.reward} given={null} />
      )}
    </div>
  );
}

export default async function AdminPartners() {
  const partners = await getAdminPartners();

  if (partners === null) {
    return (
      <>
        <TopBar title="Харилцагч" crumb="Дэлгүүр" />
        <div className="flex-1 p-4 sm:p-7">
          <div className="rounded-2xl border border-ink-200 bg-white p-6 text-sm text-ink-700">
            Харилцагчийн хүснэгт санд хараахан ороогүй байна (migration 0069).
          </div>
        </div>
      </>
    );
  }

  const pending = partners.filter((p) => p.status === "pending");
  const approved = partners.filter((p) => p.status === "approved");
  const rejected = partners.filter((p) => p.status === "rejected");
  const orderedNow = approved.filter((p) => p.month?.orderedThisMonth);
  const monthTotal = approved.reduce((s, p) => s + (p.month?.total ?? 0), 0);
  // Олгох ёстой атлаа олгоогүй урамшуулал түрүүнд
  const sorted = [...approved].sort((a, b) => {
    const due = (p: AdminPartner) =>
      p.month?.ladder.reward && p.month.orderedThisMonth && p.month.targetMet && !p.rewardGiven ? 1 : 0;
    return due(b) - due(a) || (b.month?.total ?? 0) - (a.month?.total ?? 0);
  });

  return (
    <>
      <TopBar title="Харилцагч" crumb="Дэлгүүр" />
      <div className="flex-1 p-4 sm:p-7">
        <div className="mb-5">
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink-900">
            Харилцагч дэлгүүр
          </h1>
          <p className="mt-1 max-w-[720px] text-sm text-ink-500">
            Дэлгүүрүүд{" "}
            <Link href="/hariltsagch" target="_blank" className="font-semibold text-brand-700">
              vidan.mn/hariltsagch
            </Link>
            -ээс өөрсдөө бүртгүүлнэ, эсвэл доор утасны дугаараар нь нэмнэ. Батлагдсан дэлгүүрийн
            захиалга жагсаалтад «🏪» тэмдэгтэй харагдана. Шат = тасралтгүй захиалсан сар (УБ
            хуанлийн сар); нэг сар тасарвал 1 дэх сараас дахин.
          </p>
        </div>

        <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <KpiCard label="Батлагдсан дэлгүүр" value={String(approved.length)} icon="🏪" tone="lime" />
          <KpiCard
            label="Хүлээгдэж буй хүсэлт"
            value={String(pending.length)}
            icon="⏳"
            tone={pending.length ? "warn" : "info"}
          />
          <KpiCard label="Энэ сард захиалсан" value={String(orderedNow.length)} icon="📦" tone="info" />
          <KpiCard label="Энэ сарын дүн" value={formatMnt(monthTotal)} icon="💰" tone="brand" />
        </div>

        {pending.length > 0 && (
          <section className="mb-6">
            <h2 className="mb-2 font-display text-lg font-extrabold text-ink-900">
              ⏳ Хүлээгдэж буй хүсэлт ({pending.length})
            </h2>
            <div className="divide-y divide-ink-100 overflow-hidden rounded-2xl border-2 border-[#f2c94c] bg-white">
              {pending.map((p) => (
                <div key={p.user_id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <Contact p={p} />
                  <PartnerStatusButtons userId={p.user_id} status={p.status} shopName={p.shop_name} />
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="mb-6">
          <h2 className="mb-2 font-display text-lg font-extrabold text-ink-900">
            Батлагдсан дэлгүүр ({approved.length})
          </h2>
          {approved.length === 0 ? (
            <div className="rounded-2xl border border-ink-200 bg-white p-6 text-sm text-ink-500">
              Одоогоор батлагдсан дэлгүүр алга.
            </div>
          ) : (
            <div className="divide-y divide-ink-100 overflow-hidden rounded-2xl border border-ink-200 bg-white">
              {sorted.map((p) => (
                <div
                  key={p.user_id}
                  className="grid grid-cols-1 gap-3 p-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)]"
                >
                  <div className="space-y-2">
                    <Contact p={p} />
                    <PartnerNote userId={p.user_id} initial={p.note} />
                    <div className="flex flex-wrap items-center gap-3">
                      {p.lastOrderAt && (
                        <span className="text-xs text-ink-500">Сүүлд: {formatUbDate(p.lastOrderAt)}</span>
                      )}
                      <PartnerStatusButtons userId={p.user_id} status={p.status} shopName={p.shop_name} />
                    </div>
                  </div>
                  <MonthCell p={p} />
                  <RewardCell p={p} />
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="mb-6 rounded-2xl border border-ink-200 bg-white p-5">
          <h2 className="font-display text-lg font-extrabold text-ink-900">➕ Дэлгүүр нэмэх</h2>
          <p className="mb-3 mt-1 text-[13px] text-ink-500">
            Дэлгүүрийн хүн vidan.mn-д утсаараа нэг удаа нэвтэрсэн байх ёстой. Энд нэмсэн дэлгүүр
            шууд батлагдана.
          </p>
          <AddPartnerForm />
        </section>

        {rejected.length > 0 && (
          <details className="rounded-2xl border border-ink-200 bg-white p-4">
            <summary className="cursor-pointer text-sm font-bold text-ink-700">
              Татгалзсан / хассан ({rejected.length})
            </summary>
            <div className="mt-3 divide-y divide-ink-100">
              {rejected.map((p) => (
                <div key={p.user_id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <Contact p={p} />
                  <PartnerStatusButtons userId={p.user_id} status={p.status} shopName={p.shop_name} />
                </div>
              ))}
            </div>
          </details>
        )}
      </div>
    </>
  );
}
