/**
 * Үнэгүй хүргэлтийн тайлан — цэвэр функц (DB-д хүрэхгүй).
 *
 * Аль захиалга үнэгүй хүргэгдсэнийг захиалга ҮҮСЭХ үеийн тэмдэглэгээ
 * (`orders.free_shipping`, 0058) хэлнэ. Хөнгөлсөн хүргэлтийн дүнг
 * захиалгын бараанаас сайтын тооцоогоор (calculateOrderTotals — DB-ийн
 * calc_order_totals-тай ижил) "үнэгүй хүргэлтгүй байсан бол" гэж дахин
 * бодно: ширхгийн шатлал + хайрцгийн нэмэлт + НӨАТ 10%.
 */
import {
  calculateOrderTotals,
  shippingUnits,
  type CommerceSettings,
} from "./pricing.ts";

export type FreeShipOrderItem = {
  product_id: string | null;
  product_name: string;
  product_sku: string | null;
  quantity: number;
};

export type FreeShipOrder = {
  id: string;
  order_number?: string | null;
  subtotal: number;
  discount: number;
  created_at: string;
  items: FreeShipOrderItem[];
};

export type FreeShipProductRow = { name: string; sku: string | null; quantity: number };

export type FreeShipOrderRow = {
  orderNumber: string;
  createdAt: string;
  /** Хөнгөлөлтийн дараах барааны дүн */
  goods: number;
  pieces: number;
  /** Хөнгөлсөн хүргэлт, НӨАТ-тай */
  waived: number;
};

export type FreeShippingSummary = {
  orders: number;
  /** Үнэгүй хүргэгдсэн барааны нийт ширхэг */
  pieces: number;
  /** Хөнгөлөлтийн дараах барааны дүн */
  goods: number;
  /** Хөнгөлсөн хүргэлтийн төлбөр (НӨАТ-гүй) */
  waivedShipping: number;
  /** Хөнгөлсөн хүргэлтийн НӨАТ */
  waivedVat: number;
  /** Нийт хөнгөлсөн = хүргэлт + НӨАТ */
  waived: number;
  products: FreeShipProductRow[];
  orderRows: FreeShipOrderRow[];
};

export function summarizeFreeShipping(
  orders: FreeShipOrder[],
  settings: CommerceSettings,
  boxIds: ReadonlySet<string>,
): FreeShippingSummary {
  // "Үнэгүй хүргэлтгүй байсан бол" — бусад тохиргоо яг ижил
  const paidRule: CommerceSettings = { ...settings, free_shipping_enabled: false };
  const products = new Map<string, FreeShipProductRow>();
  const orderRows: FreeShipOrderRow[] = [];
  let pieces = 0;
  let goods = 0;
  let waivedShipping = 0;
  let waivedVat = 0;

  for (const o of orders) {
    const units = shippingUnits(
      o.items.map((it) => ({ productId: it.product_id ?? "", quantity: it.quantity })),
      boxIds,
    );
    const t = calculateOrderTotals(
      Number(o.subtotal),
      paidRule,
      units.count,
      Number(o.discount),
      units.extraBoxes,
    );
    const orderPieces = o.items.reduce((s, it) => s + it.quantity, 0);
    const orderGoods = Number(o.subtotal) - t.discount;

    pieces += orderPieces;
    goods += orderGoods;
    waivedShipping += t.shipping;
    waivedVat += t.tax;
    orderRows.push({
      orderNumber: o.order_number ?? "",
      createdAt: o.created_at,
      goods: orderGoods,
      pieces: orderPieces,
      waived: t.shipping + t.tax,
    });

    for (const it of o.items) {
      const key = it.product_id ?? it.product_sku ?? it.product_name;
      const row = products.get(key) ?? { name: it.product_name, sku: it.product_sku, quantity: 0 };
      row.quantity += it.quantity;
      products.set(key, row);
    }
  }

  return {
    orders: orders.length,
    pieces,
    goods,
    waivedShipping,
    waivedVat,
    waived: waivedShipping + waivedVat,
    products: [...products.values()].sort(
      (a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name),
    ),
    orderRows: orderRows.sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  };
}
