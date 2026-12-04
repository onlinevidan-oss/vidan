import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductCard } from "@/components/customer/ProductCard";
import { getCategories, getCategoriesWithProductCount, getCategoryBySlug, getProducts } from "@/lib/queries/products";
import { categoryLook } from "@/lib/category-look";
import { ViewItemListEvent } from "@/components/analytics/EcommerceEvents";

export const revalidate = 300;
type SlugPageProps = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  const categories = await getCategories();
  return categories.map((category) => ({ slug: category.slug }));
}

export async function generateMetadata({ params }: SlugPageProps): Promise<Metadata> {
  const { slug } = await params;
  const category = await getCategoryBySlug(slug);
  if (!category) return { title: "Ангилал олдсонгүй", robots: { index: false, follow: false } };
  const description =
    category.meta_description?.trim() ||
    `${category.name_mn} ангиллын VIDAN бүтээгдэхүүнүүдийн үнэ, савлагаа, орц болон нөөцийн мэдээллийг үзэж онлайнаар захиалаарай.`;
  return {
    title: category.name_mn,
    description,
    alternates: { canonical: `/categories/${slug}` },
    openGraph: { title: `${category.name_mn} | VIDAN`, description, url: `/categories/${slug}` },
  };
}

export default async function CategoryPage({ params }: SlugPageProps) {
  const { slug } = await params;
  const category = await getCategoryBySlug(slug);
  if (!category) notFound();
  const [products, allCategories] = await Promise.all([
    getProducts({ categorySlug: slug, sort: "newest" }),
    getCategoriesWithProductCount(),
  ]);
  const look = categoryLook(slug, category.emoji);
  return (
    <div className="my-6">
      <ViewItemListEvent listId={`category_${slug}`} listName={category.name_mn} items={products.map((product) => ({ item_id: product.id, item_name: product.name_mn, item_category: category.name_mn, price: Number(product.price), quantity: 1 }))} />
      <nav aria-label="Breadcrumb" className="mb-3 flex gap-2 text-xs text-ink-500">
        <Link href="/">Нүүр</Link><span>/</span><Link href="/products">Бүтээгдэхүүн</Link><span>/</span><span>{category.name_mn}</span>
      </nav>
      <header
        className="relative overflow-hidden rounded-2xl p-6 md:p-9"
        style={{ background: `linear-gradient(135deg, #ffffff 0%, #ffffff 45%, ${look.tint} 100%)` }}
      >
        {/* Чимэглэл — баруун талд бүдэг том эможинууд */}
        <div aria-hidden className="pointer-events-none absolute -right-4 -top-4 select-none md:right-6 md:top-4">
          <span className="absolute right-0 top-0 rotate-12 text-[88px] opacity-25 md:text-[130px]">{look.deco[0]}</span>
          <span className="absolute right-24 top-24 -rotate-12 text-[44px] opacity-20 max-md:hidden">{look.deco[1]}</span>
          <span className="absolute right-6 top-40 rotate-6 text-[52px] opacity-20 max-md:hidden">{look.deco[2]}</span>
        </div>

        <div className="relative flex items-center gap-4">
          <span
            aria-hidden
            className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-3xl shadow-sm ring-1 ring-black/5 md:h-16 md:w-16 md:text-4xl"
            style={{ background: look.tint }}
          >
            {look.emoji}
          </span>
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-black leading-tight text-ink-900 md:text-3xl">{category.name_mn}</h1>
            <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-lime-100 px-2.5 py-0.5 text-xs font-bold text-lime-700">
              {products.length} бүтээгдэхүүн
            </span>
          </div>
        </div>
        <div className="relative">
          <CategoryIntro
            text={category.intro_mn}
            fallback={`${category.name_mn} ангиллын бүтээгдэхүүнүүдийн үнэ, савлагаа, орц, хадгалалтын мэдээллийг харьцуулж сонгоорой.`}
          />
        </div>
      </header>

      {/* Бусад ангилал руу шилжих жижиг товчлуурууд */}
      <nav aria-label="Ангиллууд" className="-mx-5 mt-5 overflow-x-auto px-5">
        <div className="flex w-max gap-2 pb-1">
          {allCategories.map((c) => {
            const l = categoryLook(c.slug, c.emoji);
            const active = c.slug === slug;
            return (
              <Link
                key={c.id}
                href={`/categories/${c.slug}`}
                aria-current={active ? "page" : undefined}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-[13px] font-semibold transition ${
                  active
                    ? "bg-brand-600 text-white shadow-sm"
                    : "bg-white text-ink-700 ring-1 ring-ink-200 hover:-translate-y-0.5 hover:ring-brand-600/40"
                }`}
              >
                <span aria-hidden>{l.emoji}</span>
                {c.name_mn}
              </Link>
            );
          })}
        </div>
      </nav>

      <section className="mt-8">
        <div className="mb-5 flex items-end justify-between">
          <h2 className="font-display text-2xl font-extrabold">Бүтээгдэхүүнүүд</h2>
          <span className="text-sm text-ink-500">{products.length} төрөл</span>
        </div>
        {products.length ? <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">{products.map((product) => <ProductCard key={product.id} product={product} />)}</div> : <p className="rounded-xl bg-white p-6 text-ink-500">Энэ ангилалд бүтээгдэхүүн алга.</p>}
      </section>
      {!category.intro_mn?.trim() && (
      <section className="mt-10 rounded-2xl border border-ink-200 bg-white p-6">
        <h2 className="font-display text-xl font-extrabold">Сонгоход анхаарах зүйл</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-700">Бүтээгдэхүүний цэвэр жин, орц, хадгалах хугацаа болон нөөцийг дэлгэрэнгүй хуудаснаас шалгана уу. Улаанбаатар хотын хүргэлтийн нөхцөлийг <Link className="font-bold text-brand-600" href="/delivery">эндээс</Link> үзнэ үү.</p>
      </section>
      )}
    </div>
  );
}

/**
 * Ангиллын танилцуулга. Админы бичсэн текстийг хоосон мөрөөр нь догол мөр
 * болгон хуваана. Бичээгүй бол хуучин ерөнхий өгүүлбэр гарна — 8 ангилал
 * бүгд ижил текстгүй болохын тулд энд жинхэнэ контент бичих нь зорилго.
 */
function CategoryIntro({ text, fallback }: { text: string | null; fallback: string }) {
  const parts = (text?.trim() || fallback).split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  return (
    <div className="mt-3 max-w-3xl space-y-3">
      {parts.map((p, i) => (
        <p key={i} className="leading-relaxed text-ink-700">{p}</p>
      ))}
    </div>
  );
}
