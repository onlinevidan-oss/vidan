import Image from "next/image";
import Link from "next/link";
import { CookieSettingsButton } from "@/components/analytics/CookieSettingsButton";
import { FooterSnowcap } from "@/components/customer/seasonal/FooterSnowcap";
import { FooterSnow } from "@/components/customer/seasonal/FooterSnow";

const FB_PAGE = "https://www.facebook.com/vidanofficial";
/** Ажлын байрны зар — Zangia дээрх компанийн хуудас */
const JOBS_PAGE = "https://www.zangia.mn/company/durvunulzii";

/**
 * Ангиллын баганыг props-оор авна (өөрөө татахгүй) — Footer синхрон хэвээр
 * үлдэж, layout нь аль хэдийн async тул нэмэлт зардал гарахгүй.
 * 2026-12-11 SEO аудит: сайт даяар ангилал руу холбоос байгаагүй.
 */
export function Footer({
  categories = [],
}: {
  categories?: { slug: string; name_mn: string }[];
}) {
  return (
    <footer className="relative mt-16 bg-ink-900 px-5 py-14 text-white">
      <FooterSnow />
      <FooterSnowcap />
      <div className="relative mx-auto max-w-[1240px]">
        <div className="mb-10 grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-[1.7fr_1fr_1fr_1fr_1fr]">
          <div>
            <div className="inline-block rounded-lg bg-white px-2.5 py-1.5">
              <Image
                src="/vidan-logo.png"
                alt="VIDAN"
                width={107}
                height={48}
              />
            </div>
            <p className="mt-4 max-w-[340px] text-sm opacity-70">
              Эрүүл амьдралын амтыг аз жаргалтайгаар бүтээж, Монгол хүний
              амьдралын чанарыг хамтдаа дээшлүүлнэ.
            </p>
            <div className="mt-4 flex gap-2.5">
              {[
                ["f", "Facebook", "https://www.facebook.com/vidanofficial"],
                ["@", "Instagram", "https://www.instagram.com/vidan.brand/"],
                ["in", "LinkedIn", "https://www.linkedin.com/company/durvun-ulzii-llc/"],
                ["▶", "YouTube", "https://www.youtube.com/@Marketingdurvunulzii"],
              ].map(([label, name, href]) => (
                <a
                  key={label}
                  href={href}
                  aria-label={name}
                  title={name}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="grid h-9 w-9 place-items-center rounded-full bg-white/10 font-bold transition hover:bg-lime-500 hover:text-ink-900"
                >
                  {label}
                </a>
              ))}
            </div>
          </div>

          <FooterCol
            title="Компани"
            items={[
              { label: "Бидний тухай", href: "/about" },
              { label: "Харилцагч дэлгүүрт", href: "/hariltsagch" },
              { label: "Мэдээ мэдээлэл", href: FB_PAGE, external: true },
              { label: "Ажлын байр", href: JOBS_PAGE, external: true },
            ]}
          />
          {categories.length > 0 && (
            <FooterCol
              title="Ангилал"
              items={categories.map((c) => ({
                label: c.name_mn,
                href: `/categories/${c.slug}`,
              }))}
            />
          )}
          <FooterCol
            title="Тусламж"
            items={[
              { label: "Санал хүсэлт", href: "/feedback" },
              { label: "Хүргэлт (24 цаг)", href: "/delivery" },
              { label: "Төлбөрийн нөхцөл", href: "/payment-info" },
              { label: "Буцаалт, солилт", href: "/returns" },
              { label: "Түгээмэл асуулт", href: "/faq" },
              { label: "Нууцлал ба cookie", href: "/privacy" },
            ]}
          />
          <div>
            <h4 className="mb-4 text-sm font-extrabold uppercase tracking-wider">
              Холбоо барих
            </h4>
            <ul className="space-y-2.5 text-sm opacity-70">
              <li>
                <a href="tel:+97675752525">📞 7575-2525</a>
              </li>
              <li>
                <a href="tel:+97694070800">📞 9407-0800</a>
              </li>
              <li>
                <a href="mailto:info@durvun-ulzii.mn">
                  ✉️ info@durvun-ulzii.mn
                </a>
              </li>
              <li className="mt-2 text-[13px]">
                📍 Баянгол дүүрэг, 20-р хороо, Үйлдвэрийн баруун бүс ХД-50
              </li>
              <li><CookieSettingsButton /></li>
            </ul>
          </div>
        </div>

        <div className="flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 text-[13px] opacity-60 md:flex-row">
          <span>© {new Date().getFullYear()} Дөрвөн Өлзий ХХК. Бүх эрх хуулиар хамгаалагдсан.</span>
          <span>VIDAN брэнд · Үндэсний үйлдвэрлэл</span>
        </div>
      </div>
    </footer>
  );
}

type FooterItem = { label: string; href: string; external?: boolean };

function FooterCol({ title, items }: { title: string; items: FooterItem[] }) {
  return (
    <div>
      <h4 className="mb-4 text-sm font-extrabold uppercase tracking-wider">
        {title}
      </h4>
      <ul className="space-y-2.5 text-sm opacity-70">
        {items.map((item) => (
          <li key={item.label}>
            {item.external ? (
              <a
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className="transition hover:opacity-100 hover:text-lime-500"
              >
                {item.label}
              </a>
            ) : (
              <Link
                href={item.href}
                className="transition hover:opacity-100 hover:text-lime-500"
              >
                {item.label}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
