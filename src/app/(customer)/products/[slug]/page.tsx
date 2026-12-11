import Link from "next/link";
import { htmlToText } from "@/lib/html";
import { HeartProgramNote } from "@/components/customer/HeartProgramNote";
import { notFound } from "next/navigation";
import { ProductCard } from "@/components/customer/ProductCard";
import { AddToCartBlock } from "@/components/customer/AddToCartBlock";
import { ProductGallery } from "@/components/customer/ProductGallery";
import { getProductBySlug, getProducts, getRelatedProducts } from "@/lib/queries/products";
import { getProductMeta, getProductTag } from "@/lib/product-meta";
import { formatMnt } from "@/lib/utils";
import { ViewItemEvent } from "@/components/analytics/EcommerceEvents";
import type { Metadata } from "next";
import { SITE_URL, safeJsonLd } from "@/lib/seo";
import { getPublicCommerceSettings } from "@/lib/queries/public-settings";
import { shippingForQty, shippingVat } from "@/lib/pricing";

export const revalidate = 60;

export async function generateStaticParams() {
  const products = await getProducts({ sort: "newest" });
  return products.map((product) => ({ slug: product.slug }));
}

export async function generateMetadata({ params }: PageProps<"/products/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Олдсонгүй", robots: { index: false, follow: false } };
  const description =
    htmlToText(product.meta_description || product.short_description || product.description) ||
    `${product.name_mn} бүтээгдэхүүнийг VIDAN онлайн дэлгүүрээс захиалаарай.`;
  const images = [...(product.images ?? [])].sort(
    (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0),
  );
  const canonical = `/products/${product.slug}`;
  // Хайлтад гарах гарчиг. Хуудсан дээрх <h1> нь name_mn хэвээр үлдэнэ.
  const seoTitle = product.meta_title?.trim() || product.name_mn;
  return {
    title: seoTitle,
    description,
    alternates: { canonical },
    openGraph: {
      type: "website",
      locale: "mn_MN",
      url: canonical,
      title: `${seoTitle} | VIDAN`,
      description,
      images: images[0] ? [{ url: images[0].url, alt: product.name_mn }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: `${seoTitle} | VIDAN`,
      description,
      images: images[0] ? [images[0].url] : undefined,
    },
  };
}

export default async function ProductDetailPage({
  params,
}: PageProps<"/products/[slug]">) {
  const { slug } = await params;
  const [product, commerce] = await Promise.all([
    getProductBySlug(slug),
    getPublicCommerceSettings(),
  ]);
  if (!product) notFound();

  // JSON-LD-ийн хүргэлтийн үнэ. Тоог ХАТУУ бичихгүй — админаас засагддаг
  // site_settings('commerce')-оос уншина, ингэснээр үнэ сольвол схем дагана.
  // НӨАТ: бараан дээр нэмэхгүй, ХҮРГЭЛТ дээр 10% нэмнэ (pricing.ts-ийн дүрэм)
  // → 8,000 + 800 = 8,800₮. Сагс, төлбөр, и-баримттай ижил тоо гарна.
  const shippingBase = shippingForQty(1, commerce);
  const shippingTotal = shippingBase + shippingVat(shippingBase);

  // Энэ хуудас RLS-ээр уншигдсан тул `!is_active` гэдэг нь keep_page=true
  // гэсэн үг (0060) — "Дууссан" гэж үзүүлээд хайлтын зэрэглэлээ хадгална.
  const soldOut = !product.is_active;

  const related = product.category_id
    ? await getRelatedProducts(product.category_id, product.id, 4)
    : [];

  const meta = getProductMeta(product.sku);
  const { tag, tagText } = getProductTag(product);
  const discountPct =
    product.old_price && product.old_price > product.price
      ? Math.round(((product.old_price - product.price) / product.old_price) * 100)
      : null;
  const images = [...(product.images ?? [])].sort(
    (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0),
  );
  const canonicalUrl = `${SITE_URL}/products/${product.slug}`;
  const imageAlt = product.category?.name_mn
    ? `${product.name_mn} — ${product.category.name_mn}`
    : product.name_mn;
  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${canonicalUrl}#product`,
    name: product.name_mn,
    description: htmlToText(product.short_description || product.description) || undefined,
    image: images.map((image) => image.url),
    sku: product.sku,
    brand: product.brand ? { "@type": "Brand", name: product.brand.name } : undefined,
    category: product.category?.name_mn ?? undefined,
    gtin13: product.barcode?.trim() || undefined,
    weight: product.weight_net_g
      ? { "@type": "QuantitativeValue", value: product.weight_net_g, unitCode: "GRM" }
      : undefined,
    // Ижил утгатай үгсээс эхний хэдийг л өгнө — бүтэн жагсаалт нь дотоод
    // хайлтынх. Схемд хэт их үг хийх нь бүтэцт өгөгдлийн журамд нийцэхгүй.
    keywords: product.search_keywords
      ? product.search_keywords.split(",").map((w: string) => w.trim()).filter(Boolean).slice(0, 12).join(", ")
      : undefined,
    url: canonicalUrl,
    offers: {
      "@type": "Offer",
      url: canonicalUrl,
      priceCurrency: "MNT",
      price: Number(product.price),
      availability:
        !soldOut && product.stock > 0
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
      shippingDetails: {
        "@type": "OfferShippingDetails",
        shippingRate: {
          "@type": "MonetaryAmount",
          value: shippingTotal,
          currency: "MNT",
        },
        shippingDestination: {
          "@type": "DefinedRegion",
          addressCountry: "MN",
          addressRegion: "Улаанбаатар",
        },
        deliveryTime: {
          "@type": "ShippingDeliveryTime",
          handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 1, unitCode: "DAY" },
          transitTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 1, unitCode: "DAY" },
        },
      },
      // hasMerchantReturnPolicy нэмэхгүй — эзний шийдвэр (2026-12-10):
      // журмаар буцаалтын хүсэлт "хүлээн авсан өдөртөө" тул 1 хоног болж
      // хайлтын үр дүнд сул харагдана. Google үүнийг "санамж" гэж үзнэ,
      // алдаа биш — rich result хэвээр гарна.
    },
  };
  const breadcrumbItems = [
    { name: "Нүүр", item: SITE_URL },
    { name: "Бүтээгдэхүүн", item: `${SITE_URL}/products` },
    ...(product.category?.slug
      ? [{ name: product.category.name_mn, item: `${SITE_URL}/categories/${product.category.slug}` }]
      : []),
    { name: product.name_mn, item: canonicalUrl },
  ];
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: breadcrumbItems.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      ...item,
    })),
  };

  return (
    <div className="my-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(productJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }} />
      <ViewItemEvent
        item={{
          item_id: product.id,
          item_name: product.name_mn,
          item_category: product.category?.name_mn ?? undefined,
          price: Number(product.price),
          quantity: 1,
        }}
      />
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-5 flex items-center gap-2 text-xs text-ink-500">
        <Link href="/" className="hover:text-brand-700">Нүүр</Link>
        <span>/</span>
        <Link href="/products" className="hover:text-brand-700">Бүтээгдэхүүн</Link>
        {product.category?.slug && (
          <>
            <span>/</span>
            <Link
              href={`/categories/${product.category.slug}`}
              className="hover:text-brand-700"
            >
              {product.category.name_mn}
            </Link>
          </>
        )}
        <span>/</span>
        <span className="text-ink-700">{product.name_mn}</span>
      </nav>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1fr]">
        {/* Image side */}
        <div>
          {images.length > 0 ? (
            <ProductGallery
              images={images.map((i) => ({ url: i.url, alt: imageAlt }))}
              tag={tag}
              tagText={tagText}
            />
          ) : (
            <div
              className={`relative grid aspect-square place-items-center overflow-hidden rounded-[20px] text-[180px] ${meta.bg}`}
            >
              {meta.emoji}
              {tag && (
                <span
                  className={`absolute left-5 top-5 rounded-lg px-3 py-1.5 text-xs font-extrabold tracking-wide ${
                    tag === "discount"
                      ? "bg-brand-600 text-white"
                      : tag === "new"
                        ? "bg-lime-600 text-ink-900"
                        : "bg-ink-900 text-lime-500"
                  }`}
                >
                  {tagText}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Info side */}
        <div>
          <div className="mb-2 text-xs font-bold uppercase tracking-wider text-brand-600">
            {product.category?.name_mn ?? "—"}
          </div>
          <h1 className="font-display text-2xl md:text-3xl font-black tracking-tight text-ink-900">
            {product.name_mn}
          </h1>
          <p className="mt-3 whitespace-pre-line text-sm text-ink-700">
            {htmlToText(product.short_description)}
          </p>

          {/* Price */}
          <div className="mt-4 flex items-baseline gap-3">
            <div className="font-display text-3xl font-black tracking-tight text-ink-900">
              {formatMnt(product.price)}
            </div>
            {product.old_price && product.old_price > product.price && (
              <>
                <div className="text-lg text-ink-500 line-through">
                  {formatMnt(product.old_price)}
                </div>
                <div className="rounded-md bg-brand-600 px-2 py-1 text-xs font-extrabold text-white">
                  −{discountPct}%
                </div>
              </>
            )}
          </div>

          {/* Stock */}
          <div className="mt-2 flex items-center gap-2 text-sm">
            {soldOut ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-100 px-3 py-1 text-xs font-bold text-brand-700">
                ✕ Нийлүүлэлт дууссан
              </span>
            ) : product.stock > 20 ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e3f5ea] px-3 py-1 text-xs font-bold text-[#2da764]">
                ✓ {product.stock} ширхэг бэлэн
              </span>
            ) : product.stock > 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fdf2dc] px-3 py-1 text-xs font-bold text-[#e89823]">
                ⚠️ Зөвхөн {product.stock} ширхэг үлдсэн
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-100 px-3 py-1 text-xs font-bold text-brand-700">
                ✕ Дууссан
              </span>
            )}
          </div>

          {/* Add to cart */}
          <div className="mt-4">
            <AddToCartBlock
              product={{
                id: product.id,
                sku: product.sku,
                slug: product.slug,
                name: product.name_mn,
                price: product.price,
                inStock: !soldOut && product.stock > 0,
                imageUrl: images[0]?.url ?? null,
              }}
            />
          </div>

          {/* ХҮРЭН ЗҮРХ хөтөлбөр */}
          {product.heart_program && (
            <div className="mt-4">
              <HeartProgramNote />
            </div>
          )}

          {/* Tags */}
          {product.tags && product.tags.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {product.tags.map((t) => (
                <span
                  key={t}
                  className="rounded-full bg-lime-100 px-3 py-1 text-xs font-bold text-lime-700"
                >
                  #{t}
                </span>
              ))}
            </div>
          )}

          {/* Specs */}
          <div className="mt-4 rounded-2xl border border-ink-200 bg-white p-4">
            <h3 className="mb-3 text-sm font-extrabold uppercase tracking-wider text-ink-700">
              Дэлгэрэнгүй
            </h3>
            <dl className="space-y-2.5 text-sm">
              <SpecRow label="SKU">{product.sku}</SpecRow>
              {product.weight_net_g && (
                <SpecRow label="Цэвэр жин">{product.weight_net_g}г</SpecRow>
              )}
              {product.shelf_life && (
                <SpecRow label="Хадгалах хугацаа">{product.shelf_life}</SpecRow>
              )}
              {product.is_bio && (
                <SpecRow label="Чанар">
                  <span className="rounded bg-ink-900 px-2 py-0.5 text-xs font-bold text-lime-500">
                    🌱 BIO — байгалийн цэвэр
                  </span>
                </SpecRow>
              )}
            </dl>
          </div>
        </div>
      </div>

      {/* Нийлүүлэлт дууссан — хэрэглэгч ба crawler хоёулаа гарах зам олох */}
      {soldOut && (
        <section className="mt-10 rounded-2xl border border-brand-200 bg-brand-50 p-6">
          <h2 className="font-display text-lg font-extrabold text-ink-900">
            Энэ бүтээгдэхүүн одоогоор нийлүүлэгдэхгүй байна
          </h2>
          <p className="mt-2 text-[15px] leading-relaxed text-ink-600">
            Улирлын түүхий эд дууссан эсвэл үйлдвэрлэл түр зогссон байна.
            Доорх ижил төстэй бүтээгдэхүүнээс сонгох боломжтой.
          </p>
          <p className="mt-4 flex flex-wrap gap-3">
            {product.category?.slug && (
              <Link
                href={`/categories/${product.category.slug}`}
                className="inline-flex rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700"
              >
                {product.category.name_mn} ангилал
              </Link>
            )}
            <Link
              href="/products"
              className="inline-flex rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink-700 ring-1 ring-ink-200 transition hover:ring-brand-600/40"
            >
              Бүх бүтээгдэхүүн
            </Link>
          </p>
        </section>
      )}

      {/* Description */}
      {product.description && (
        <section className="mt-12 rounded-2xl border border-ink-200 bg-white p-7">
          <h2 className="font-display mb-4 text-xl font-extrabold tracking-tight text-ink-900">
            Бүтээгдэхүүний тухай
          </h2>
          <Paragraphs text={htmlToText(product.description)} />
        </section>
      )}

      {/* Related */}
      {related.length > 0 && (
        <section className="mt-12">
          <div className="mb-5 flex items-end justify-between">
            <h2 className="font-display text-2xl md:text-[28px] font-extrabold tracking-tight text-ink-900">
              Холбоотой бүтээгдэхүүн
            </h2>
            <Link
              href={product.category?.slug ? `/categories/${product.category.slug}` : "/products"}
              className="text-sm font-bold text-brand-600 hover:text-brand-700"
            >
              Ангилал бүхэлд нь →
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

/**
 * Догол мөр тус бүрийг жинхэнэ <p> болгоно.
 *
 * Одоогийн 35 барааны тайлбар бүгд нэг өгүүлбэр тул гаралт өөрчлөгдөхгүй;
 * хожим олон догол мөртэй тайлбар орж ирвэл CSS-ийн whitespace-pre-line
 * заль биш, зөв бүтэцтэй рендерлэгдэнэ.
 */
function Paragraphs({ text }: { text: string }) {
  const parts = text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  return (
    <div className="space-y-3">
      {parts.map((p, i) => (
        <p
          key={i}
          className="whitespace-pre-line text-[15px] leading-relaxed text-ink-700"
        >
          {p}
        </p>
      ))}
    </div>
  );
}

function SpecRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex justify-between gap-3 border-b border-ink-100 pb-2 last:border-0 last:pb-0">
      <dt className="text-ink-500">{label}</dt>
      <dd className="font-semibold text-ink-900">{children}</dd>
    </div>
  );
}
