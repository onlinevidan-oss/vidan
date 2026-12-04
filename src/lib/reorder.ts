/**
 * "Дахин захиалах" — өмнөх захиалгын барааг сагсанд буцааж хийх төлөвлөгөө.
 * Цэвэр функц: үнэ, нэр, үлдэгдэл нь ОДООГИЙН барааныхаар (захиалгын
 * хуучин үнээр биш — place_order ч сангийн үнээр боддог).
 * Жимсний савлагааны stock нь кг-ын нөөцөөс trigger-ээр тооцогддог (0053)
 * тул бүх барааны боломжит тоо = products.stock.
 */

export type ReorderProduct = {
  id: string;
  sku: string;
  slug: string;
  name: string;
  price: number;
  stock: number;
  isActive: boolean;
  imageUrl: string | null;
};

export type ReorderLine = {
  productId: string;
  sku: string;
  slug: string;
  name: string;
  price: number;
  imageUrl: string | null;
  /** Өмнөх захиалгын тоо */
  quantity: number;
  /** Одоо зарагдах боломжтой */
  available: number;
};

export type ReorderPlan = { lines: ReorderLine[]; missing: string[] };

export function planReorder(
  items: { product_id: string | null; product_name: string; quantity: number }[],
  products: ReorderProduct[],
): ReorderPlan {
  const byId = new Map(products.map((p) => [p.id, p]));
  const lines = new Map<string, ReorderLine>();
  const missing: string[] = [];

  for (const it of items) {
    const p = it.product_id ? byId.get(it.product_id) : undefined;
    if (!p || !p.isActive || p.stock <= 0) {
      if (!missing.includes(it.product_name)) missing.push(it.product_name);
      continue;
    }
    const prev = lines.get(p.id);
    if (prev) {
      prev.quantity += it.quantity;
    } else {
      lines.set(p.id, {
        productId: p.id,
        sku: p.sku,
        slug: p.slug,
        name: p.name,
        price: p.price,
        imageUrl: p.imageUrl,
        quantity: it.quantity,
        available: p.stock,
      });
    }
  }
  return { lines: [...lines.values()], missing };
}

/** Сагсанд аль хэдийн байгааг тооцож, үлдэгдлээс хэтрүүлэхгүй нэмэх тоо */
export function reorderQuantity(want: number, available: number, inCart: number): number {
  return Math.max(0, Math.min(Math.floor(want), Math.floor(available) - Math.floor(inCart)));
}
