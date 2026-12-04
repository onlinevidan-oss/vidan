/**
 * summarizeFreeShipping — 100,000₮-ийн үнэгүй хүргэлтийн тайлан.
 *
 * Ажиллуулах:  pnpm test
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { summarizeFreeShipping, type FreeShipOrder } from "./free-shipping-report.ts";
import { COMMERCE_DEFAULTS, calculateOrderTotals } from "./pricing.ts";

const ON = { ...COMMERCE_DEFAULTS, free_shipping_enabled: true, free_shipping_min: 100_000 };
const item = (id: string, quantity: number) => ({
  product_id: id,
  product_name: id,
  product_sku: id,
  quantity,
});

describe("summarizeFreeShipping", () => {
  test("хоосон", () => {
    const r = summarizeFreeShipping([], ON, new Set());
    assert.equal(r.orders, 0);
    assert.equal(r.waived, 0);
    assert.deepEqual(r.products, []);
  });

  test("хөнгөлсөн хүргэлт = үнэгүй биш байсан бол төлөх дүн (ширхгийн шатлал + НӨАТ)", () => {
    const orders: FreeShipOrder[] = [
      // 8 ширхэг → 14,000 + 1,400
      { id: "a", order_number: "#1", subtotal: 120_000, discount: 0, created_at: "2026-12-05T02:00:00Z", items: [item("smoothie", 8)] },
      // 3 ширхэг → 7,000 + 700
      { id: "b", order_number: "#2", subtotal: 110_000, discount: 5_000, created_at: "2026-12-04T02:00:00Z", items: [item("honey", 2), item("smoothie", 1)] },
    ];
    const r = summarizeFreeShipping(orders, ON, new Set());
    assert.equal(r.orders, 2);
    assert.equal(r.pieces, 11);
    assert.equal(r.goods, 225_000);
    assert.equal(r.waivedShipping, 21_000);
    assert.equal(r.waivedVat, 2_100);
    assert.equal(r.waived, 23_100);
    assert.deepEqual(r.products[0], { name: "smoothie", sku: "smoothie", quantity: 9 });
    // Огноогоор эрэмбэлэгдэнэ
    assert.deepEqual(r.orderRows.map((o) => o.orderNumber), ["#2", "#1"]);
    assert.equal(r.orderRows[0].waived, 7_700);
  });

  test("хайрцаг: 2 хайрцаг алим → 7,000 + 3,000 + НӨАТ = 11,000", () => {
    const orders: FreeShipOrder[] = [
      { id: "c", subtotal: 184_000, discount: 0, created_at: "2026-12-06T02:00:00Z", items: [item("apple-box", 2)] },
    ];
    const r = summarizeFreeShipping(orders, ON, new Set(["apple-box"]));
    assert.equal(r.waived, 11_000);
    assert.equal(r.pieces, 2);
  });

  test("тооцоо нь сайтын тооцоотой яг ижил — тохиргоо унтраалттай үеийн хүргэлт", () => {
    const o: FreeShipOrder = { id: "d", subtotal: 150_000, discount: 0, created_at: "2026-12-07T02:00:00Z", items: [item("x", 23)] };
    const expected = calculateOrderTotals(150_000, { ...ON, free_shipping_enabled: false }, 23);
    assert.equal(summarizeFreeShipping([o], ON, new Set()).waived, expected.shipping + expected.tax);
    // Үнэгүй дүрэмтэй үед жинхэнэ захиалга 0 төлсөн байх ёстой
    assert.equal(calculateOrderTotals(150_000, ON, 23).shipping, 0);
  });
});
