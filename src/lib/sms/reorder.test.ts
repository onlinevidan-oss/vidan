import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { pickReorderReminders, reorderText, reorderWindow, type ReorderOrder } from "./reorder.ts";

const NOW = new Date("2026-12-16T03:00:00Z"); // УБ 11:00
const daysAgo = (d: number, h = 0) => new Date(NOW.getTime() - d * 86_400_000 - h * 3_600_000).toISOString();

function o(p: Partial<ReorderOrder> & { id: string }): ReorderOrder {
  return {
    user_id: "u1",
    created_at: daysAgo(26),
    payment_status: "paid",
    status: "delivered",
    phone: "99112233",
    ...p,
  };
}

const base = { now: NOW, days: 25, staffIds: new Set<string>(), alreadySent: new Set<string>() };

describe("pickReorderReminders", () => {
  test("25 хоногийн өмнөх сүүлийн төлөгдсөн захиалгад сануулна", () => {
    const r = pickReorderReminders({ ...base, orders: [o({ id: "a" })] });
    assert.deepEqual(r.map((x) => x.id), ["a"]);
  });

  test("24 хоногийнх хараахан биш, 33 хоногийнх хэт хуучин", () => {
    const r = pickReorderReminders({
      ...base,
      orders: [o({ id: "young", user_id: "u1", created_at: daysAgo(24) }), o({ id: "old", user_id: "u2", created_at: daysAgo(33) })],
    });
    assert.deepEqual(r, []);
  });

  test("хүрээний хил: яг 25 ба яг 32 хоног орно", () => {
    const r = pickReorderReminders({
      ...base,
      orders: [o({ id: "d25", user_id: "u1", created_at: daysAgo(25) }), o({ id: "d32", user_id: "u2", created_at: daysAgo(32) })],
    });
    assert.deepEqual(r.map((x) => x.id).sort(), ["d25", "d32"]);
  });

  test("дараа нь шинэ захиалга өгсөн бол сануулахгүй (төлөгдөөгүй ч гэсэн)", () => {
    const r = pickReorderReminders({
      ...base,
      orders: [o({ id: "a" }), o({ id: "b", created_at: daysAgo(3), payment_status: "pending", status: "pending" })],
    });
    assert.deepEqual(r, []);
  });

  test("дараагийн захиалга цуцлагдсан бол тооцохгүй — хуучиндаа сануулна", () => {
    const r = pickReorderReminders({
      ...base,
      orders: [o({ id: "a" }), o({ id: "c", created_at: daysAgo(2), payment_status: "pending", status: "cancelled" })],
    });
    assert.deepEqual(r.map((x) => x.id), ["a"]);
  });

  test("нэг хүний хүрээн доторх хоёр захиалгаас зөвхөн сүүлийнх", () => {
    const r = pickReorderReminders({
      ...base,
      orders: [o({ id: "first", created_at: daysAgo(30) }), o({ id: "second", created_at: daysAgo(26) })],
    });
    assert.deepEqual(r.map((x) => x.id), ["second"]);
  });

  test("ажилтан, утасгүй, аль хэдийн явсан — хасагдана", () => {
    const r = pickReorderReminders({
      ...base,
      staffIds: new Set(["staff"]),
      alreadySent: new Set(["sent"]),
      orders: [
        o({ id: "s", user_id: "staff" }),
        o({ id: "nophone", user_id: "u2", phone: null }),
        o({ id: "sent", user_id: "u3" }),
        o({ id: "ok", user_id: "u4" }),
      ],
    });
    assert.deepEqual(r.map((x) => x.id), ["ok"]);
  });

  test("сүүлийнх нь төлөгдөөгүй (pending) бол хүлээнэ", () => {
    const r = pickReorderReminders({ ...base, orders: [o({ id: "p", payment_status: "pending", status: "pending" })] });
    assert.deepEqual(r, []);
  });

  test("хязгаар — хамгийн удсан нь түрүүлнэ", () => {
    const r = pickReorderReminders({
      ...base,
      limit: 2,
      orders: [
        o({ id: "d26", user_id: "a", created_at: daysAgo(26) }),
        o({ id: "d31", user_id: "b", created_at: daysAgo(31) }),
        o({ id: "d28", user_id: "c", created_at: daysAgo(28) }),
      ],
    });
    assert.deepEqual(r.map((x) => x.id), ["d31", "d28"]);
  });

  test("reorderWindow — 25..32 хоног", () => {
    const w = reorderWindow(NOW, 25);
    assert.equal(w.to, daysAgo(25));
    assert.equal(w.from, daysAgo(32));
  });

  test("reorderText {days}", () => {
    assert.equal(reorderText("{days} хоног", 25), "25 хоног");
  });
});
