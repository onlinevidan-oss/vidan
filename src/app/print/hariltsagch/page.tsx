import Link from "next/link";
import type { Metadata } from "next";
import { getPriceList } from "@/lib/queries/products";
import { getPublicCommerceSettings } from "@/lib/queries/public-settings";
import { formatMnt } from "@/lib/utils";
import { ubParts } from "@/lib/datetime";
import { qrSvgDataUrl } from "@/lib/qr-svg";
import { PrintButton } from "@/components/PrintButton";
import {
  PARTNER_BRANDS,
  PARTNER_INVITE,
  PARTNER_LADDER,
  PARTNER_PHONES,
  PARTNER_QR_URL,
  PARTNER_RULES,
} from "@/lib/partner-program";

/**
 * Харилцагчийн QR танилцуулга ба үнийн жагсаалт — хэвлэхэд бэлэн A4
 * (хөтөлбөрийн 4.1-Б №13, 4.6: "12.25-ны дотор хэвлүүлэх").
 * 1-р хуудас: QR + нөхцөл; 2-р хуудас: үнийн жагсаалт (сангийн өнөөдрийн үнэ).
 * Сайтын толгой/хөлгүй байхын тулд (customer) бүлгээс гадна байрлана.
 */
export const metadata: Metadata = {
  title: "Харилцагчийн танилцуулга — хэвлэх",
  robots: { index: false, follow: false },
};

export const revalidate = 300;

/** "2026.12.16" — УБ өдрөөр (рендэрээс гадуур тусад нь — react-hooks/purity) */
function ubToday() {
  const { year, month, day } = ubParts();
  return `${year}.${String(month).padStart(2, "0")}.${String(day).padStart(2, "0")}`;
}

const SHORT_STEPS = [
  "vidan.mn-д утасны дугаараараа нэвтэрнэ (SMS код)",
  "Бүтээгдэхүүнээ сагсандаа хийнэ",
  "Хаягт дэлгүүрийнхээ нэр, байршлыг бичнэ",
  "«Байгууллага»-г сонгож ТТД-гээ оруулна — QPay эсвэл нэхэмжлэлээр төлнө",
];

export default async function PartnerPrintPage() {
  const [prices, commerce] = await Promise.all([
    getPriceList(PARTNER_BRANDS),
    getPublicCommerceSettings(),
  ]);
  const qr = qrSvgDataUrl(PARTNER_QR_URL, { pad: 1 });
  const today = ubToday();

  const groups: { category: string; rows: typeof prices }[] = [];
  for (const row of prices) {
    const last = groups[groups.length - 1];
    if (last && last.category === row.category) last.rows.push(row);
    else groups.push({ category: row.category, rows: [row] });
  }

  const sheet =
    "mx-auto w-full max-w-[794px] bg-white p-8 text-ink-900 shadow-sm sm:p-12 print:max-w-none print:p-0 print:shadow-none";

  return (
    <div className="min-h-screen bg-ink-100 px-3 py-6 print:bg-white print:p-0">
      <div className="print-hide mx-auto mb-4 flex max-w-[794px] flex-wrap items-center justify-between gap-3">
        <Link href="/hariltsagch" className="text-sm font-bold text-ink-700 hover:text-brand-700">
          ← Харилцагчийн хуудас
        </Link>
        <div className="flex items-center gap-3">
          <span className="text-xs text-ink-500">A4 · 2 хуудас</span>
          <PrintButton />
        </div>
      </div>

      {/* ============ 1-р хуудас: QR танилцуулга ============ */}
      <article className={sheet}>
        <div className="flex items-start justify-between gap-6">
          <div className="min-w-0">
            {/* eslint-disable-next-line @next/next/no-img-element -- хэвлэх хуудас, оновчлол хэрэггүй */}
            <img src="/vidan-logo.png" alt="VIDAN" width={126} height={56} className="h-12 w-auto" />
            <p className="mt-5 text-[13px] font-bold uppercase tracking-wider text-brand-700">
              Харилцагч дэлгүүрт
            </p>
            <h1 className="mt-1 font-display text-[30px] font-black leading-[1.1] tracking-tight">
              VIDAN бүтээгдэхүүнийг
              <br />
              vidan.mn-ээс захиалаарай
            </h1>
            <p className="mt-3 max-w-[380px] text-[14px] leading-relaxed text-ink-700">
              Тасралтгүй захиалсан сар бүрд амталгаа, бэлэг, хүргэлтийн хөнгөлөлт эдэлнэ.
            </p>
          </div>
          <div className="shrink-0 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element -- data URL QR */}
            <img src={qr} alt="vidan.mn/hariltsagch QR" width={170} height={170} className="h-[170px] w-[170px]" />
            <div className="mt-1.5 text-[12px] font-bold">Утсаараа уншуулаарай</div>
            <div className="text-[12px] text-ink-500">vidan.mn/hariltsagch</div>
          </div>
        </div>

        <h2 className="mt-7 font-display text-[17px] font-extrabold">Хэрхэн захиалах вэ</h2>
        <ol className="mt-2 grid grid-cols-2 gap-2">
          {SHORT_STEPS.map((s, i) => (
            <li key={s} className="flex gap-2.5 rounded-lg border border-ink-200 p-2.5 text-[13px] leading-snug">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-600 text-[12px] font-black text-white print:[print-color-adjust:exact]">
                {i + 1}
              </span>
              <span>{s}</span>
            </li>
          ))}
        </ol>
        <p className="mt-1.5 text-[12px] text-ink-500">
          Захиалгын доод дүн {formatMnt(commerce.min_order_amount)}.
        </p>

        <h2 className="mt-6 font-display text-[17px] font-extrabold">Сар бүрийн хүргэлт, амталгаа, бэлэг</h2>
        <table className="mt-2 w-full border-collapse text-left text-[13px]">
          <thead>
            <tr className="border-b-2 border-ink-900 text-[12px]">
              <th className="py-1.5 pr-3 font-bold">Сар</th>
              <th className="py-1.5 pr-3 font-bold">Захиалга</th>
              <th className="py-1.5 pr-3 font-bold">Хүргэлт</th>
              <th className="py-1.5 font-bold">Урамшуулал</th>
            </tr>
          </thead>
          <tbody>
            {PARTNER_LADDER.map((s) => (
              <tr key={s.month} className="border-b border-ink-200 align-top">
                <td className="py-1.5 pr-3 font-bold whitespace-nowrap">{s.month}</td>
                <td className="py-1.5 pr-3 tabular-nums whitespace-nowrap">{formatMnt(s.target)}</td>
                <td className="py-1.5 pr-3">{s.delivery}</td>
                <td className="py-1.5 font-bold text-brand-700">{s.reward ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <ul className="mt-3 space-y-1 text-[12.5px] leading-snug text-ink-700">
          {PARTNER_RULES.map((r) => (
            <li key={r}>• {r}</li>
          ))}
        </ul>

        <div className="mt-5 rounded-lg border-2 border-dashed border-brand-600/50 p-3.5">
          <div className="font-display text-[15px] font-extrabold">
            Дэлгүүр урих <span className="text-[12px] font-bold text-brand-700">({PARTNER_INVITE.from}-ээс)</span>
          </div>
          <p className="mt-1 text-[13px] leading-snug">{PARTNER_INVITE.text}</p>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-ink-200 pt-3 text-[13px]">
          <span className="font-bold">
            📞 {PARTNER_PHONES.map((p) => p.label).join(" · ")}
          </span>
          <span className="text-ink-500">Дөрвөн Өлзий ХХК · www.vidan.mn</span>
        </div>
      </article>

      {/* ============ 2-р хуудас: Үнийн жагсаалт ============ */}
      <article className={`${sheet} print-break mt-6 print:mt-0`}>
        <div className="flex items-end justify-between gap-4 border-b-2 border-ink-900 pb-2">
          <div>
            <h1 className="font-display text-[22px] font-black tracking-tight">VIDAN — Үнийн жагсаалт</h1>
            <p className="text-[12px] text-ink-500">vidan.mn дээрх үнэ · {today}-ны байдлаар</p>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element -- data URL QR */}
          <img src={qr} alt="" width={64} height={64} className="h-16 w-16" />
        </div>

        {groups.length === 0 ? (
          <p className="mt-6 text-sm text-ink-500">Үнийн жагсаалтыг уншиж чадсангүй — дахин ачаална уу.</p>
        ) : (
          <div className="mt-4 columns-2 gap-8 text-[12.5px]">
            {groups.map((g) => (
              <section key={g.category} className="mb-4 break-inside-avoid">
                <h2 className="border-b border-ink-300 pb-0.5 text-[11.5px] font-extrabold uppercase tracking-wider text-ink-500">
                  {g.category}
                </h2>
                <ul>
                  {g.rows.map((p) => (
                    <li key={p.slug} className="flex items-baseline gap-2 border-b border-dotted border-ink-200 py-[3px]">
                      <span className="min-w-0 flex-1">{p.name}</span>
                      <span className="shrink-0 font-bold tabular-nums">{formatMnt(p.price)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
        <p className="mt-3 text-[11.5px] text-ink-500">
          Үнэ өөрчлөгдөж болно — хамгийн сүүлийн үнийг QR-аар уншуулж vidan.mn-ээс харна уу.
        </p>
      </article>
    </div>
  );
}
