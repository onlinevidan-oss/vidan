import Link from "next/link";
import { categoryLook } from "@/lib/category-look";

/**
 * Ангиллын холбоосыг хоёр хэлбэрээр гаргана.
 *
 * SEO-гийн шалтгаан: 2026-12-11-ний аудитаар ангиллын хуудас хамгийн өндөр
 * CTR-тэй (12.2%) мөртлөө хамгийн цөөн харалттай байсан — нүүр хуудас, Header,
 * Footer гуравт ангилал руу нэг ч холбоос байгаагүй. Эдгээрийг нэг газарт
 * гаргаснаар нүүр, /categories, 404 гурав ижил харагдана.
 *
 * `color_gradient`-д найдахгүй: санд бүгд NULL. `categoryLook()`-ийн tint-ийг
 * хэрэглэнэ (сан дахь `emoji` байвал тэр давуу).
 */
export type CategoryCardItem = {
  id: string;
  name_mn: string;
  slug: string;
  emoji?: string | null;
  product_count?: number;
};

/** Хэвтээ гулсдаг чип тууз — ангиллын хуудас ба 404-д. */
export function CategoryStrip({
  categories,
  activeSlug,
}: {
  categories: CategoryCardItem[];
  activeSlug?: string;
}) {
  if (categories.length === 0) return null;
  return (
    <nav aria-label="Ангиллууд" className="-mx-5 mt-5 overflow-x-auto px-5">
      <div className="flex w-max gap-2 pb-1">
        {categories.map((c) => {
          const l = categoryLook(c.slug, c.emoji);
          const active = c.slug === activeSlug;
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
  );
}

/** Карт тор — нүүр хуудас ба /categories индекст. */
export function CategoryGrid({
  categories,
}: {
  categories: CategoryCardItem[];
}) {
  if (categories.length === 0) return null;
  return (
    <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {categories.map((c) => {
        const l = categoryLook(c.slug, c.emoji);
        return (
          <li key={c.id}>
            <Link
              href={`/categories/${c.slug}`}
              className="flex h-full flex-col justify-between gap-3 rounded-[16px] p-4 ring-1 ring-ink-200/70 transition hover:-translate-y-0.5 hover:ring-brand-600/40"
              style={{ backgroundColor: l.tint }}
            >
              <span aria-hidden className="text-[28px] leading-none">
                {l.emoji}
              </span>
              <span>
                <span className="block font-display text-[15px] font-bold leading-tight text-ink-900">
                  {c.name_mn}
                </span>
                {typeof c.product_count === "number" && (
                  <span className="mt-0.5 block text-[12px] text-ink-600">
                    {c.product_count} төрөл
                  </span>
                )}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
