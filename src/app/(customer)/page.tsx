import Link from "next/link";
import Image from "next/image";
import { ProductCard } from "@/components/customer/ProductCard";
import { BrandStrip } from "@/components/customer/BrandStrip";
import { CategoryGrid } from "@/components/customer/CategoryCards";
import {
  getBrandsWithProductCount,
  getCategoriesWithProductCount,
  getFeaturedProducts,
  getNewArrivals,
} from "@/lib/queries/products";
import { getPublicHeroSlides } from "@/lib/queries/public-settings";
import { HeroCarousel } from "@/components/customer/HeroCarousel";
import type { Metadata } from "next";
import { ViewItemListEvent } from "@/components/analytics/EcommerceEvents";
import { FRUIT_BRAND, FRUIT_PREVIEW, FRUIT_VARIETIES } from "@/lib/fruit-preview";
import { activeSeason } from "@/lib/season";
import { NewYearBanner } from "@/components/customer/seasonal/NewYearBanner";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export const revalidate = 60; // ISR: 1 минут

export default async function HomePage() {
  const [brands, categories, featured, newArrivals, slides] = await Promise.all([
    getBrandsWithProductCount(),
    getCategoriesWithProductCount(),
    getFeaturedProducts(4),
    getNewArrivals(4),
    getPublicHeroSlides(),
  ]);
  // Баярын чимэглэл огноогоор (УБ) өөрөө асч унтарна — lib/season.ts
  const season = activeSeason();

  return (
    <>
      {season?.id === "new-year" && <NewYearBanner season={season} />}
      <ViewItemListEvent listId="featured" listName="Онцлох бүтээгдэхүүн" items={featured.map((product) => ({ item_id: product.id, item_name: product.name_mn, item_category: product.category?.name_mn ?? undefined, price: Number(product.price), quantity: 1 }))} />
      <ViewItemListEvent listId="new_arrivals" listName="Шинээр нэмэгдсэн" items={newArrivals.map((product) => ({ item_id: product.id, item_name: product.name_mn, item_category: product.category?.name_mn ?? undefined, price: Number(product.price), quantity: 1 }))} />
      {/* ============ HERO CAROUSEL ============ */}
      <HeroCarousel slides={slides} />

      {/* ============ BRANDS (DB) ============ */}
      <section className="my-14">
        <div className="mb-6 flex items-end justify-between">
          <div>
            <h2 className="font-display text-xl md:text-2xl font-bold tracking-tight text-ink-900">
              Брэндүүд
            </h2>
          </div>
          <Link
            href="/products"
            className="text-sm font-semibold text-brand-600 hover:text-brand-700"
          >
            Бүх бүтээгдэхүүн
          </Link>
        </div>
        <BrandStrip
          brands={
            // ЗАГВАР — production-д туг байхгүй тул нэмэгдэхгүй
            FRUIT_PREVIEW
              ? [...brands, { ...FRUIT_BRAND, product_count: FRUIT_VARIETIES.length }]
              : brands
          }
        />
      </section>

      {/* ============ CATEGORIES (DB) ============ */}
      {/* 2026-12-11 SEO: нүүр хуудаснаас ангилал руу холбоос БАЙГААГҮЙ —
          ангиллын хуудсууд хамгийн өндөр CTR-тэй мөртлөө харалт хүрэхгүй
          байсан гол шалтгаан (аудит). */}
      <section className="my-14">
        <div className="mb-6 flex items-end justify-between">
          <div>
            <h2 className="font-display text-xl md:text-2xl font-bold tracking-tight text-ink-900">
              Ангиллаар сонгох
            </h2>
          </div>
          <Link
            href="/categories"
            className="text-sm font-semibold text-brand-600 hover:text-brand-700"
          >
            Бүх ангилал
          </Link>
        </div>
        <CategoryGrid categories={categories} />
      </section>

      {/* ============ FEATURED (DB) ============ */}
      <section className="my-14">
        <div className="mb-6 flex items-end justify-between">
          <div>
            <h2 className="font-display text-xl md:text-2xl font-bold tracking-tight text-ink-900">
              Онцлох бүтээгдэхүүн
            </h2>
            <p className="mt-1 text-sm text-ink-500">
              Хэрэглэгчдийн дуртай сонголт
            </p>
          </div>
          <Link
            href="/products"
            className="text-sm font-semibold text-brand-600 hover:text-brand-700"
          >
            Бүгдийг харах
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {featured.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>

      {/* ============ TRUST STRIP ============ */}
      <div className="my-10 grid grid-cols-2 gap-x-8 gap-y-6 rounded-[16px] border border-ink-200 bg-white p-8 lg:grid-cols-4">
        {[
          ["Хүргэлт", "Улаанбаатар хотод 24 цагт"],
          ["Баталгаажсан", "Түүхий эд"],
          ["Чанарын баталгаа", "ISO 9001 стандарт"],
          ["Төлбөр", "Карт болон QPay"],
        ].map(([t, d]) => (
          <div key={t} className="border-l-2 border-lime-500 pl-4">
            <h4 className="text-sm font-bold text-ink-900">{t}</h4>
            <p className="mt-1 text-xs text-ink-500">{d}</p>
          </div>
        ))}
      </div>

      {/* ============ NEW ARRIVALS (DB) ============ */}
      <section className="my-14">
        <div className="mb-6 flex items-end justify-between">
          <div>
            <h2 className="font-display text-xl md:text-2xl font-bold tracking-tight text-ink-900">
              Шинээр нэмэгдсэн
            </h2>
            <p className="mt-1 text-sm text-ink-500">
              Саяхан нийлүүлэгдсэн бүтээгдэхүүнүүд
            </p>
          </div>
          <Link
            href="/products?new=true"
            className="text-sm font-semibold text-brand-600 hover:text-brand-700"
          >
            Бүгдийг харах
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {newArrivals.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>

      {/* ============ BRAND STORY ============ */}
      <section className="relative my-14 overflow-hidden rounded-[16px] border border-ink-200 bg-white p-8 md:p-14">
        <div className="relative z-10">
          <h2 className="font-display mb-5 text-2xl md:text-[38px] font-extrabold uppercase tracking-tight text-ink-900">
            Бидний түүх
          </h2>
          <p className="mb-4 max-w-[620px] text-[15px] leading-relaxed text-ink-700">
            Бид 2008 онд Польш улсын хүнсний ногоо нөөшлөх үйлдвэрлэлийн
            технологийг нэвтрүүлэн эх орны үржил шимтэй хөрсөнд ургуулсан хүнсний
            ногоогоор “ВИДАН” брэндийн бүтээгдэхүүнийг үйлдвэрлэж эхэлсэн түүхтэй.
          </p>
          <p className="mb-7 max-w-[620px] text-[15px] leading-relaxed text-ink-700">
            ВИДАН брэнд эх орондоо үндэсний үйлдвэрлэлийг хөгжүүлж, ажлын байр
            нэмэгдүүлэн, олон улсын болон Европ стандартыг нутагшуулснаар амин
            дэмээр баялаг хүнсний ногоо, жимс жимсгэний 20 гаруй нэрийн 30 орчим
            төрлийн бүтээгдэхүүн үйлдвэрлэж, хэрэглэгчдэдээ нийлүүлж байна.
          </p>
          <Link
            href="/about"
            className="inline-block rounded-[10px] bg-ink-900 px-6 py-3.5 font-bold text-white transition hover:-translate-y-0.5 hover:bg-brand-600"
          >
            Бидний тухай
          </Link>
          <div className="relative z-10 mt-9 flex flex-wrap gap-x-12 gap-y-6">
            <Stat n="18 жил" l="үндэсний үйлдвэрлэл" />
            <Stat n="30+" l="төрлийн бүтээгдэхүүн" />
            <Stat n="Баталгаажсан" l="түүхий эд" />
            <Stat n="ISO 9001" l="чанарын стандарт" />
          </div>
        </div>
        <Image
          src="/vidan-leaf.png"
          alt=""
          width={280}
          height={280}
          className="pointer-events-none absolute -bottom-10 right-8 opacity-[0.06] -rotate-[15deg] scale-[1.8]"
        />
      </section>
    </>
  );
}

function Stat({ n, l }: { n: string; l: string }) {
  return (
    <div>
      <div className="font-display text-2xl md:text-3xl font-black leading-none text-lime-700">
        {n}
      </div>
      <div className="mt-1.5 text-[13px] text-ink-500">{l}</div>
    </div>
  );
}
