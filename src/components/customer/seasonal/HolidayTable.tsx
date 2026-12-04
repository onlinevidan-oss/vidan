import Link from "next/link";
import { categoryLook } from "@/lib/category-look";

/**
 * "Баярын ширээнд" — нүүр хуудсанд баярын үеэр гарах ангиллын сонголт
 * (томоохон дэлгүүрүүдийн "бэлгийн/баярын сонголт" жишгээр).
 * Ангилал бүр өөрийн эможи, зөөлөн өнгөтэй хавтан.
 */
type Cat = { id: string; slug: string; name_mn: string; emoji: string | null; product_count: number };

export function HolidayTable({ categories }: { categories: Cat[] }) {
  const cats = categories.filter((c) => c.product_count > 0);
  if (!cats.length) return null;
  return (
    <section className="my-12" aria-labelledby="holiday-table">
      <div className="mb-5 flex items-end justify-between gap-3">
        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-brand-600">🎄 Шинэ оны баяр</div>
          <h2 id="holiday-table" className="font-display mt-1 text-xl font-bold tracking-tight text-ink-900 md:text-2xl">
            Баярын ширээнд
          </h2>
        </div>
        <Link href="/products" className="shrink-0 text-sm font-semibold text-brand-600 hover:text-brand-700">
          Бүгдийг харах
        </Link>
      </div>
      {/* Гар утсанд хажуу тийш гүйлгэх нэг эгнээ (дотроо), том дэлгэцэнд grid */}
      <div className="-mx-5 overflow-x-auto px-5 pb-1 sm:mx-0 sm:overflow-visible sm:px-0 sm:pb-0">
      <div className="flex w-max gap-3 sm:grid sm:w-auto sm:grid-cols-4 lg:grid-cols-7">
        {cats.map((c) => {
          const l = categoryLook(c.slug, c.emoji);
          return (
            <Link
              key={c.id}
              href={`/categories/${c.slug}`}
              className="group relative w-[124px] shrink-0 overflow-hidden rounded-2xl p-4 sm:w-auto ring-1 ring-black/5 transition hover:-translate-y-1 hover:shadow-[var(--shadow-brand-md)]"
              style={{ background: `linear-gradient(160deg, #ffffff 0%, ${l.tint} 100%)` }}
            >
              <span
                aria-hidden
                className="block text-[40px] leading-none transition group-hover:scale-110 group-hover:-rotate-6"
              >
                {l.emoji}
              </span>
              <span className="mt-3 block text-[13px] font-bold leading-snug text-ink-900">{c.name_mn}</span>
              <span className="mt-0.5 block text-[11px] text-ink-500">{c.product_count} бүтээгдэхүүн</span>
            </Link>
          );
        })}
      </div>
      </div>
    </section>
  );
}
