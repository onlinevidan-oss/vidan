import { test, describe } from "node:test";
import assert from "node:assert/strict";
import {
  allocateInteger,
  expandBundleItems,
  expandSoldItems,
  bundleFreeShippingHint,
  type BundlePartsMap,
} from "./bundle.ts";

// Шинэ жилийн багц — хөтөлбөрийн үнээр нийлбэр нь яг 55,100
const NEW_YEAR: BundlePartsMap = new Map([
  [
    "bagts",
    [
      { componentId: "manjin", name: "Хүрэн манжин салат", quantity: 1, receiptPrice: 4800 },
      { componentId: "amtat", name: "Амтат салат", quantity: 1, receiptPrice: 3900 },
      { componentId: "hemh720", name: "Өргөст хэмх 720г", quantity: 1, receiptPrice: 6200 },
      { componentId: "hemh920", name: "Өргөст хэмх 920г", quantity: 1, receiptPrice: 7200 },
      { componentId: "adjika", name: "Аджика 180г", quantity: 1, receiptPrice: 3500 },
      { componentId: "nuhash", name: "Нухаш 720г", quantity: 1, receiptPrice: 5800 },
      { componentId: "alim", name: "Польш алим 1кг", quantity: 3, receiptPrice: 7900 },
    ],
  ],
]);

const sum = (xs: { quantity: number; unit_price: number }[]) =>
  xs.reduce((s, x) => s + x.quantity * x.unit_price, 0);

describe("allocateInteger", () => {
  test("нийлбэр яг total, харьцаагаар", () => {
    assert.deepEqual(allocateInteger([1, 1, 1], 100), [34, 33, 33]);
    assert.deepEqual(allocateInteger([4800, 23700], 28500), [4800, 23700]);
    assert.equal(allocateInteger([3, 7, 11], 1001).reduce((s, v) => s + v, 0), 1001);
  });
  test("бүх жин 0 → тэнцүү", () => {
    assert.deepEqual(allocateInteger([0, 0], 10), [5, 5]);
  });
});

describe("expandBundleItems (и-баримт)", () => {
  test("багц 7 бараа болно, үнэ нь хөтөлбөрийнх, нийлбэр 55,100", () => {
    const out = expandBundleItems(
      [{ product_name: "Шинэ жилийн багц", quantity: 1, unit_price: 55100, product_id: "bagts" }],
      NEW_YEAR,
    );
    assert.equal(out.length, 7);
    assert.equal(sum(out), 55100);
    const alim = out.find((x) => x.product_id === "alim")!;
    assert.equal(alim.quantity, 3);
    assert.equal(alim.unit_price, 7900);
  });

  test("2 багц + энгийн бараа — энгийн нь хэвээр, нийлбэр хадгалагдана", () => {
    const out = expandBundleItems(
      [
        { product_name: "Шинэ жилийн багц", quantity: 2, unit_price: "55100", product_id: "bagts" },
        { product_name: "Зөгийн бал", quantity: 1, unit_price: 3900, product_id: "bal" },
      ],
      NEW_YEAR,
    );
    assert.equal(out.length, 8);
    assert.equal(sum(out), 2 * 55100 + 3900);
    assert.deepEqual(out[7], { product_name: "Зөгийн бал", quantity: 1, unit_price: 3900, product_id: "bal" });
  });

  test("багцын үнэ өөрчлөгдсөн ч нийлбэр нь яг багцын дүн", () => {
    const out = expandBundleItems(
      [{ product_name: "Шинэ жилийн багц", quantity: 1, unit_price: 49999, product_id: "bagts" }],
      NEW_YEAR,
    );
    assert.ok(Math.abs(sum(out) - 49999) < 1e-6);
  });

  test("задлах мэдээлэл байхгүй бол хэвээр (алдаа гарвал нэг мөрөөр)", () => {
    const items = [{ product_name: "Шинэ жилийн багц", quantity: 1, unit_price: 55100, product_id: "bagts" }];
    assert.deepEqual(expandBundleItems(items, new Map()), items);
  });
});

describe("expandSoldItems (агуулах)", () => {
  test("2 багц → бүрэлдэхүүн бүр 2, алим 6", () => {
    const out = expandSoldItems([{ product_id: "bagts", quantity: 2 }], NEW_YEAR);
    assert.equal(out.length, 7);
    assert.equal(out.find((x) => x.product_id === "alim")!.quantity, 6);
    assert.equal(out.find((x) => x.product_id === "amtat")!.quantity, 2);
  });
  test("энгийн бараа хэвээр", () => {
    assert.deepEqual(expandSoldItems([{ product_id: "bal", quantity: 3 }], NEW_YEAR), [
      { product_id: "bal", quantity: 3 },
    ]);
  });
});

describe("expandBundleItems — жимсний тайлан (sku-тай)", () => {
  test("sku дамжина, алим 3 × 7,900", () => {
    const parts: BundlePartsMap = new Map([
      ["bagts", NEW_YEAR.get("bagts")!.map((p) => ({ ...p, sku: p.componentId.toUpperCase() }))],
    ]);
    const out = expandBundleItems(
      [
        { product_name: "Шинэ жилийн багц", product_sku: "VIDAN057", quantity: 1, unit_price: 55100, product_id: "bagts" },
        { product_name: "Польш алим 1кг", product_sku: "ALIM", quantity: 2, unit_price: 7900, product_id: "alim" },
      ],
      parts,
    );
    const alim = out.filter((x) => x.product_id === "alim");
    assert.deepEqual(alim.map((x) => [x.product_sku, x.quantity, x.unit_price]), [
      ["ALIM", 3, 7900],
      ["ALIM", 2, 7900],
    ]);
  });
});

describe("bundleFreeShippingHint (сагс)", () => {
  const bundle = { productId: "bagts", price: 55100, quantity: 1 };
  const jar = { productId: "bal", price: 3900, quantity: 1 };
  const ids = new Set(["bagts"]);
  test("1 багц (55,100) — дахин 1 нэмбэл 100,000-д хүрнэ", () => {
    assert.equal(
      bundleFreeShippingHint([jar, bundle], ids, { enabled: true, reached: false, remaining: 44900 }),
      bundle,
    );
  });
  test("аль хэдийн үнэгүй, эсвэл хөтөлбөр унтраалттай бол сануулгагүй", () => {
    assert.equal(bundleFreeShippingHint([bundle], ids, { enabled: true, reached: true, remaining: 0 }), null);
    assert.equal(bundleFreeShippingHint([bundle], ids, { enabled: false, reached: false, remaining: 44900 }), null);
  });
  test("сагсанд багц байхгүй бол сануулгагүй", () => {
    assert.equal(bundleFreeShippingHint([jar], ids, { enabled: true, reached: false, remaining: 96100 }), null);
  });
  test("1 багц нэмээд ч хүрэхгүй бол сануулгагүй", () => {
    assert.equal(
      bundleFreeShippingHint([{ ...bundle, price: 30000 }], ids, { enabled: true, reached: false, remaining: 70000 }),
      null,
    );
  });
});
