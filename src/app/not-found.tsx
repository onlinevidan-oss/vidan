import Link from "next/link";
import type { Metadata } from "next";
import { Logo } from "@/components/ui/Logo";

/**
 * Огт таараагүй хаяг (/zzz гэх мэт). Next-ийн баримтаар root not-found нь
 * root layout ДОТОР л рендерлэгддэг — (customer)/layout.tsx-ийн Header/Footer
 * ГАРАХГҮЙ. Тиймээс өөрөө бүрэн харагдах ёстой.
 *
 * Санд дуудлага ЗОРИУД хийхгүй: ямар ч нөхцөлд өөрөө тайван буцахын тулд.
 * Next нь 404 төлөвт `noindex`-ийг өөрөө оруулна.
 */
export const metadata: Metadata = { title: "Хуудас олдсонгүй" };

export default function RootNotFound() {
  return (
    <main className="mx-auto flex w-full max-w-[720px] flex-1 flex-col justify-center px-5 py-20">
      <Logo height={44} />
      <p className="mt-10 font-display text-[56px] font-extrabold leading-none text-brand-600">
        404
      </p>
      <h1 className="mt-3 font-display text-2xl font-extrabold tracking-tight text-ink-900 md:text-3xl">
        Хуудас олдсонгүй
      </h1>
      <p className="mt-3 text-[15px] leading-relaxed text-ink-600">
        Таны оруулсан хаяг байхгүй эсвэл өөрчлөгдсөн байна.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          href="/"
          className="rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700"
        >
          Нүүр хуудас
        </Link>
        <Link
          href="/products"
          className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink-700 ring-1 ring-ink-200 transition hover:ring-brand-600/40"
        >
          Бүх бүтээгдэхүүн
        </Link>
      </div>
    </main>
  );
}
