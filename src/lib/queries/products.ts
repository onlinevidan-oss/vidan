/**
 * Бүтээгдэхүүний query-үүд (Server-side)
 */
import { cache } from "react";
import { createPublicClient } from "@/lib/supabase/public";

/**
 * `search_keywords` нь зөвхөн сервер талд хэрэглэгдэнэ (дотоод хайлтын шүүлт,
 * JSON-LD). ProductCard бол client component тул бүтэн объект нь RSC payload-
 * оор браузерт очдог — тэнд түлхүүр үгийн жагсаалт очвол хуудасны эх кодод
 * нуусан текст болж, Google-ийн спам бодлого зөрчинө. Тиймээс карт тэжээдэг
 * query бүр буцаахынхаа өмнө энэ талбарыг салгана.
 */
function stripServerOnly<T>(rows: T[]): T[] {
  return rows.map((row) => {
    const { search_keywords: _sk, ...rest } = row as Record<string, unknown>;
    void _sk;
    return rest as T;
  });
}

const PRODUCT_SELECT = `
  *,
  category:categories(id, name_mn, slug, color_gradient),
  brand:brands(id, name, slug),
  images:product_images(id, url, sort_order)
`;

const PRODUCT_SELECT_WITH_INNER_CAT = `
  *,
  category:categories!inner(id, name_mn, slug, color_gradient),
  brand:brands(id, name, slug),
  images:product_images(id, url, sort_order)
`;

export async function getFeaturedProducts(limit = 4) {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("products")
    .select(PRODUCT_SELECT)
    .eq("is_active", true)
    .eq("is_featured", true)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return stripServerOnly(data ?? []);
}

export async function getNewArrivals(limit = 4) {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("products")
    .select(PRODUCT_SELECT)
    .eq("is_active", true)
    .eq("is_new", true)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return stripServerOnly(data ?? []);
}

// =========================================================
// Brands
// =========================================================
export async function getBrands() {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("brands")
    .select("id, name, slug, logo_url, card_from, card_to, logo_mode")
    .eq("is_active", true)
    .order("sort_order");
  if (error) throw error;
  return data ?? [];
}

export async function getBrandsWithProductCount() {
  const supabase = createPublicClient();
  const [{ data: brands }, { data: prods }] = await Promise.all([
    supabase
      .from("brands")
      .select("id, name, slug, logo_url, card_from, card_to, logo_mode")
      .eq("is_active", true)
      .order("sort_order"),
    supabase.from("products").select("brand_id").eq("is_active", true),
  ]);

  const countByBrand = new Map<string, number>();
  (prods ?? []).forEach((p) => {
    if (p.brand_id) {
      countByBrand.set(p.brand_id, (countByBrand.get(p.brand_id) ?? 0) + 1);
    }
  });

  return (brands ?? []).map((b) => ({
    ...b,
    product_count: countByBrand.get(b.id) ?? 0,
  }));
}

export const getBrandBySlug = cache(async (slug: string) => {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("brands")
    .select("id, name, slug, logo_url, card_from, card_to, logo_mode")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();
  if (error) throw error;
  return data;
});

// cache(): Footer нь сайтын БҮХ хуудсанд рендерлэгддэг тул нэг хүсэлтэд
// нэгээс олон дуудлага гарахаас сэргийлнэ.
export const getCategories = cache(async () => {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("categories")
    .select("id, name_mn, slug, emoji, color_gradient")
    .eq("is_active", true)
    .order("sort_order");
  if (error) throw error;
  return data ?? [];
});

export const getCategoryBySlug = cache(async (slug: string) => {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("categories")
    .select("id, name_mn, name_en, slug, emoji, color_gradient, intro_mn, meta_description")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();
  if (error) throw error;
  return data;
});

export const getCategoriesWithProductCount = cache(async () => {
  const supabase = createPublicClient();
  const [
    { data: cats, error: catsError },
    { data: prods, error: prodsError },
  ] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name_mn, slug, emoji, color_gradient")
      .eq("is_active", true)
      .order("sort_order"),
    supabase.from("products").select("category_id").eq("is_active", true),
  ]);
  // Алдааг заавал шиднэ: үгүй бол сан унахад чимээгүй [] буцаж,
  // ангиллын бүх дотоод холбоос (нүүр, Footer, /categories) нэг зэрэг
  // алга болно — SEO-гийн хувьд хамгийн хортой тохиолдол.
  if (catsError) throw catsError;
  if (prodsError) throw prodsError;

  const countByCategory = new Map<string, number>();
  (prods ?? []).forEach((p) => {
    if (p.category_id) {
      countByCategory.set(
        p.category_id,
        (countByCategory.get(p.category_id) ?? 0) + 1,
      );
    }
  });

  return (cats ?? []).map((c) => ({
    ...c,
    product_count: countByCategory.get(c.id) ?? 0,
  }));
});

// =========================================================
// Catalog
// =========================================================

export type ProductSort = "newest" | "price-asc" | "price-desc" | "name";

export async function getProducts(opts: {
  categorySlug?: string;
  brandId?: string;
  isNew?: boolean;
  saleOnly?: boolean;
  search?: string;
  /** Хайлтын үг брэндийн нэртэй таарсан бол тухайн брэндийн бараа мөн орно */
  searchBrandId?: string;
  sort?: ProductSort;
  limit?: number;
} = {}) {
  const supabase = createPublicClient();

  let q = supabase
    .from("products")
    .select(PRODUCT_SELECT_WITH_INNER_CAT)
    .eq("is_active", true);

  if (opts.categorySlug) q = q.eq("category.slug", opts.categorySlug);
  if (opts.brandId) q = q.eq("brand_id", opts.brandId);
  if (opts.isNew) q = q.eq("is_new", true);
  if (opts.saleOnly) q = q.not("old_price", "is", null);
  if (opts.search && opts.search.trim()) {
    // PostgREST-ийн or() таслал/хаалтаар салгадаг тул тэдгээрийг цэвэрлэнэ
    const term = opts.search.trim().replace(/[,()*%\\]/g, " ").trim();
    if (term) {
      const parts = [
        `name_mn.ilike.%${term}%`,
        `name_en.ilike.%${term}%`,
        `sku.ilike.%${term}%`,
        // Ижил утгатай үгс — "огурцы", "orgost hemh" гэж бичихэд ч олдоно
        `search_keywords.ilike.%${term}%`,
      ];
      // Брэндийн нэрээр хайсан бол (жнь. "owolovo") тухайн брэндийн бараа
      if (opts.searchBrandId) parts.push(`brand_id.eq.${opts.searchBrandId}`);
      q = q.or(parts.join(","));
    }
  }

  switch (opts.sort) {
    case "price-asc":  q = q.order("price", { ascending: true }); break;
    case "price-desc": q = q.order("price", { ascending: false }); break;
    case "name":       q = q.order("name_mn", { ascending: true }); break;
    case "newest":
    default:           q = q.order("created_at", { ascending: false });
  }

  if (opts.limit) q = q.limit(opts.limit);

  const { data, error } = await q;
  if (error) throw error;
  return stripServerOnly(data ?? []);
}

export const getProductBySlug = cache(async (slug: string) => {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("products")
    .select(`
      *,
      category:categories(id, name_mn, slug, emoji, color_gradient),
      brand:brands(id, name, slug),
      images:product_images(id, url, sort_order)
    `)
    .eq("slug", slug)
    // `is_active` шүүлтүүр ЗОРИУД байхгүй: RLS полиси нь
    // `using (is_active or keep_page)` (0060) тул идэвхгүй боловч
    // keep_page=true бараа л уншигдана — "Дууссан" гэж харагдах хуудас.
    // Бусад бүх нийтийн query (жагсаалт, нүүр, sitemap) өөрсдөө шүүдэг.
    .maybeSingle();
  if (error) throw error;
  return data;
});

export async function getRelatedProducts(
  categoryId: string,
  excludeId: string,
  limit = 4,
) {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("products")
    .select(PRODUCT_SELECT)
    .eq("is_active", true)
    .eq("category_id", categoryId)
    .neq("id", excludeId)
    .limit(limit);
  if (error) throw error;
  return stripServerOnly(data ?? []);
}

/**
 * Хайлтын түргэн санал (typeahead) — header-ийн хайлтын талбарт.
 * Брэндийн нэрээр хайсныг мөн дотроо шийднэ ("owolovo" → тэр брэндийн бараа).
 */
export async function searchProducts(term: string, limit = 6) {
  const t = term.trim();
  if (!t) return [];
  const brands = await getBrands();
  const lower = t.toLowerCase();
  const brand = brands.find((b) => b.name.toLowerCase().includes(lower));
  return getProducts({
    search: t,
    searchBrandId: brand?.id,
    limit,
    sort: "name",
  });
}

export type PriceListRow = {
  slug: string;
  name: string;
  price: number;
  inStock: boolean;
  category: string;
  categorySort: number;
};

/**
 * Брэндүүдийн үнийн жагсаалт — харилцагч дэлгүүрийн хуудас, хэвлэх танилцуулгад.
 * Багц (is_bundle) орохгүй: тэр нь бүрэлдэхүүн бараанаас бүтдэг, дэлгүүрт
 * тусдаа бараа биш. Үнэ нь сайтын ОДООГИЙН үнэ (гараар бичсэн жагсаалт
 * хуучрахаас сэргийлж сангаас шууд уншина).
 */
export const getPriceList = cache(async (brandSlugs: readonly string[]): Promise<PriceListRow[]> => {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("products")
    .select(
      "slug, name_mn, price, stock, category:categories!inner(name_mn, sort_order), brand:brands!inner(slug)",
    )
    .eq("is_active", true)
    .eq("is_bundle", false)
    .in("brand.slug", [...brandSlugs]);
  if (error) throw error;
  return (data ?? [])
    .map((p) => {
      const cat = p.category as { name_mn: string; sort_order: number } | null;
      return {
        slug: p.slug,
        name: p.name_mn,
        price: p.price,
        inStock: p.stock > 0,
        category: cat?.name_mn ?? "Бусад",
        categorySort: cat?.sort_order ?? 999,
      };
    })
    .sort(
      (a, b) =>
        a.categorySort - b.categorySort ||
        a.name.localeCompare(b.name, "mn"),
    );
});
