import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { getBrands } from "@/lib/queries/products";
import { HeaderAccount } from "@/components/customer/HeaderAccount";
import { CartButton } from "@/components/customer/CartButton";
import { SearchBox } from "@/components/customer/SearchBox";
import { FRUIT_BRAND, FRUIT_PREVIEW } from "@/lib/fruit-preview";
import { SeasonalLights } from "@/components/customer/seasonal/SeasonalLights";
import { SantaHat } from "@/components/customer/seasonal/SantaHat";

function CatChip({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="rounded-full px-3.5 py-2 text-[13px] font-medium text-ink-700 transition hover:bg-lime-100 hover:text-lime-700"
    >
      {label}
    </Link>
  );
}

export async function Header() {
  const brands = await getBrands();

  return (
    <header className="sticky top-0 z-50 bg-white shadow-[var(--shadow-brand-sm)]">
      <div className="mx-auto max-w-[1240px] px-5">
        <div className="flex items-center gap-6 py-3">
          <div className="relative shrink-0">
            <Logo height={48} />
            <SantaHat />
          </div>

          <div className="hidden md:block flex-1 max-w-[580px]">
            <SearchBox />
          </div>

          <div className="ml-auto flex items-center gap-2">
            <button
              title="Дуртай"
              className="grid h-11 w-11 place-items-center rounded-xl bg-ink-100 text-lg transition hover:bg-lime-100"
            >
              ♡
            </button>
            <CartButton />

            <HeaderAccount />
          </div>
        </div>

        {/* Гар утас — хайлт тусдаа мөрөнд (дээд мөрөнд багтахгүй) */}
        <div className="pb-3 md:hidden">
          <SearchBox compact />
        </div>

        <nav className="border-t border-ink-200 overflow-x-auto">
          <div className="flex gap-1 py-2.5 whitespace-nowrap">
            <CatChip href="/products" label="Бүгд" />
            {/* 2026-12-11 SEO: доорх чипүүд бүгд БРЭНД руу чиглэдэг байсан —
                ангилал руу сайт даяар нэг ч холбоос байгаагүй (аудитын гол
                олдвор). Нэг чипээр /categories-ийг бүх хуудсанд нээв. */}
            <CatChip href="/categories" label="Ангиллууд" />
            {brands.map((b) => (
              <CatChip
                key={b.id}
                href={`/brands/${b.slug}`}
                label={b.name}
              />
            ))}
            {/* ЗАГВАР — production-д туг байхгүй тул харагдахгүй */}
            {FRUIT_PREVIEW && (
              <CatChip href={`/brands/${FRUIT_BRAND.slug}`} label={FRUIT_BRAND.name} />
            )}
            <CatChip href="/products?new=true" label="Шинэ" />
          </div>
        </nav>
      </div>
      {/* Баярын гирлянд — огноогоор өөрөө асна (lib/season.ts) */}
      <SeasonalLights />
    </header>
  );
}
