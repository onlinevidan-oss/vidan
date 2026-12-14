/**
 * Багцын бүрэлдэхүүн уншина (0063, product_bundle_items).
 *
 * Уншиж чадаагүй бол ХООСОН map буцаана — и-баримт багцыг нэг мөрөөр
 * (дүн нь зөв) гаргана, агуулахын тайлан эвдрэхгүй. Алдааг лог-д бичнэ.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { createPublicClient } from "@/lib/supabase/public";
import type { Database } from "@/lib/supabase/database.types";
import type { BundlePartsMap } from "@/lib/bundle";

export async function loadBundleParts(
  client: SupabaseClient<Database>,
  productIds: string[],
): Promise<BundlePartsMap> {
  const map: BundlePartsMap = new Map();
  const ids = [...new Set(productIds.filter(Boolean))];
  if (!ids.length) return map;

  const { data, error } = await client
    .from("product_bundle_items")
    .select(
      "bundle_id, component_id, quantity, receipt_price, sort_order, " +
        "component:products!product_bundle_items_component_id_fkey(name_mn, sku)",
    )
    .in("bundle_id", ids)
    .order("sort_order");
  if (error) {
    console.error("[bundle] бүрэлдэхүүн уншиж чадсангүй:", error.message);
    return map;
  }

  type Row = {
    bundle_id: string;
    component_id: string;
    quantity: number;
    receipt_price: number;
    component: { name_mn: string; sku: string | null } | null;
  };
  for (const r of (data ?? []) as unknown as Row[]) {
    const list = map.get(r.bundle_id) ?? [];
    list.push({
      componentId: r.component_id,
      name: r.component?.name_mn ?? "Бүтээгдэхүүн",
      sku: r.component?.sku ?? null,
      quantity: Number(r.quantity),
      receiptPrice: Number(r.receipt_price),
    });
    map.set(r.bundle_id, list);
  }
  return map;
}

/** Идэвхтэй (зарагдаж буй) багцуудын id — сагсны сануулгад */
export async function getBundleIdsPublic(): Promise<string[]> {
  const supabase = createPublicClient();
  const { data } = await supabase
    .from("products")
    .select("id")
    .eq("is_bundle", true)
    .eq("is_active", true);
  return (data ?? []).map((p) => p.id);
}

/**
 * Багц идэвхтэй бол түүний хуудасны холбоос, эс бөгөөс null. Нүүрний
 * баннерын "Баярын захиалга өгөх" — багц нээгдэх/хаагдах (0063 cron)
 * үед холбоос өөрөө солигдоно.
 */
export async function getActiveBundleHref(slug: string): Promise<string | null> {
  const supabase = createPublicClient();
  const { data } = await supabase
    .from("products")
    .select("slug")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();
  return data ? `/products/${data.slug}` : null;
}
