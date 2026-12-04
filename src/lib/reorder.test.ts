/**
 * planReorder / reorderQuantity — "Дахин захиалах".
 *
 * Ажиллуулах:  pnpm test
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { planReorder, reorderQuantity, type ReorderProduct } from "./reorder.ts";

const prod = (id: string, over: Partial<ReorderProduct> = {}): ReorderProduct => ({
  id,
  sku: id.toUpperCase(),
  slug: id,
  name: `${id}-шинэ нэр`,
  price: 1000,
  stock: 10,
  isActive: true,
  imageUrl: null,
  ...over,
});

describe("planReorder", () => {
  test("одоогийн үнэ, нэрээр; давхар мөрийг нэгтгэнэ", () => {
    const plan = planReorder(
      [
        { product_id: "a", product_name: "a-хуучин", quantity: 2 },
        { product_id: "a", product_name: "a-хуучин", quantity: 1 },
        { product_id: "b", product_name: "b", quantity: 4 },
      ],
      [prod("a", { price: 4800 }), prod("b", { stock: 3 })],
    );
    assert.equal(plan.lines.length, 2);
    assert.deepEqual(
      plan.lines.map((l) => [l.productId, l.quantity, l.price, l.name, l.available]),
      [
        ["a", 3, 4800, "a-шинэ нэр", 10],
        ["b", 4, 1000, "b-шинэ нэр", 3],
      ],
    );
    assert.deepEqual(plan.missing, []);
  });

  test("устсан, идэвхгүй, дууссан бараа — нэрээр нь мэдэгдэнэ", () => {
    const plan = planReorder(
      [
        { product_id: null, product_name: "Устсан", quantity: 1 },
        { product_id: "off", product_name: "Идэвхгүй", quantity: 1 },
        { product_id: "zero", product_name: "Дууссан", quantity: 1 },
        { product_id: "zero", product_name: "Дууссан", quantity: 2 },
      ],
      [prod("off", { isActive: false }), prod("zero", { stock: 0 })],
    );
    assert.deepEqual(plan.lines, []);
    assert.deepEqual(plan.missing, ["Устсан", "Идэвхгүй", "Дууссан"]);
  });
});

describe("reorderQuantity", () => {
  test("үлдэгдэл ба сагсанд байгааг тооцно", () => {
    assert.equal(reorderQuantity(3, 10, 0), 3);
    assert.equal(reorderQuantity(5, 3, 0), 3);
    assert.equal(reorderQuantity(5, 6, 4), 2);
    assert.equal(reorderQuantity(2, 3, 5), 0);
  });
});
