import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { getMyPartner, getMyPartnerMonth } from "@/lib/queries/partners";
import { PartnerForm } from "@/components/customer/PartnerForm";
import { PARTNER_PHONES } from "@/lib/partner-program";
import { formatMnt } from "@/lib/utils";

/**
 * Харилцагч дэлгүүрээр бүртгүүлэх (0069). Нэвтрэх нь хүн бүрт нэг —
 * энд нэг удаа бүртгүүлэхэд систем дараа нь өөрөө таньна.
 */
export const metadata: Metadata = {
  title: "Дэлгүүрээ бүртгүүлэх",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

/** "97699112233" → "9911-2233" */
function showPhone(raw: string | null) {
  const d = (raw ?? "").replace(/\D/g, "").slice(-8);
  return d.length === 8 ? `${d.slice(0, 4)}-${d.slice(4)}` : null;
}

const MONTHS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"];

export default async function PartnerSignupPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/hariltsagch/burtgel");

  const [partner, { data: profile }] = await Promise.all([
    getMyPartner(),
    supabase.from("profiles").select("phone").eq("id", user.id).maybeSingle(),
  ]);
  const phone = showPhone(profile?.phone ?? null);
  const month = partner?.status === "approved" ? await getMyPartnerMonth(partner) : null;
  const initial = {
    shop_name: partner?.shop_name ?? "",
    address: partner?.address ?? "",
    tin: partner?.tin ?? "",
    contact_name: partner?.contact_name ?? "",
  };
  const maxHist = month ? Math.max(1, ...month.history.map((h) => h.total)) : 1;

  return (
    <div className="my-6">
      <nav className="mb-2 flex items-center gap-2 text-xs text-ink-500">
        <Link href="/" className="hover:text-brand-700">
          Нүүр
        </Link>
        <span>/</span>
        <Link href="/hariltsagch" className="hover:text-brand-700">
          Харилцагч дэлгүүрт
        </Link>
        <span>/</span>
        <span className="text-ink-700">Бүртгэл</span>
      </nav>

      <div className="mx-auto max-w-[620px]">
        <h1 className="font-display text-3xl font-black tracking-tight text-ink-900 md:text-[34px]">
          {partner?.status === "approved" ? `🏪 ${partner.shop_name}` : "Дэлгүүрээ бүртгүүлэх"}
        </h1>

        {/* ============ Шинэ ============ */}
        {!partner && (
          <>
            <p className="mt-2 text-[15px] leading-relaxed text-ink-700">
              Нэг удаа бүртгүүлэхэд хангалттай. Дараа нь ердийнхөөрөө утсаараа нэвтэрч захиална —
              систем таныг дэлгүүр гэж өөрөө таньж, сар бүрийн амталгаа, бэлгийг тань тоолно.
            </p>
            <div className="mt-5 rounded-2xl border border-ink-200 bg-white p-5 md:p-7">
              <PartnerForm initial={initial} phone={phone} submitLabel="Бүртгүүлэх" />
            </div>
          </>
        )}

        {/* ============ Хүлээгдэж буй ============ */}
        {partner?.status === "pending" && (
          <>
            <div className="mt-5 rounded-2xl border-2 border-[#f2c94c] bg-[#fff8e1] p-5">
              <div className="font-display text-lg font-extrabold text-ink-900">⏳ Хүсэлт тань хүлээгдэж байна</div>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-700">
                <strong>{partner.shop_name}</strong> — манай ажилтан удахгүй холбогдож баталгаажуулна.
                Энэ хооронд ердийнхөөрөө захиалж болно; батлагдсаны дараа энэ сарын захиалга тань
                шатанд тоологдоно.
              </p>
              <Link
                href="/brands/vidan"
                className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-brand-600 px-5 font-bold text-white transition hover:bg-brand-700"
              >
                Захиалга өгөх
              </Link>
            </div>
            <details className="mt-4 rounded-2xl border border-ink-200 bg-white p-5">
              <summary className="cursor-pointer text-sm font-bold text-ink-700">Мэдээллээ засах</summary>
              <div className="mt-4">
                <PartnerForm initial={initial} phone={phone} submitLabel="Хадгалах" />
              </div>
            </details>
          </>
        )}

        {/* ============ Татгалзсан ============ */}
        {partner?.status === "rejected" && (
          <>
            <div className="mt-5 rounded-2xl border border-ink-200 bg-white p-5">
              <div className="font-display text-lg font-extrabold text-ink-900">Хүсэлтийг баталгаажуулж чадсангүй</div>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-700">
                Дэлгэрэнгүйг{" "}
                <a href={`tel:${PARTNER_PHONES[0].tel}`} className="font-bold text-brand-700">
                  {PARTNER_PHONES[0].label}
                </a>{" "}
                утсаар лавлана уу. Мэдээллээ засаад дахин илгээж болно.
              </p>
            </div>
            <div className="mt-4 rounded-2xl border border-ink-200 bg-white p-5 md:p-7">
              <PartnerForm initial={initial} phone={phone} submitLabel="Дахин илгээх" />
            </div>
          </>
        )}

        {/* ============ Батлагдсан ============ */}
        {partner?.status === "approved" && month && (
          <>
            <p className="mt-2 text-sm font-bold text-lime-700">✓ VIDAN-ий харилцагч дэлгүүр</p>

            <div className="mt-5 rounded-2xl border border-ink-200 bg-white p-5 md:p-7">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="font-display text-xl font-extrabold text-ink-900">
                  {Number(month.month.slice(5))}-р сар — {month.ladder.month}
                </div>
                {!month.orderedThisMonth && (
                  <span className="rounded-full bg-[#fff3d6] px-2.5 py-0.5 text-xs font-bold text-[#9a6200]">
                    Энэ сард хараахан захиалаагүй
                  </span>
                )}
              </div>

              <div className="mt-4">
                <div className="flex justify-between text-sm">
                  <span className="text-ink-700">Энэ сарын захиалга</span>
                  <span className="font-bold tabular-nums text-ink-900">
                    {formatMnt(month.total)} / {formatMnt(month.ladder.target)}
                  </span>
                </div>
                <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-ink-100">
                  <div
                    className="h-full rounded-full bg-brand-600"
                    style={{ width: `${Math.min(100, Math.round((month.total / month.ladder.target) * 100))}%` }}
                  />
                </div>
              </div>

              <ul className="mt-4 space-y-1.5 text-sm text-ink-700">
                <li>🚚 {month.ladder.delivery}</li>
                {month.ladder.reward && (
                  <li className="font-bold text-brand-700">
                    🎁 {month.ladder.reward}
                    {!month.orderedThisMonth && " — энэ сард захиалбал"}
                  </li>
                )}
              </ul>

              <div className="mt-5 flex h-16 items-end gap-1.5" aria-label="Сүүлийн 6 сарын захиалга">
                {month.history.map((h) => (
                  <div key={h.month} className="flex flex-1 flex-col items-center gap-1">
                    <div
                      className={`w-full rounded-t ${h.total > 0 ? "bg-brand-600/80" : "bg-ink-100"}`}
                      style={{ height: `${Math.max(4, Math.round((h.total / maxHist) * 44))}px` }}
                      title={formatMnt(h.total)}
                    />
                    <span className="text-[10px] text-ink-500">{MONTHS[Number(h.month.slice(5)) - 1]}-р</span>
                  </div>
                ))}
              </div>

              <Link
                href="/brands/vidan"
                className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-brand-600 px-5 font-bold text-white transition hover:bg-brand-700"
              >
                Захиалга өгөх
              </Link>
              <p className="mt-3 text-[12.5px] text-ink-500">
                Тасралтгүй захиалсан сар бүрд урамшуулал олгоно. Нэг сар тасарвал 1 дэх сараас дахин
                эхэлнэ. <Link href="/hariltsagch" className="font-bold text-brand-700">Нөхцөл →</Link>
              </p>
            </div>

            <details className="mt-4 rounded-2xl border border-ink-200 bg-white p-5">
              <summary className="cursor-pointer text-sm font-bold text-ink-700">Дэлгүүрийн мэдээлэл засах</summary>
              <div className="mt-4">
                <PartnerForm initial={initial} phone={phone} submitLabel="Хадгалах" />
              </div>
            </details>
          </>
        )}
      </div>
    </div>
  );
}
