import Link from "next/link";
import { FilterPanel } from "@/components/customer/FilterPanel";
import { ProductCard } from "@/components/customer/ProductCard";
import { notFound, permanentRedirect } from "next/navigation";
import {
  getBrandBySlug,
  getBrands,
  getCategoriesWithProductCount,
  getCategoryBySlug,
  getProducts,
  type ProductSort,
} from "@/lib/queries/products";
import type { Metadata } from "next";
import { SearchEvent, ViewItemListEvent } from "@/components/analytics/EcommerceEvents";

export async function generateMetadata({ searchParams }: PageProps<"/products">): Promise<Metadata> {
  const params = await searchParams;
  const categorySlug = typeof params.category === "string" ? params.category : undefined;
  const brandSlug = typeof params.brand === "string" ? params.brand : undefined;

  // Байхгүй ангилал/брэнд → 404. Өмнө нь 200 + `index` буцаад хоосон
  // жагсаалт үзүүлдэг байсан (soft 404) тул Google 30 орчим хог хаягийг
  // "крол хийсэн ч аваагүй" гэж хуримтлуулсан. 2026-12-11 SEO аудит.
  // getCategoryBySlug / getBrandBySlug хоёул cache()-тэй тул хуудасны
  // биетэй нэг л DB залгалт хуваалцана.
  const [category, brand] = await Promise.all([
    categorySlug ? getCategoryBySlug(categorySlug) : null,
    brandSlug ? getBrandBySlug(brandSlug) : null,
  ]);
  if ((categorySlug && !category) || (brandSlug && !brand)) {
    return { title: "Олдсонгүй", robots: { index: false, follow: false } };
  }

  // Шүүлттэй бүх хувилбарыг индексээс хасна: нэг хэмжээст шүүлт бүрд
  // аль хэдийн canonical буух хуудас бий (/categories/X, /brands/X),
  // хослолууд нь зүгээр л давхардал үүсгэдэг. follow: true — жин урсана.
  const shouldNoIndex =
    categorySlug !== undefined ||
    brandSlug !== undefined ||
    typeof params.search === "string" ||
    typeof params.sort === "string" ||
    params.new === "true" ||
    params.sale === "true";

  return {
    title: "Бүтээгдэхүүн",
    description: "VIDAN, Алимхан, Мангас, Owolovo брэндийн нухаш, даршилсан ногоо, чанамал, зөгийн бал болон шүүсийг онлайнаар захиалаарай.",
    alternates: { canonical: "/products" },
    robots: shouldNoIndex ? { index: false, follow: true } : { index: true, follow: true },
    openGraph: { url: "/products", title: "Бүтээгдэхүүн | VIDAN" },
  };
}
// `searchParams` уншсанаар Next.js автоматаар динамик renderлэдэг,
// тиймээс force-dynamic шаардлагагүй; жирийн /products шалтгаангүй
// тохиолдолд CDN кэшлэгдэх боломжтой.
export const revalidate = 30;

export default async function ProductsPage({
  searchParams,
}: PageProps<"/products">) {
  const params = await searchParams;
  const categorySlug = typeof params.category === "string" ? params.category : undefined;
  const brandSlug = typeof params.brand === "string" ? params.brand : undefined;
  const isNew = params.new === "true";
  const saleOnly = params.sale === "true";
  const search = typeof params.search === "string" ? params.search : undefined;
  const sort = (typeof params.sort === "string" ? params.sort : "newest") as ProductSort;

  // Байхгүй ангилал/брэнд → жинхэнэ 404 (өмнө нь 200 + хоосон жагсаалт).
  // getCategoriesWithProductCount-д үндэслэж БОЛОХГҮЙ: getProducts-ийн хоосон
  // үр дүн нь "байхгүй ангилал" ба "хоосон ангилал" хоёрыг ялгахгүй
  // (categories!inner join). Хоёул cache()-тэй тул generateMetadata-тай нэг л
  // DB залгалт хуваалцана.
  const [category, brand] = await Promise.all([
    categorySlug ? getCategoryBySlug(categorySlug) : null,
    brandSlug ? getBrandBySlug(brandSlug) : null,
  ]);
  if ((categorySlug && !category) || (brandSlug && !brand)) notFound();

  // `?category=X` ГАНЦААРАА ирвэл /categories/X-тэй яг ижил агуулга харуулдаг
  // ч canonical нь /products руу заадаг байсан — Google аль нь жинхэнэ болохыг
  // ялгаж чадахгүй ("Duplicate without user-selected canonical", 4 хаяг).
  // 308-аар нэгтгэнэ: redirect() биш (тэр 307 буцаадаг тул жин шилжихгүй).
  // Энэ хаяг UI-аас хүрэх замгүй — доорх ангиллын холбоос /categories/X руу
  // чиглэдэг — тул зөвхөн хуучин/гадны холбоосоор л ирнэ.
  const hasOtherFilters =
    brandSlug !== undefined ||
    isNew ||
    saleOnly ||
    search !== undefined ||
    typeof params.sort === "string";
  if (categorySlug && !hasOtherFilters) {
    permanentRedirect(`/categories/${categorySlug}`);
  }

  const [categories, brands] = await Promise.all([
    getCategoriesWithProductCount(),
    getBrands(),
  ]);
  // Дээр баталсан тул жагсаалтаас заавал олдоно (союз төрөл үүсгэхгүй).
  const activeBrand = brands.find((b) => b.slug === brandSlug);

  // Хайлтын үг брэндийн нэртэй таарвал (жнь. "owolovo", "мангас")
  // тухайн брэндийн бүх бараа мөн үр дүнд орно
  const searchTerm = search?.trim().toLowerCase();
  const searchBrand = searchTerm
    ? brands.find((b) => b.name.toLowerCase().includes(searchTerm))
    : undefined;

  const products = await getProducts({
    categorySlug,
    brandId: activeBrand?.id,
    isNew,
    saleOnly,
    search,
    searchBrandId: searchBrand?.id,
    sort,
  });

  const activeCategory = categories.find((c) => c.slug === categorySlug);
  const pageTitle = isNew
    ? "Шинээр гарсан"
    : saleOnly
      ? "Хямдрал"
      : search
        ? `"${search}" хайлт`
        : activeCategory
          ? activeCategory.name_mn
          : activeBrand
            ? activeBrand.name
            : "Бүх бүтээгдэхүүн";

  return (
    <div className="my-6">
      <ViewItemListEvent
        listId="products"
        listName={pageTitle}
        items={products.map((product) => ({ item_id: product.id, item_name: product.name_mn, item_category: product.category?.name_mn ?? undefined, price: Number(product.price), quantity: 1 }))}
      />
      {search && <SearchEvent term={search} />}
      {/* Breadcrumb + title */}
      <div className="mb-6">
        <nav aria-label="Breadcrumb" className="mb-2 flex items-center gap-2 text-xs text-ink-500">
          <Link href="/" className="hover:text-brand-700">Нүүр</Link>
          <span>/</span>
          <Link href="/products" className="hover:text-brand-700">Бүтээгдэхүүн</Link>
          {(activeCategory || isNew || saleOnly || search) && (
            <>
              <span>/</span>
              <span className="text-ink-700">{pageTitle}</span>
            </>
          )}
        </nav>
        <h1 className="font-display text-3xl md:text-[34px] font-black tracking-tight text-ink-900">
          {pageTitle}
        </h1>
        <p className="mt-1 text-sm text-ink-500">
          Нийт <strong className="text-ink-900">{products.length}</strong> бүтээгдэхүүн олдлоо
        </p>
      </div>

      {/* grid-cols-1: баганын тоо заагаагүй grid нь агуулгынхаа хамгийн бага
          өргөнөөр тэлдэг тул нарийн утсан дээр (≤375px) хуудас дэлгэцээс
          өргөн болж хажуу тийш гулсдаг байв */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[240px_1fr]">
        {/* Sidebar filters — утсанд эвхээстэй */}
        <FilterPanel
          activeCount={
            [brandSlug, categorySlug, isNew || undefined, saleOnly || undefined]
              .filter(Boolean).length
          }
        >
          <div className="rounded-2xl border border-ink-200 bg-white p-5">
            <h3 className="font-display mb-3.5 text-sm font-extrabold uppercase tracking-wider text-ink-700">
              Брэнд
            </h3>
            <ul className="space-y-1.5">
              <li>
                <Link
                  href="/products"
                  className={
                    !brandSlug && !categorySlug && !isNew && !saleOnly
                      ? "flex items-center justify-between rounded-lg bg-brand-100 px-3 py-2 text-sm font-bold text-brand-700"
                      : "flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-cream"
                  }
                >
                  <span>Бүгд</span>
                </Link>
              </li>
              {brands.map((b) => (
                <li key={b.id}>
                  <Link
                    href={`/brands/${b.slug}`}
                    className={
                      brandSlug === b.slug
                        ? "flex items-center justify-between rounded-lg bg-brand-100 px-3 py-2 text-sm font-bold text-brand-700"
                        : "flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-cream"
                    }
                  >
                    <span>{b.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-ink-200 bg-white p-5">
            <h3 className="font-display mb-3.5 text-sm font-extrabold uppercase tracking-wider text-ink-700">
              Ангилал
            </h3>
            <ul className="space-y-1.5">
              <li>
                <Link
                  href="/products"
                  className={
                    !categorySlug && !isNew && !saleOnly
                      ? "flex items-center justify-between rounded-lg bg-brand-100 px-3 py-2 text-sm font-bold text-brand-700"
                      : "flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-cream"
                  }
                >
                  <span>Бүгд</span>
                </Link>
              </li>
              {categories.map((c) => (
                <li key={c.id}>
                  <Link
                    // Үргэлж /categories/X. Өмнө нь брэнд сонгоостой үед
                    // `?brand=X&category=Y` үүсгэдэг байсан нь 13 хоосон
                    // хослолыг крол хийлгэсэн (жнь. Мангас + зөгийн бал).
                    // Брэндийн холбоос нь аль хэдийн /brands/X руу чиглэдэг
                    // тул энэ нь тэр загвартай нийцнэ. 2026-12-11 SEO аудит.
                    href={`/categories/${c.slug}`}
                    className={
                      categorySlug === c.slug
                        ? "flex items-center justify-between rounded-lg bg-brand-100 px-3 py-2 text-sm font-bold text-brand-700"
                        : "flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-cream"
                    }
                  >
                    <span>{c.name_mn}</span>
                    <span className="text-xs text-ink-500">{c.product_count}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-ink-200 bg-white p-5">
            <h3 className="font-display mb-3.5 text-sm font-extrabold uppercase tracking-wider text-ink-700">
              Шүүлтүүр
            </h3>
            <ul className="space-y-1.5">
              <li>
                <Link
                  href="/products?new=true"
                  className={
                    isNew
                      ? "block rounded-lg bg-lime-100 px-3 py-2 text-sm font-bold text-lime-700"
                      : "block rounded-lg px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-cream"
                  }
                >
                  ⭐ Шинээр гарсан
                </Link>
              </li>
              <li>
                <Link
                  href="/products?sale=true"
                  className={
                    saleOnly
                      ? "block rounded-lg bg-brand-100 px-3 py-2 text-sm font-bold text-brand-700"
                      : "block rounded-lg px-3 py-2 text-sm font-medium text-ink-700 transition hover:bg-cream"
                  }
                >
                  🔥 Хямдрал
                </Link>
              </li>
            </ul>
          </div>
        </FilterPanel>

        {/* Products grid */}
        <section>
          {/* Sort bar */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ink-200 bg-white px-4 py-3">
            <form className="flex-1 max-w-[400px]" method="get">
              <div className="relative">
                <input
                  name="search"
                  type="text"
                  defaultValue={search ?? ""}
                  placeholder="Бүтээгдэхүүний нэрээр хайх..."
                  className="w-full rounded-lg border-[1.5px] border-ink-200 bg-cream px-3 py-2 pl-9 text-[13px] outline-none transition focus:border-brand-500 focus:bg-white focus:shadow-[0_0_0_3px_var(--color-brand-100)]"
                />
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[13px] opacity-50">
                  🔍
                </span>
              </div>
            </form>

            <SortForm
              currentSort={sort}
              currentBrand={brandSlug}
              currentCategory={categorySlug}
              currentNew={isNew}
              currentSale={saleOnly}
              currentSearch={search}
            />
          </div>

          {products.length === 0 ? (
            <div className="grid place-items-center rounded-2xl border-[1.5px] border-dashed border-ink-200 bg-white p-16 text-center">
              <div className="mb-3 text-5xl opacity-40">🫙</div>
              <div className="font-display text-lg font-bold text-ink-700">
                Бүтээгдэхүүн олдсонгүй
              </div>
              <p className="mt-1 text-sm text-ink-500">
                Шүүлтүүр эсвэл хайлтын нөхцөлийг өөрчилж үзнэ үү
              </p>
              <Link
                href="/products"
                className="mt-5 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-brand-700"
              >
                Бүх бүтээгдэхүүнийг үзэх
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4">
              {products.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function SortForm({
  currentSort,
  currentBrand,
  currentCategory,
  currentNew,
  currentSale,
  currentSearch,
}: {
  currentSort: ProductSort;
  currentBrand?: string;
  currentCategory?: string;
  currentNew: boolean;
  currentSale: boolean;
  currentSearch?: string;
}) {
  return (
    <form method="get" className="flex flex-wrap items-center gap-2">
      {/* Persist other filters as hidden inputs */}
      {/* brand-ыг хадгалдаггүй байсан — брэнд шүүлттэй үед эрэмбэ солиход
          шүүлтүүр чимээгүй алга болдог алдаа байв. */}
      {currentBrand && <input type="hidden" name="brand" value={currentBrand} />}
      {currentCategory && <input type="hidden" name="category" value={currentCategory} />}
      {currentNew && <input type="hidden" name="new" value="true" />}
      {currentSale && <input type="hidden" name="sale" value="true" />}
      {currentSearch && <input type="hidden" name="search" value={currentSearch} />}
      <label className="text-xs font-bold uppercase tracking-wider text-ink-500">
        Эрэмбэ:
      </label>
      <select
        name="sort"
        defaultValue={currentSort}
        className="min-w-0 rounded-lg border-[1.5px] border-ink-200 bg-white px-3 py-1.5 text-[13px] font-semibold outline-none transition focus:border-brand-500"
      >
        <option value="newest">Шинээр</option>
        <option value="price-asc">Үнэ: бага → их</option>
        <option value="price-desc">Үнэ: их → бага</option>
        <option value="name">Нэрээр</option>
      </select>
      <button
        type="submit"
        className="rounded-lg bg-ink-900 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-ink-800"
      >
        Хэрэгжүүлэх
      </button>
    </form>
  );
}
