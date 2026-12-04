"use client";

import { useSyncExternalStore } from "react";
import { activeSeason } from "@/lib/season";

/**
 * Баярын чимэглэл асах эсэхийг ХЭРЭГЛЭГЧИЙН төхөөрөмж дээр (УБ цагаар)
 * шийднэ. Ингэснээр статик/кэшлэгдсэн хуудсанд ч огноо зөв таарна.
 * Сервер дээр null — hydration зөрөхгүй, чимэглэл mount-ын дараа гарна.
 */
const noop = () => () => {};
export function useSeasonId(): "new-year" | null {
  return useSyncExternalStore(
    noop,
    () => activeSeason()?.id ?? null,
    () => null,
  );
}

/** Секунд тутам шинэчлэгдэх цаг (тоологчид). Сервер дээр null. */
function subscribeSecond(cb: () => void) {
  const t = setInterval(cb, 1000);
  return () => clearInterval(t);
}
export function useNowSecond(): number | null {
  return useSyncExternalStore(
    subscribeSecond,
    () => Math.floor(Date.now() / 1000),
    () => null,
  );
}
