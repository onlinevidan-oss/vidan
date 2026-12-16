import Link from "next/link";
import type { Metadata } from "next";
import { getPriceList } from "@/lib/queries/products";
import { getPublicCommerceSettings } from "@/lib/queries/public-settings";
import { formatMnt } from "@/lib/utils";
import {
  PARTNER_BRANDS,
  PARTNER_INVITE,
  PARTNER_LADDER,
  PARTNER_PHONES,
  PARTNER_RULES,
} from "@/lib/partner-program";

/**
 * Харилцагч дэлгүүрийн хуудас — хөтөлбөрийн 4.2-6 (захиалах заавар,
 * хүргэлтийн нөхцөл, амталгаа, бэлэг, дэлгүүр урих) ба 4.6.
 * Хэвлэмэл QR танилцуулга энэ хуудас руу заана (/print/hariltsagch).
 */
export const metadata: Metadata = {
  title: "Харилцагч дэлгүүрт — VIDAN бүтээгдэхүүн захиалах",
  description:
    "Дэлгүүрээ VIDAN бүтээгдэхүүнээр vidan.mn-ээс захиалж хангаарай. Захиалах заавар, хүргэлтийн нөхцөл, тасралтгүй захиалгын амталгаа, бэлэг, үнийн жагсаалт.",
  alternates: { canonical: "/hariltsagch" },
  openGraph: {
    title: "Харилцагч дэлгүүрт — VIDAN",
    description: "Захиалах заавар, хүргэлт, амталгаа, бэлэг, үнийн жагсаалт.",
    url: "/hariltsagch",
    type: "website",
  },
};

// Үнийн жагсаалт сангаас — 5 минут тутам шинэчилнэ
export const revalidate = 300;

function Section({
  id,
  title,
  children,
}: {
  id?: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="mt-6 scroll-mt-56 rounded-2xl border border-ink-200 bg-white p-5 md:p-8">
      <h2 className="font-display text-xl font-extrabold tracking-tight text-ink-900 md:text-2xl">
        {title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default async function PartnerPage() {
  const [prices, commerce] = await Promise.all([
    getPriceList(PARTNER_BRANDS),
    getPublicCommerceSettings(),
  ]);

  // Үнийн жагсаалтыг ангиллаар нь бүлэглэнэ (дараалал нь сангийн sort_order-оор)
  const groups: { category: string; rows: typeof prices }[] = [];
  for (const row of prices) {
    const last = groups[groups.length - 1];
    if (last && last.category === row.category) last.rows.push(row);
    else groups.push({ category: row.category, rows: [row] });
  }

  const steps = [
    {
      title: "Дэлгүүрээ бүртгүүлэх — нэг удаа",
      body: "Утасны дугаараараа нэвтэрч (SMS код, нууц үг хэрэггүй) дэлгүүрийн нэр, хаягаа бичнэ. Ажилтан баталсны дараа систем таныг дэлгүүр гэж өөрөө таньж, сар бүрийн урамшууллыг тоолно.",
    },
    {
      title: "Бараагаа сонгох",
      body: `Бүтээгдэхүүнээ сагсандаа хийнэ. Захиалгын доод дүн ${formatMnt(commerce.min_order_amount)}.`,
    },
    {
      title: "Хаягаа бичих",
      body: "Хүргэлтийн хаягт дэлгүүрийнхээ нэр, байршлыг тодорхой бичнэ. Хүргэлтийн ажилтан захиалгад бүртгэсэн утсаар холбогдоно.",
    },
    {
      title: "Баримт ба төлбөр",
      body: "И-баримтын хэсэгт «Байгууллага»-г сонгож ТТД-гээ оруулбал байгууллагын баримт гарна. QPay-ээр шууд, эсвэл нэхэмжлэлээр 24 цагийн дотор дансаар төлж болно.",
    },
  ];

  return (
    <div className="my-6">
      <nav className="mb-2 flex items-center gap-2 text-xs text-ink-500">
        <Link href="/" className="hover:text-brand-700">
          Нүүр
        </Link>
        <span>/</span>
        <span className="text-ink-700">Харилцагч дэлгүүрт</span>
      </nav>

      <div className="mx-auto max-w-[860px]">
        {/* ============ Толгой ============ */}
        <header className="rounded-2xl bg-gradient-to-br from-brand-700 to-brand-600 p-6 text-white md:p-10">
          <p className="text-[13px] font-bold uppercase tracking-wider opacity-80">
            Харилцагч дэлгүүрт
          </p>
          <h1 className="mt-2 font-display text-[28px] font-black leading-tight tracking-tight md:text-[38px]">
            VIDAN бүтээгдэхүүнийг дэлгүүртээ vidan.mn-ээс захиалаарай
          </h1>
          <p className="mt-3 max-w-[600px] text-[15px] leading-relaxed opacity-90">
            Утсаараа хэдхэн минутад захиална. Тасралтгүй захиалсан сар бүрд амталгаа, бэлэг,
            хүргэлтийн хөнгөлөлт эдэлнэ.
          </p>
          <div className="mt-6 grid grid-cols-1 gap-2.5 sm:flex sm:flex-wrap">
            <Link
              href="/hariltsagch/burtgel"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-white px-6 py-2.5 text-center font-extrabold text-brand-700 shadow-[0_4px_12px_rgba(0,0,0,0.18)] transition hover:-translate-y-0.5 hover:bg-cream-100"
            >
              🏪 Дэлгүүрээ бүртгүүлэх
            </Link>
            <Link
              href="/brands/vidan"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border-[1.5px] border-white/40 px-6 py-2.5 text-center font-bold text-white transition hover:border-white"
            >
              Бүтээгдэхүүн үзэх
            </Link>
            <a
              href={`tel:${PARTNER_PHONES[0].tel}`}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border-[1.5px] border-white/40 px-6 py-2.5 text-center font-bold text-white transition hover:border-white"
            >
              📞 {PARTNER_PHONES[0].label}
            </a>
          </div>
        </header>

        {/* ============ Захиалах заавар ============ */}
        <Section title="Хэрхэн захиалах вэ">
          <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {steps.map((s, i) => (
              <li key={s.title} className="flex gap-3 rounded-xl bg-cream p-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-600 font-display text-sm font-black text-white">
                  {i + 1}
                </span>
                <div>
                  <div className="font-bold text-ink-900">{s.title}</div>
                  <p className="mt-1 text-sm leading-relaxed text-ink-700">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </Section>

        {/* ============ Шат ба урамшуулал ============ */}
        <Section title="Сар бүрийн хүргэлт, амталгаа, бэлэг">
          <p className="text-sm leading-relaxed text-ink-700">
            Захиалсан сар тань тасралтгүй үргэлжлэх тусам хүргэлтийн нөхцөл сайжирч, урамшуулал
            нэмэгдэнэ.
          </p>

          {/* Гар утсанд карт, том дэлгэцэнд хүснэгт */}
          <ul className="mt-4 grid grid-cols-1 gap-2.5 md:hidden">
            {PARTNER_LADDER.map((s) => (
              <li key={s.month} className="rounded-xl border border-ink-200 p-4">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-display font-extrabold text-ink-900">{s.month}</span>
                  <span className="text-sm text-ink-500">
                    захиалга <strong className="text-ink-900">{formatMnt(s.target)}</strong>
                  </span>
                </div>
                <div className="mt-2 text-sm text-ink-700">🚚 {s.delivery}</div>
                {s.reward && <div className="mt-1 text-sm font-bold text-brand-700">🎁 {s.reward}</div>}
              </li>
            ))}
          </ul>
          <div className="mt-4 hidden overflow-hidden rounded-xl border border-ink-200 md:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-cream text-[13px] text-ink-500">
                <tr>
                  <th className="px-4 py-3 font-bold">Сар</th>
                  <th className="px-4 py-3 font-bold">Зорилтот захиалга</th>
                  <th className="px-4 py-3 font-bold">Хүргэлт</th>
                  <th className="px-4 py-3 font-bold">Урамшуулал</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-200">
                {PARTNER_LADDER.map((s) => (
                  <tr key={s.month}>
                    <td className="px-4 py-3 font-bold text-ink-900">{s.month}</td>
                    <td className="px-4 py-3 tabular-nums text-ink-900">{formatMnt(s.target)}</td>
                    <td className="px-4 py-3 text-ink-700">{s.delivery}</td>
                    <td className="px-4 py-3 font-bold text-brand-700">{s.reward ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="mt-5 space-y-2.5 text-sm leading-relaxed text-ink-700">
            {PARTNER_RULES.map((r) => (
              <li key={r} className="flex gap-2.5">
                <span className="text-brand-600">✓</span>
                <span>{r}</span>
              </li>
            ))}
            <li className="flex gap-2.5">
              <span className="text-brand-600">✓</span>
              <span>
                Маршрутын өдрийн үнэгүй хүргэлт, амталгаа, бэлгийг манай ажилтан танай захиалгаар
                тулгаж олгоно. Танай дүүргийн түгээлтийн өдрийг ажилтан тань танилцуулна.
              </span>
            </li>
          </ul>
        </Section>

        {/* ============ Дэлгүүр урих ============ */}
        <section className="mt-6 rounded-2xl border-2 border-dashed border-brand-600/40 bg-cream p-5 md:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-xl font-extrabold tracking-tight text-ink-900 md:text-2xl">
              🤝 Дэлгүүр урих
            </h2>
            <span className="rounded-full bg-brand-600 px-2.5 py-0.5 text-xs font-bold text-white">
              {PARTNER_INVITE.from}-ээс
            </span>
          </div>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-900">{PARTNER_INVITE.text}</p>
          <p className="mt-1.5 text-sm text-ink-500">{PARTNER_INVITE.how}</p>
        </section>

        {/* ============ Үнийн жагсаалт ============ */}
        <Section id="une" title="Үнийн жагсаалт">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-ink-500">vidan.mn дээрх өнөөдрийн үнэ. Нэр дээр дарж дэлгэрэнгүйг харна.</p>
            <Link
              href="/print/hariltsagch"
              className="text-sm font-bold text-brand-700 underline-offset-2 hover:underline"
            >
              🖨 Хэвлэх хувилбар
            </Link>
          </div>
          {groups.length === 0 ? (
            <p className="mt-4 rounded-xl bg-cream p-4 text-sm text-ink-500">
              Үнийн жагсаалт түр харагдахгүй байна. {PARTNER_PHONES[0].label} утсаар лавлана уу.
            </p>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-x-8 gap-y-5 md:grid-cols-2">
              {groups.map((g) => (
                <div key={g.category}>
                  <h3 className="border-b border-ink-200 pb-1.5 text-[13px] font-extrabold uppercase tracking-wider text-ink-500">
                    {g.category}
                  </h3>
                  <ul className="mt-1">
                    {g.rows.map((p) => (
                      <li key={p.slug} className="flex items-baseline gap-3 py-1.5 text-sm">
                        <Link
                          href={`/products/${p.slug}`}
                          className="min-w-0 flex-1 text-ink-900 hover:text-brand-700"
                        >
                          {p.name}
                          {!p.inStock && (
                            <span className="ml-1.5 rounded bg-ink-100 px-1.5 py-0.5 text-[11px] font-bold text-ink-500">
                              Дууссан
                            </span>
                          )}
                        </Link>
                        <span className="shrink-0 font-bold tabular-nums text-ink-900">{formatMnt(p.price)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </Section>

        {/* ============ Холбоо барих ============ */}
        <section className="my-8 rounded-2xl bg-ink-900 p-6 text-white md:p-10">
          <h2 className="font-display text-2xl font-extrabold tracking-tight">Асуух зүйл байна уу?</h2>
          <p className="mt-2 max-w-[560px] text-[15px] leading-relaxed opacity-75">
            Захиалга, хүргэлт, урамшууллын талаар манай ажилтан туслахад бэлэн.
          </p>
          <div className="mt-6 grid grid-cols-1 gap-2.5 sm:flex sm:flex-wrap">
            {PARTNER_PHONES.map((p) => (
              <a
                key={p.tel}
                href={`tel:${p.tel}`}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand-600 px-6 py-2.5 font-bold text-white transition hover:-translate-y-0.5 hover:bg-brand-700"
              >
                📞 {p.label}
              </a>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
