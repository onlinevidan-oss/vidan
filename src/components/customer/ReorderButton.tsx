"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useCart } from "@/stores/cart";
import { trackEvent } from "@/lib/analytics";
import { reorderQuantity, type ReorderPlan } from "@/lib/reorder";

/**
 * "Дахин захиалах" — өмнөх захиалгын барааг одоогийн үнээр сагсанд нэмнэ.
 * Бүгд нэмэгдвэл шууд сагс руу; дутуу бол юу нэмэгдээгүйг харуулна.
 */
export function ReorderButton({ plan }: { plan: ReorderPlan }) {
  const router = useRouter();
  const addItem = useCart((s) => s.addItem);
  const [result, setResult] = useState<{ added: number; short: string[] } | null>(null);

  if (plan.lines.length === 0) {
    return plan.missing.length > 0 ? (
      <p className="text-[13px] text-ink-500">
        Энэ захиалгын бараа одоогоор дууссан тул дахин захиалах боломжгүй.
      </p>
    ) : null;
  }

  function reorder() {
    const cartItems = useCart.getState().items;
    let added = 0;
    const short: string[] = [];
    const tracked: { item_id: string; item_name: string; price: number; quantity: number }[] = [];

    for (const line of plan.lines) {
      const inCart = cartItems.find((i) => i.productId === line.productId)?.quantity ?? 0;
      const qty = reorderQuantity(line.quantity, line.available, inCart);
      if (qty < line.quantity) short.push(line.name);
      if (qty <= 0) continue;
      addItem(
        {
          productId: line.productId,
          sku: line.sku,
          slug: line.slug,
          name: line.name,
          price: line.price,
          imageUrl: line.imageUrl,
        },
        qty,
      );
      added += qty;
      tracked.push({ item_id: line.productId, item_name: line.name, price: line.price, quantity: qty });
    }

    if (tracked.length > 0) {
      trackEvent("add_to_cart", {
        currency: "MNT",
        value: tracked.reduce((s, t) => s + t.price * t.quantity, 0),
        items: tracked,
      });
    }
    if (added > 0 && short.length === 0 && plan.missing.length === 0) {
      router.push("/cart");
      return;
    }
    setResult({ added, short });
  }

  return (
    <div>
      <button
        type="button"
        onClick={reorder}
        className="w-full rounded-[12px] bg-brand-600 py-3 text-sm font-extrabold text-white transition hover:bg-brand-700"
      >
        🔁 Дахин захиалах
      </button>
      {result && (
        <div className="mt-3 rounded-xl bg-ink-100 px-3.5 py-3 text-[13px] leading-relaxed text-ink-700">
          {result.added > 0 ? "Сагсанд нэмлээ." : "Сагсанд нэмэх бараа үлдсэнгүй."}
          {plan.missing.length > 0 && (
            <div className="mt-1">Дууссан: {plan.missing.join(", ")}</div>
          )}
          {result.short.length > 0 && (
            <div className="mt-1">
              Үлдэгдэл хүрэлцээгүй эсвэл сагсанд аль хэдийн байгаа: {result.short.join(", ")}
            </div>
          )}
          {result.added > 0 && (
            <Link href="/cart" className="mt-2 inline-block font-bold text-brand-700 hover:underline">
              Сагс руу очих →
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
