import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatMnt } from "@/lib/utils";

/**
 * Найзаа урих — урилгын холбоос → /r/<код> (0059).
 *
 * Нэвтэрсэн хүн энэ хуудсыг нээмэгц claim_referral() "хэн урьсан"-ыг
 * бүртгэнэ. Нэвтрээгүй бол нэвтрээд энд буцаж ирнэ (/k/-тэй ижил зам).
 * Найз урилгаас хойш хийсэн анхны захиалгаа төлөхөд урьсан хүнд эрх
 * автоматаар үүснэ (orders_after_paid_loyalty).
 */
export const metadata = { title: "Найзын урилга", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const BTN =
  "mt-6 block rounded-[12px] bg-brand-600 py-3.5 text-base font-extrabold text-white transition hover:bg-brand-700";

export default async function ReferralPage({ params }: PageProps<"/r/[code]">) {
  const { code } = await params;
  const supabase = await createClient();
  const { data } = await supabase.rpc("claim_referral", { p_code: code });
  const row = Array.isArray(data) ? data[0] : data;
  const status = row?.status ?? "not_found";
  const amount = formatMnt(row?.amount != null ? Number(row.amount) : 5000);

  const content: Record<
    string,
    { icon: string; title: string; text?: React.ReactNode; href: string; cta: string }
  > = {
    // Нэвтрээгүй — нэвтэрч баталгаажуулна
    auth: {
      icon: "🎁",
      title: "Найз тань таныг VIDAN-д урьсан байна",
      text: <>Утасны дугаараараа нэвтэрч урилгаа баталгаажуулаад анхны захиалгаа хийгээрэй.</>,
      href: `/login?next=${encodeURIComponent(`/r/${code}`)}`,
      cta: "Нэвтэрч баталгаажуулах",
    },
    claimed: {
      icon: "🎉",
      title: "Урилга баталгаажлаа",
      text: <>Одоо анхны захиалгаа хийгээрэй.</>,
      href: "/products",
      cta: "Бүтээгдэхүүн сонгох",
    },
    self: {
      icon: "🔗",
      title: "Энэ бол таны урилгын холбоос",
      text: (
        <>
          Холбоосоо найзууддаа илгээгээрэй. Найз тань анхны захиалгаа хийхэд танд{" "}
          <strong className="text-ink-900">{amount}-ийн эрх</strong> олгоно.
        </>
      ),
      href: "/account",
      cta: "Миний мэдээлэл",
    },
    already: {
      icon: "✓",
      title: "Та урилгаар бүртгэгдсэн байна",
      text: <>Таныг өөр найз тань аль хэдийн урьсан байна.</>,
      href: "/products",
      cta: "Бүтээгдэхүүн сонгох",
    },
    not_new: {
      icon: "💚",
      title: "Та манай хэрэглэгч байна",
      // Урилга зөвхөн анхны захиалгад хүчинтэй — гэхдээ "хүчингүй" гэж
      // хэлэхгүй (эзний хүсэлт), өөрөө урихад урина
      text: (
        <>
          Та найзаа уриад <strong className="text-ink-900">{amount}-ийн урамшууллаа</strong>{" "}
          аваарай.
        </>
      ),
      href: "/account",
      cta: "Миний урилгын холбоос",
    },
    inactive: {
      icon: "⏸",
      title: "Урилгын хөтөлбөр одоогоор идэвхгүй",
      href: "/products",
      cta: "Бүтээгдэхүүн сонгох",
    },
    not_found: {
      icon: "?",
      title: "Урилгын холбоос олдсонгүй",
      text: <>Холбоосоо шалгаад дахин оролдоно уу.</>,
      href: "/products",
      cta: "Бүтээгдэхүүн сонгох",
    },
  };
  const c = content[status] ?? content.not_found;

  return (
    <div className="my-10 grid grid-cols-1 place-items-center px-4">
      <div className="w-full max-w-md rounded-2xl border-[1.5px] border-ink-200 bg-white p-8 text-center">
        <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-full bg-brand-50 text-3xl text-brand-700">
          {c.icon}
        </div>
        <h1 className="font-display mb-2 text-xl font-extrabold text-ink-900">{c.title}</h1>
        {c.text && <p className="text-sm leading-relaxed text-ink-700">{c.text}</p>}
        <Link href={c.href} className={BTN}>
          {c.cta}
        </Link>
      </div>
    </div>
  );
}
