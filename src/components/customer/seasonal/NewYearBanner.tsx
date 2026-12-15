import Link from "next/link";
import type { Season } from "@/lib/season";
import { Countdown } from "./Countdown";
import { TreeBurst } from "./TreeBurst";

/**
 * Шинэ жилийн тууз — нүүр хуудасны дээд хэсэгт (12-01 … 01-05).
 * Секунд тоологч, гацуур дээр дарвал конфетти, дотор нь цас, дээр нь
 * анивчдаг гэрэл, доор нь цасан хунгар. Хөдөлгөөн бүхэн `motion-reduce`-д зогсоно.
 */

// Тогтмол байрлал — SSR/hydration зөрөхгүй
const FLAKES = [
  [3, 0, 7], [10, 2.4, 9], [17, 1.1, 8], [24, 3.6, 10], [31, 0.6, 7.5],
  [38, 2.9, 9.5], [45, 1.7, 8], [52, 4.2, 11], [59, 0.3, 8.5], [66, 2.1, 9],
  [73, 3.3, 7], [80, 1.4, 10], [87, 2.7, 8.5], [94, 0.9, 9.5],
] as const;
const LIGHT_COLORS = ["#f6c445", "#2fa84f", "#ffffff", "#3b82f6", "#f97316"];

function copy(s: Season) {
  if (s.daysLeft > 1)
    return { eyebrow: "Шинэ оны баяр ойртлоо", title: `${s.year} он хүртэл`, sub: "Баярын ширээндээ VIDAN-тай" };
  if (s.daysLeft === 1)
    return { eyebrow: "12-р сарын 31", title: "Өнөө шөнө шинэ он!", sub: "Баярын ширээндээ юу дутуу байна? Бид хүргэж өгье" };
  return { eyebrow: "Шинэ оны мэнд", title: `${s.year} оны мэнд хүргэе! 🎉`, sub: "Шинэ он танд эрүүл энх, аз жаргал авчраасай" };
}

export function NewYearBanner({
  season,
  ctaHref = "/products",
  showRaffle = false,
}: {
  season: Season;
  /** Баярын багц зарагдаж буй үед түүний хуудас (0063), эс бөгөөс бүх бараа */
  ctaHref?: string;
  /** Баримт бүртгэл нээлттэй үед /sugalaa руу 2 дахь товч (0064, эзний хүсэлт) */
  showRaffle?: boolean;
}) {
  const c = copy(season);
  return (
    <section
      aria-label="Шинэ оны баяр"
      className="relative mt-6 overflow-hidden rounded-2xl bg-gradient-to-br from-[#5e0b0e] via-brand-700 to-brand-600 text-white shadow-[var(--shadow-brand-lg)]"
    >
      {/* Гэрэлт цацраг — арын гүн */}
      <div
        aria-hidden
        className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(246,196,69,0.35),transparent_65%)]"
      />

      {/* Цас */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {FLAKES.map(([left, delay, dur], i) => (
          <span
            key={i}
            className="absolute -top-4 select-none text-white/80 motion-safe:animate-[snowfall-box_var(--dur)_linear_infinite] motion-reduce:hidden"
            style={
              {
                left: `${left}%`,
                fontSize: i % 3 === 0 ? 14 : 8,
                animationDelay: `${delay}s`,
                "--dur": `${dur}s`,
                "--drift": `${i % 2 ? 14 : -10}px`,
              } as React.CSSProperties
            }
          >
            {i % 3 === 0 ? "❄" : "●"}
          </span>
        ))}
      </div>

      {/* Дээд ирмэгийн гэрэл */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-1.5 flex justify-around px-3">
        {Array.from({ length: 18 }, (_, i) => (
          <span
            key={i}
            className="h-2 w-2 rounded-full motion-reduce:[animation:none]"
            style={{
              background: LIGHT_COLORS[i % LIGHT_COLORS.length],
              color: LIGHT_COLORS[i % LIGHT_COLORS.length],
              animation: `twinkle ${1.4 + (i % 3) * 0.5}s ease-in-out ${(i % 4) * 0.35}s infinite`,
            }}
          />
        ))}
      </div>

      <div className="relative flex flex-wrap items-center gap-x-5 gap-y-4 px-4 pb-7 pt-6 sm:px-6 md:flex-nowrap">
        <div className="flex min-w-0 basis-full items-center gap-4 md:basis-auto md:flex-1">
          <TreeBurst />
          <div className="min-w-0">
            <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#f6c445]">
              {c.eyebrow}
            </div>
            <div className="font-display mt-0.5 text-xl font-black leading-tight sm:text-2xl">{c.title}</div>
            <p className="mt-1 text-[13px] text-white/85">{c.sub}</p>
          </div>
        </div>

        {season.daysLeft >= 1 && (
          <div className="max-md:w-full max-md:[&>div]:justify-center">
            <Countdown year={season.year} fallbackDays={season.daysLeft} />
          </div>
        )}

        {/* Хоёр товч ижил: цагаан дэвсгэр, улаан бичиг, ижил өндөр, өргөн (эзний хүсэлт 12-15) */}
        <div
          className={`grid shrink-0 grid-cols-1 gap-2 max-md:w-full ${showRaffle ? "sm:grid-cols-2" : ""}`}
        >
          <Link
            href={ctaHref}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl py-2 text-center leading-tight sm:whitespace-nowrap bg-white px-5 text-[14px] font-extrabold text-brand-700 shadow-[0_4px_12px_rgba(0,0,0,0.18)] transition hover:-translate-y-0.5 hover:bg-cream-100"
          >
            🎁 Баярын захиалга өгөх
          </Link>
          {showRaffle && (
            <Link
              href="/sugalaa"
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl py-2 text-center leading-tight sm:whitespace-nowrap bg-white px-5 text-[14px] font-extrabold text-brand-700 shadow-[0_4px_12px_rgba(0,0,0,0.18)] transition hover:-translate-y-0.5 hover:bg-cream-100"
            >
              🎟 Баримтаа бүртгүүлээд азтан бол
            </Link>
          )}
        </div>
      </div>

      {/* Доод цасан хунгар */}
      <svg
        aria-hidden
        viewBox="0 0 1200 24"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-4 w-full"
      >
        <path
          d="M0 24 V14 C80 4 140 18 220 12 C300 6 360 20 440 14 C520 8 580 4 660 12 C740 20 800 8 880 10 C960 12 1020 22 1100 12 C1150 6 1180 10 1200 12 V24 Z"
          fill="#fff"
          opacity="0.95"
        />
      </svg>
    </section>
  );
}
