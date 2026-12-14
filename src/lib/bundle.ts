/**
 * Барааны багц (0063) — нэг бараа, хэд хэдэн бүрэлдэхүүн.
 *
 * Үлдэгдэл, захиалгын хасалт сан дотор (product_stock_parts) хийгдэнэ.
 * Энд зөвхөн тайлан, и-баримтад хэрэгтэй задлалт:
 *  · И-баримт — багцын мөрийг бүрэлдэхүүн бараа бүрийн мөр болгоно
 *    (эзэн: "багц гээд өөр и-баримт гаргахгүй"). Мөрүүдийн нийлбэр нь
 *    багцын дүнтэй ЯГ тэнцүү (жин нь receipt_price × тоо).
 *  · Агуулахын "зарагдсан" тоо — багц зарагдвал бүрэлдэхүүн нь зарагдсан.
 */

export type BundlePart = {
  componentId: string;
  name: string;
  sku?: string | null;
  /** Нэг багцад орох тоо */
  quantity: number;
  /** И-баримтын нэгж үнэ (хуваарилалтын жин) */
  receiptPrice: number;
};

/** bundle_id → бүрэлдэхүүн (sort_order-оор) */
export type BundlePartsMap = Map<string, BundlePart[]>;

export type ReceiptItem = {
  product_name: string;
  quantity: number;
  unit_price: number;
  product_id: string | null;
  product_sku?: string | null;
};

/**
 * `total`-ыг жингийн харьцаагаар бүхэл тоонуудад хуваана — нийлбэр нь яг
 * `total` (хамгийн их үлдэгдлийн арга). Бүх жин 0 бол тэнцүү хуваана.
 */
export function allocateInteger(weights: number[], total: number): number[] {
  if (weights.length === 0) return [];
  const sum = weights.reduce((s, w) => s + Math.max(0, w), 0);
  const ws = sum > 0 ? weights.map((w) => Math.max(0, w)) : weights.map(() => 1);
  const wsum = sum > 0 ? sum : weights.length;
  const raw = ws.map((w) => (w / wsum) * total);
  const base = raw.map((r) => Math.floor(r));
  let rest = total - base.reduce((s, v) => s + v, 0);
  const order = raw
    .map((r, i) => ({ i, frac: r - Math.floor(r) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (let k = 0; rest > 0 && order.length > 0; k = (k + 1) % order.length, rest--) {
    base[order[k].i] += 1;
  }
  return base;
}

/**
 * Захиалгын мөрүүдээс багцыг бүрэлдэхүүн болгон задална (и-баримт).
 * Багц биш мөр хэвээр. Мөр бүрийн unit_price × quantity нийлбэр өөрчлөгдөхгүй.
 */
export function expandBundleItems(
  items: {
    product_name: string;
    quantity: number;
    unit_price: number | string;
    product_id: string | null;
    product_sku?: string | null;
  }[],
  parts: BundlePartsMap,
): ReceiptItem[] {
  const out: ReceiptItem[] = [];
  for (const it of items) {
    const unit = Number(it.unit_price);
    const ps = it.product_id ? parts.get(it.product_id) : undefined;
    if (!ps || ps.length === 0 || it.quantity <= 0) {
      out.push({
        product_name: it.product_name,
        quantity: it.quantity,
        unit_price: unit,
        product_id: it.product_id,
        ...(it.product_sku !== undefined ? { product_sku: it.product_sku } : {}),
      });
      continue;
    }
    const totals = allocateInteger(
      ps.map((p) => p.receiptPrice * p.quantity),
      Math.round(unit * it.quantity),
    );
    ps.forEach((p, i) => {
      const qty = p.quantity * it.quantity;
      out.push({
        product_name: p.name,
        quantity: qty,
        unit_price: totals[i] / qty,
        product_id: p.componentId,
        ...(it.product_sku !== undefined ? { product_sku: p.sku ?? null } : {}),
      });
    });
  }
  return out;
}

/** Агуулах: багцын зарагдсан тоог бүрэлдэхүүнд нь шилжүүлнэ */
export function expandSoldItems<T extends { product_id: string | null; quantity: number | null }>(
  items: T[],
  parts: BundlePartsMap,
): { product_id: string | null; quantity: number }[] {
  return items.flatMap((it) => {
    const qty = Number(it.quantity ?? 0);
    const ps = it.product_id ? parts.get(it.product_id) : undefined;
    if (!ps || ps.length === 0) return [{ product_id: it.product_id, quantity: qty }];
    return ps.map((p) => ({ product_id: p.componentId, quantity: p.quantity * qty }));
  });
}

/**
 * Сагсны сануулга: сагсанд багц байгаа бөгөөд ДАХИН 1 багц нэмбэл үнэгүй
 * хүргэлтийн босгод хүрэх бол тэр багцын мөрийг буцаана (эзэн, 12-14:
 * "дахин багц захиалвал хүргэлт үнэгүй гээд сануулга").
 */
export function bundleFreeShippingHint<T extends { productId: string; price: number }>(
  items: T[],
  bundleIds: ReadonlySet<string>,
  progress: { enabled: boolean; reached: boolean; remaining: number },
): T | null {
  if (!progress.enabled || progress.reached || bundleIds.size === 0) return null;
  return (
    items.find((i) => bundleIds.has(i.productId) && i.price >= progress.remaining) ?? null
  );
}
