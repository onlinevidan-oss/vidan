"use client";

import { useSeasonId } from "./useSeason";

/**
 * Толгой хэсгийн доод ирмэгт өлгөөтэй гэрлэн гирлянд (бүх хуудсанд).
 * Толгой хэсгийн хамгийн доод мөр (урсгал дотор). Дарагдахгүй.
 */
const COLORS = ["#e3262a", "#f6c445", "#2fa84f", "#3b82f6", "#f97316"];
const BULBS = 64; // 64 × 40px = 2560px — өргөн дэлгэцийг ч дүүргэнэ

export function SeasonalLights() {
  const season = useSeasonId();
  if (season !== "new-year") return null;

  return (
    <div
      aria-hidden
      // Урсгал дотор (absolute биш): толгой хэсгийг 22px өндөрсгөнө —
      // доош унжвал /products-ийн "Нүүр / Бүтээгдэхүүн"-ийг дардаг байсан.
      className="pointer-events-none relative h-[22px] overflow-hidden"
    >
      <div className="flex w-max">
        {Array.from({ length: BULBS }, (_, i) => {
          const color = COLORS[i % COLORS.length];
          return (
            <svg key={i} width="40" height="22" viewBox="0 0 40 22" className="shrink-0">
              {/* Утас — хоёр гэрлийн хооронд унжина */}
              <path d="M0 1 Q20 9 40 1" fill="none" stroke="#2b2b2b" strokeWidth="1.2" opacity="0.55" />
              {/* Гэрлийн суурь */}
              <rect x="17.5" y="4" width="5" height="4" rx="1" fill="#3a3a3a" />
              {/* Гэрэл */}
              <ellipse
                cx="20"
                cy="13"
                rx="4.2"
                ry="6"
                fill={color}
                style={{
                  color,
                  animation: `twinkle ${1.6 + (i % 3) * 0.45}s ease-in-out ${(i % 5) * 0.3}s infinite`,
                }}
                className="motion-reduce:[animation:none]"
              />
              <ellipse cx="18.6" cy="11" rx="1.2" ry="2" fill="#fff" opacity="0.6" />
            </svg>
          );
        })}
      </div>
    </div>
  );
}
