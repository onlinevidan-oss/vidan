import Link from "next/link";
import type { Season } from "@/lib/season";

/**
 * Шинэ жилийн тууз — нүүр хуудасны дээд хэсэгт (12-01 … 01-05).
 * Сервер компонент: хуудас ISR (60с) тул тоолол өдөр бүр шинэчлэгдэнэ.
 * Доторх цас зөвхөн CSS — `motion-reduce` үед зогсоно.
 */

// Тогтмол байрлал — SSR/hydration зөрөхгүй
const FLAKES = [
  [4, 0, 7], [12, 2.4, 9], [19, 1.1, 8], [27, 3.6, 10], [35, 0.6, 7.5],
  [43, 2.9, 9.5], [51, 1.7, 8], [59, 4.2, 11], [66, 0.3, 8.5], [73, 2.1, 9],
  [80, 3.3, 7], [87, 1.4, 10], [94, 2.7, 8.5],
] as const;

function copy(s: Season) {
  if (s.daysLeft > 1)
    return {
      eyebrow: "Шинэ оны баяр",
      title: (
        <>
          {s.year} он хүртэл{" "}
          <span className="rounded-lg bg-white px-2 py-0.5 text-brand-700 tabular-nums">
            {s.daysLeft}
          </span>{" "}
          хоног
        </>
      ),
      sub: "Баярын ширээгээ эх орны амтаар бүрдүүлээрэй",
    };
  if (s.daysLeft === 1)
    return {
      eyebrow: "12-р сарын 31",
      title: <>Өнөө шөнө шинэ он!</>,
      sub: "Баярын ширээндээ юу дутуу байна? Бид хүргэж өгье",
    };
  return {
    eyebrow: "Шинэ оны мэнд",
    title: <>{s.year} оны мэнд хүргэе!</>,
    sub: "Шинэ он танд эрүүл энх, аз жаргал авчраасай",
  };
}

export function NewYearBanner({ season }: { season: Season }) {
  const c = copy(season);
  return (
    <section
      aria-label="Шинэ оны баяр"
      className="relative mt-5 overflow-hidden rounded-2xl bg-gradient-to-r from-[#7a1013] via-brand-700 to-brand-600 text-white shadow-[var(--shadow-brand-md)]"
    >
      {/* Цас */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {FLAKES.map(([left, delay, dur], i) => (
          <span
            key={i}
            className="absolute -top-4 select-none text-white/80 motion-safe:animate-[snowfall-box_var(--dur)_linear_infinite] motion-reduce:hidden"
            style={
              {
                left: `${left}%`,
                fontSize: i % 3 === 0 ? 14 : 9,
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

      {/* Алтан гирлянд — дээд ирмэг */}
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 h-[3px] bg-[repeating-linear-gradient(90deg,#f6c445_0_18px,transparent_18px_30px)] opacity-80"
      />

      <div className="relative flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 sm:px-6">
        <span
          aria-hidden
          className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white/15 text-[26px] ring-1 ring-white/25"
        >
          🎄
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#f6c445]">
            {c.eyebrow}
          </div>
          <div className="font-display mt-0.5 text-lg font-extrabold leading-snug sm:text-xl">
            {c.title}
          </div>
          <p className="mt-0.5 text-[13px] text-white/85">{c.sub}</p>
        </div>
        <Link
          href="/products"
          className="ml-auto inline-flex h-10 shrink-0 items-center rounded-xl bg-white px-4 text-[13px] font-extrabold text-brand-700 transition hover:bg-cream max-sm:w-full max-sm:justify-center"
        >
          Баярын захиалга өгөх →
        </Link>
      </div>
    </section>
  );
}
