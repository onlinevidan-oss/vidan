"use client";

/**
 * Зургийн тусгай loader — Vercel-ийн оновчлогчийн оронд Supabase Storage-ийн
 * хувиргагчийг ашиглана.
 *
 * ЯАГААД: 2026-11-02-нд Vercel-ийн зураг оновчлолын үнэгүй хязгаар дуусч,
 * кэшэнд байхгүй өргөн бүр `402` буцаадаг болсон — 1x нягтралтай утсан дээр
 * /products хуудасны 31/39 зураг эвдэрч байв. Supabase-ийн хувиргагч нь
 * танай багцад үнэгүй ажиллаж, Accept толгойн дагуу WebP өгдөг:
 * 201 KB эх хувь → 44 KB (384px, WebP).
 *
 * ⚠️ Энэ loader нь `<Image>`-ээр дамжсан БҮХ зурагт үйлчилнэ. Тиймээс
 * Supabase-ийн биш хаягийг (локал `/vidan-logo.png`, data: URI гэх мэт)
 * хөндөлгүй шууд буцаана — эс бөгөөс тэдгээр нь эвдэрнэ.
 */

/** `/storage/v1/object/public/...` → `/storage/v1/render/image/public/...` */
const OBJECT_PATH = "/storage/v1/object/public/";
const RENDER_PATH = "/storage/v1/render/image/public/";

export default function imageLoader({
  src,
  width,
  quality,
}: {
  src: string;
  width: number;
  quality?: number;
}): string {
  // Локал зураг (`/vidan-logo.png`), data: URI, blob: — хувиргалтгүй
  if (!src.includes(OBJECT_PATH)) return src;

  const url = new URL(src.replace(OBJECT_PATH, RENDER_PATH));
  url.searchParams.set("width", String(width));
  url.searchParams.set("quality", String(quality ?? 75));
  // Supabase анхдагчаар `cover` — зөвхөн өргөн өгвөл эх өндрийг хадгалаад
  // ТАЙРДАГ (1200×460 лого → 256×460, голын хэсэг л үлдэнэ). `contain` нь
  // харьцааг хадгалж багасгана; дөрвөлжин барааны зурагт өөрчлөлтгүй.
  url.searchParams.set("resize", "contain");
  return url.href;
}
