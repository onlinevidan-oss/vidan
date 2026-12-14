"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { useCart } from "@/stores/cart";
import { formatMnt, formatMntCents } from "@/lib/utils";
import { getProductMeta } from "@/lib/product-meta";
import {
  calculateOrderTotals,
  vatBreakdown,
  COMMERCE_DEFAULTS,
  fruitShortfall,
  freeShippingProgress,
  shippingUnits,
  type CommerceSettings,
} from "@/lib/pricing";
import { ecommerceItems, trackEvent } from "@/lib/analytics";
import { useCartPriceSync } from "./useCartPriceSync";
import { FreeShippingBar } from "./FreeShippingBar";
import { bundleFreeShippingHint } from "@/lib/bundle";

export function CartView({
  settings = COMMERCE_DEFAULTS,
  isStaff = false,
  fruitIds = [],
  boxIds = [],
  bundleIds = [],
}: {
  settings?: CommerceSettings;
  /** Ажилтан доод дүнгийн хязгаарлалтад үл хамаарна */
  isStaff?: boolean;
  /** Жимсний барааны id — жимсний доод дүнг тооцоход (0053) */
  fruitIds?: string[];
  /** Бүтэн хайрцгийн id — хүргэлтийн тооцоонд (0054) */
  boxIds?: string[];
  /** Идэвхтэй багцын id — "дахин 1 багц нэмбэл хүргэлт үнэгүй" (0063) */
  bundleIds?: string[];
}) {
  const items = useCart((s) => s.items);
  const subtotal = useCart((s) => s.totalAmount());
  const itemCount = useCart((s) => s.totalCount());
  const setQuantity = useCart((s) => s.setQuantity);
  const removeItem = useCart((s) => s.removeItem);
  const clear = useCart((s) => s.clear);
  const viewCartSent = useRef(false);
  const priceSync = useCartPriceSync();

  useEffect(() => {
    if (!items.length || viewCartSent.current) return;
    viewCartSent.current = true;
    trackEvent("view_cart", { currency: "MNT", value: subtotal, items: ecommerceItems(items) });
  }, [items, subtotal]);

  if (items.length === 0) {
    return (
      <div className="my-12 grid grid-cols-1 place-items-center">
        <div className="max-w-[400px] rounded-2xl border-[1.5px] border-dashed border-ink-200 bg-white p-12 text-center">
          <div className="mb-4 text-6xl">🛒</div>
          <h2 className="font-display mb-3 text-xl font-extrabold tracking-tight text-ink-900">
            Сагс хоосон байна
          </h2>
          <p className="mb-6 text-sm text-ink-700">
            Бүтээгдэхүүн нэмж сагсаа дүүргэе.
          </p>
          <Link
            href="/products"
            className="inline-block rounded-[10px] bg-brand-600 px-6 py-3 font-bold text-white transition hover:bg-brand-700"
          >
            🛍️ Бараа үзэх
          </Link>
        </div>
      </div>
    );
  }

  // Бүтэн хайрцаг: эхнийх нь нэг ширхэг, бусад нь хайрцаг тутамд нэмэгдэнэ (0054)
  const ship = shippingUnits(items, new Set(boxIds));
  const { shipping, tax, total } = calculateOrderTotals(
    subtotal,
    settings,
    ship.count,
    0,
    ship.extraBoxes,
  );
  // Хүргэлтийг НӨАТ-тай нь (7,000 + 700 = 7,700) нэг мөрөөр харуулна
  const shippingGross = shipping + tax;
  const { net, vat } = vatBreakdown(total);
  // Ажилтан туршилтын захиалга хийхэд доод дүн саад болохгүй
  const belowMinOrder = !isStaff && subtotal < settings.min_order_amount;
  // Жимсний дүн дангаараа доод хэмжээнд хүрэх ёстой (place_order-той ижил)
  const fruit = fruitShortfall(items, new Set(fruitIds), settings.fruit_min_order_amount, isStaff);

  return (
    <div className="my-6">
      <nav className="mb-2 flex items-center gap-2 text-xs text-ink-500">
        <Link href="/" className="hover:text-brand-700">Нүүр</Link>
        <span>/</span>
        <span className="text-ink-700">Сагс</span>
      </nav>
      <div className="mb-6 flex items-end justify-between">
        <h1 className="font-display text-3xl md:text-[34px] font-black tracking-tight text-ink-900">
          Сагс
        </h1>
        <button
          onClick={() => {
            trackEvent("remove_from_cart", { currency: "MNT", value: subtotal, items: ecommerceItems(items) });
            clear();
          }}
          className="text-xs font-bold text-ink-500 underline transition hover:text-brand-700"
        >
          Сагс хоослох
        </button>
      </div>

      {priceSync.changed > 0 && (
        <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-ink-700">
          Зарим барааны үнэ өөрчлөгдсөн тул сагсыг одоогийн үнээр шинэчиллээ.
        </div>
      )}

      {/* grid-cols-1 — /products-ийнхтэй ижил шалтгаан: эс тэгвээс нарийн
          утсан дээр мөр шахагдахгүй, хуудас хажуу тийш гулсана */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_380px]">
        {/* Items */}
        <div className="space-y-3">
          {items.map((item) => {
            const meta = getProductMeta(item.sku);
            return (
              <div
                key={item.productId}
                className="flex gap-3 rounded-2xl border border-ink-200 bg-white p-3 sm:gap-4 sm:p-4"
              >
                {item.imageUrl ? (
                  <Link
                    href={item.slug ? `/products/${item.slug}` : "/products"}
                    className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-cream-100 sm:h-24 sm:w-24"
                  >
                    <Image
                      src={item.imageUrl}
                      alt={item.name}
                      fill
                      className="object-cover"
                      sizes="96px"
                    />
                  </Link>
                ) : (
                  <Link
                    href={item.slug ? `/products/${item.slug}` : "/products"}
                    className={`grid h-20 w-20 shrink-0 place-items-center rounded-xl text-4xl sm:h-24 sm:w-24 ${meta.bg}`}
                  >
                    {meta.emoji}
                  </Link>
                )}
                <div className="flex min-w-0 flex-1 flex-col">
                  <Link
                    href={item.slug ? `/products/${item.slug}` : "/products"}
                    className="font-semibold text-ink-900 hover:text-brand-700"
                  >
                    {item.name}
                  </Link>
                  <div className="mt-0.5 flex items-baseline justify-between gap-2 font-display text-[15px] font-bold text-ink-900">
                    {formatMnt(item.price)}
                    {/* Нарийн дэлгэцэд мөрийн дүн баруун талын тусдаа баганад
                        багтахгүй тул энд харуулна */}
                    <span className="font-extrabold sm:hidden">
                      {formatMnt(item.price * item.quantity)}
                    </span>
                  </div>
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-2">
                    <div className="inline-flex items-center overflow-hidden rounded-lg border-[1.5px] border-ink-200">
                      <button
                        onClick={() => setQuantity(item.productId, item.quantity - 1)}
                        className="grid h-8 w-8 place-items-center bg-ink-100 text-base font-bold text-ink-700 hover:bg-ink-200"
                      >
                        −
                      </button>
                      <input
                        type="number"
                        min={1}
                        value={item.quantity}
                        onChange={(e) =>
                          setQuantity(item.productId, Math.max(1, Number(e.target.value) || 1))
                        }
                        className="font-display h-8 w-12 border-0 bg-white text-center text-sm font-bold outline-none"
                      />
                      <button
                        onClick={() => setQuantity(item.productId, item.quantity + 1)}
                        className="grid h-8 w-8 place-items-center bg-ink-100 text-base font-bold text-ink-700 hover:bg-ink-200"
                      >
                        ＋
                      </button>
                    </div>
                    <button
                      onClick={() => {
                        trackEvent("remove_from_cart", {
                          currency: "MNT",
                          value: item.price * item.quantity,
                          items: ecommerceItems([item]),
                        });
                        removeItem(item.productId);
                      }}
                      className="text-xs font-bold text-brand-600 underline-offset-2 transition hover:underline"
                    >
                      Хасах
                    </button>
                  </div>
                </div>
                <div className="font-display hidden self-center text-right text-base font-extrabold text-ink-900 sm:block">
                  {formatMnt(item.price * item.quantity)}
                </div>
              </div>
            );
          })}
        </div>

        {/* Summary */}
        <aside className="space-y-4">
          <div className="sticky top-24 rounded-2xl border border-ink-200 bg-white p-5">
            <h3 className="font-display mb-4 text-base font-extrabold tracking-tight text-ink-900">
              Захиалгын дүн
            </h3>
            {/* Хүргэлт нь ШИРХГИЙН тооноос хамаардаг тул ширхгийг харуулна */}
            <Row
              label={`Барааны дүн (${itemCount} ширхэг)`}
              value={formatMnt(subtotal)}
            />
            <Row
              label={shipping === 0 ? "Хүргэлт" : `Хүргэлт (${itemCount} ширхэгт)`}
              value={shipping === 0 ? "Үнэгүй" : formatMnt(shippingGross)}
              accent={shipping === 0 ? "success" : undefined}
            />
            {/* Сагсанд хөнгөлөлт байхгүй — барааны дүнгээр (calculateOrderTotals-тай ижил) */}
            <FreeShippingBar progress={freeShippingProgress(subtotal, settings)} />
            {(() => {
              const hint = bundleFreeShippingHint(
                items,
                new Set(bundleIds),
                freeShippingProgress(subtotal, settings),
              );
              if (!hint) return null;
              return (
                <div className="-mt-1 mb-3 flex items-center justify-between gap-3 rounded-xl border border-success/30 bg-success-bg px-3 py-2.5">
                  <div className="text-[13px] leading-snug text-ink-800">
                    🎁 Дахин <strong>1 багц</strong> нэмбэл{" "}
                    <strong className="text-success">хүргэлт үнэгүй</strong>
                  </div>
                  <button
                    type="button"
                    onClick={() => setQuantity(hint.productId, hint.quantity + 1)}
                    className="shrink-0 rounded-lg bg-success px-3 py-1.5 text-[12px] font-bold text-white transition hover:brightness-110"
                  >
                    +1 багц
                  </button>
                </div>
              );
            })()}
            <div className="my-3 h-px bg-ink-100" />
            <Row label="НӨАТ-гүй дүн" value={formatMntCents(net)} />
            <Row label="НӨАТ" value={formatMntCents(vat)} />
            <div className="my-3 h-px bg-ink-100" />
            <div className="mb-5 flex items-baseline justify-between">
              <div className="text-sm font-bold text-ink-900">Нийт төлөх</div>
              <div className="font-display text-2xl font-black text-brand-700">
                {formatMnt(total)}
              </div>
            </div>
            {!belowMinOrder && fruit.shortfall > 0 && (
              <>
                <div className="mb-3 rounded-xl bg-[#fff3d6] p-3 text-center text-[13px] text-[#7a4d00]">
                  🍎 Жимсний захиалгын доод дүн{" "}
                  <strong>{formatMnt(settings.fruit_min_order_amount)}</strong>. Сагсан дахь
                  жимсний дүн <strong>{formatMnt(fruit.fruitSubtotal)}</strong> — ахиад{" "}
                  <strong>{formatMnt(fruit.shortfall)}</strong>-ийн жимс нэмнэ үү.
                  <Link href="/brands/vidan-fruit" className="mt-1 block font-bold underline">
                    Жимс үзэх →
                  </Link>
                </div>
                <div className="flex w-full cursor-not-allowed items-center justify-center rounded-[12px] bg-ink-300 py-4 text-base font-extrabold text-white">
                  Захиалга өгөх →
                </div>
              </>
            )}
            {fruit.shortfall > 0 && !belowMinOrder ? null : belowMinOrder ? (
              <>
                <div className="mb-3 rounded-xl bg-ink-100 p-3 text-center text-[13px] text-ink-700">
                  Захиалгын <strong>барааны</strong> доод дүн{" "}
                  <strong>{formatMnt(settings.min_order_amount)}</strong>{" "}
                  (хүргэлт ороогүй). Таны барааны дүн{" "}
                  <strong>{formatMnt(subtotal)}</strong> — ахиад{" "}
                  <strong>{formatMnt(settings.min_order_amount - subtotal)}</strong>
                  -ийн бараа нэмнэ үү.
                </div>
                <div className="flex w-full cursor-not-allowed items-center justify-center rounded-[12px] bg-ink-300 py-4 text-base font-extrabold text-white">
                  Захиалга өгөх →
                </div>
              </>
            ) : (
              <Link
                href="/checkout"
                onClick={() => trackEvent("begin_checkout", {
                  currency: "MNT",
                  value: total,
                  items: ecommerceItems(items),
                })}
                className="flex w-full items-center justify-center rounded-[12px] bg-brand-600 py-4 text-base font-extrabold text-white shadow-[0_6px_16px_rgba(215,35,39,0.3)] transition hover:-translate-y-0.5 hover:bg-brand-700"
              >
                Захиалга өгөх →
              </Link>
            )}
            <Link
              href="/products"
              className="mt-2 block text-center text-xs font-bold text-ink-500 underline-offset-2 transition hover:text-brand-700 hover:underline"
            >
              ← Худалдан авалт үргэлжлүүлэх
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Row({
  label,
  value,
  accent,
  muted,
}: {
  label: string;
  value: string;
  accent?: "success";
  /** Нийт дүнд БАГТСАН мөр — нэмэгддэггүй гэдгийг сулруулж харуулна */
  muted?: boolean;
}) {
  return (
    <div className="mb-2 flex items-center justify-between text-sm">
      <span className={muted ? "text-ink-400" : "text-ink-500"}>{label}</span>
      <span
        className={
          accent === "success"
            ? "font-semibold text-[#2da764]"
            : muted
              ? "text-ink-500"
              : "font-semibold text-ink-900"
        }
      >
        {value}
      </span>
    </div>
  );
}
