import Link from "next/link";
import type { Metadata } from "next";
import { getCategories } from "@/lib/queries/products";
import { CategoryStrip } from "@/components/customer/CategoryCards";

/**
 * `notFound()` дуудсан үед гарах хуудас — /categories/xxx, /products/xxx,
 * /brands/xxx. Google-ийн крол хийдэг гол тохиолдол тул ангилал руу холбоос
 * тавьж, хэрэглэгч (ба crawler) гарах зам олдог болгоно.
 *
 * (customer)/layout.tsx ДОТОР рендерлэгддэг тул Header/Footer бэлэн байна.
 * Next нь 404 төлөвт `noindex`-ийг өөрөө оруулдаг — гараар тавихгүй.
 */
export const metadata: Metadata = { title: "Хуудас олдсонгүй" };

export default async function CustomerNotFound() {
  // 404 хуудас сангийн алдаанаас болж өөрөө унах нь болохгүй —
  // ангиллын тууз бол нэмэлт тус, зайлшгүй хэсэг биш.
  let categories: Awaited<ReturnType<typeof getCategories>> = [];
  try {
    categories = await getCategories();
  } catch {
    categories = [];
  }

  return (
    <section className="my-14 max-w-[720px]">
      <p className="font-display text-[56px] font-extrabold leading-none text-brand-600">
        404
      </p>
      <h1 className="mt-3 font-display text-2xl font-extrabold tracking-tight text-ink-900 md:text-3xl">
        Хуудас олдсонгүй
      </h1>
      <p className="mt-3 text-[15px] leading-relaxed text-ink-600">
        Хайсан хаяг өөрчлөгдсөн эсвэл бүтээгдэхүүн зарагдахаа больсон байж
        магадгүй. Доорх ангиллуудаас сонгох эсвэл бүх бүтээгдэхүүнийг харна уу.
      </p>

      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          href="/products"
          className="rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700"
        >
          Бүх бүтээгдэхүүн
        </Link>
        <Link
          href="/categories"
          className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink-700 ring-1 ring-ink-200 transition hover:ring-brand-600/40"
        >
          Ангиллууд
        </Link>
        <Link
          href="/"
          className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink-700 ring-1 ring-ink-200 transition hover:ring-brand-600/40"
        >
          Нүүр хуудас
        </Link>
      </div>

      <CategoryStrip categories={categories} />

      <p className="mt-8 text-sm text-ink-500">
        Хэрэгтэй зүйл олдохгүй бол{" "}
        <Link href="/feedback" className="font-semibold text-brand-600 hover:text-brand-700">
          бидэнд бичээрэй
        </Link>
        .
      </p>
    </section>
  );
}
