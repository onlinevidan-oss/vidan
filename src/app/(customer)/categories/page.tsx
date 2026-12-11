import type { Metadata } from "next";
import Link from "next/link";
import { getCategoriesWithProductCount } from "@/lib/queries/products";
import { CategoryGrid } from "@/components/customer/CategoryCards";

/**
 * Ангиллын индекс хуудас.
 *
 * Google энэ хаягийг крол хийгээд 404 авч байсан (сегментэд зөвхөн [slug]
 * байсан). 2026-12-11-ний SEO аудитаар нэмэв — ангиллын хуудсууд руу чиглэх
 * гол зангилаа болно.
 */
export const revalidate = 300;

const DESCRIPTION =
  "VIDAN-ы нухаш, даршил, чанамал, компот, амтлагч, зөгийн бал, шүүс — ангилал тус бүрээр үнэ, савлагаа, орцын мэдээллийг харж онлайнаар захиалаарай.";

export const metadata: Metadata = {
  title: "Ангиллууд",
  description: DESCRIPTION,
  alternates: { canonical: "/categories" },
  openGraph: {
    title: "Ангиллууд | VIDAN",
    description: DESCRIPTION,
    url: "/categories",
  },
};

export default async function CategoriesIndexPage() {
  const categories = await getCategoriesWithProductCount();
  const total = categories.reduce((sum, c) => sum + c.product_count, 0);

  return (
    <div className="my-6">
      <nav aria-label="Breadcrumb" className="mb-3 flex gap-2 text-xs text-ink-500">
        <Link href="/">Нүүр</Link>
        <span>/</span>
        <span>Ангиллууд</span>
      </nav>

      <header className="max-w-[760px]">
        <h1 className="font-display text-2xl font-black leading-tight text-ink-900 md:text-3xl">
          Ангиллууд
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-ink-600">
          Дөрвөн Өлзий ХХК 1996 оноос эх орны хөрсний хүнсний ногоо, жимсээр
          нухаш, даршил, чанамал, компот болон шүүс үйлдвэрлэдэг. Ангилал тус
          бүрт савлагаа, орц, хадгалах хугацааны мэдээлэл бүрэн байна.
        </p>
        <p className="mt-2 text-sm text-ink-500">
          {categories.length} ангилал · {total} төрөл бүтээгдэхүүн
        </p>
      </header>

      <section className="mt-7">
        <CategoryGrid categories={categories} />
      </section>

      <section className="mt-10 max-w-[760px]">
        <h2 className="font-display text-xl font-bold text-ink-900">
          Ангиллаа хэрхэн сонгох вэ
        </h2>
        <p className="mt-2 text-[15px] leading-relaxed text-ink-600">
          Хоолны амтлагч, шөлний суурь болгоход{" "}
          <Link href="/categories/nuhash" className="font-semibold text-brand-600 hover:text-brand-700">
            нухаш
          </Link>{" "}
          болон{" "}
          <Link href="/categories/amtlagch" className="font-semibold text-brand-600 hover:text-brand-700">
            амтлагч
          </Link>
          , ширээний салат, зууш болгоход{" "}
          <Link href="/categories/darshil" className="font-semibold text-brand-600 hover:text-brand-700">
            даршил
          </Link>
          , цай, талх, боовтой хэрэглэхэд{" "}
          <Link href="/categories/chanamal" className="font-semibold text-brand-600 hover:text-brand-700">
            чанамал
          </Link>{" "}
          болон{" "}
          <Link href="/categories/honey" className="font-semibold text-brand-600 hover:text-brand-700">
            зөгийн бал
          </Link>
          , хүүхдэд болон амралтад{" "}
          <Link href="/categories/compote" className="font-semibold text-brand-600 hover:text-brand-700">
            компот
          </Link>{" "}
          ба{" "}
          <Link href="/categories/shuus" className="font-semibold text-brand-600 hover:text-brand-700">
            шүүс
          </Link>{" "}
          тохиромжтой.
        </p>
        <p className="mt-4">
          <Link
            href="/products"
            className="inline-flex rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700"
          >
            Бүх бүтээгдэхүүнийг харах
          </Link>
        </p>
      </section>
    </div>
  );
}
