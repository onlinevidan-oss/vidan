/**
 * fifthOrderView — 5 дахь захиалгын бэлгийн явц.
 *
 * Ажиллуулах:  pnpm test
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import {
  applyLoyaltyEdit,
  fifthOrderView,
  loyaltyMenu,
  normalizeLoyalty,
  referralExcludedIds,
  referralUrl,
  referralView,
} from "./loyalty.ts";

describe("fifthOrderView", () => {
  const base = { active: true, paidOrders: 0, rewarded: false, amount: 5000 };

  test("өгөгдөлгүй (функц байхгүй) бол харагдахгүй", () => {
    assert.deepEqual(fifthOrderView(null), { state: "hidden" });
  });

  test("анхны хэрэглэгч: 5 захиалга үлдсэн", () => {
    assert.deepEqual(fifthOrderView(base), { state: "progress", done: 0, remaining: 5, amount: 5000 });
  });

  test("4 захиалгатай: дараагийнх нь бэлэгтэй", () => {
    assert.deepEqual(fifthOrderView({ ...base, paidOrders: 4 }), {
      state: "progress",
      done: 4,
      remaining: 1,
      amount: 5000,
    });
  });

  test("бэлэг авсан бол — хөтөлбөр дууссан ч харагдана", () => {
    assert.deepEqual(fifthOrderView({ ...base, active: false, paidOrders: 7, rewarded: true }), {
      state: "rewarded",
      amount: 5000,
    });
  });

  test("идэвхгүй эсвэл 5-ыг давсан (бэлэггүй) бол нуух", () => {
    assert.deepEqual(fifthOrderView({ ...base, active: false, paidOrders: 2 }), { state: "hidden" });
    assert.deepEqual(fifthOrderView({ ...base, paidOrders: 6 }), { state: "hidden" });
  });
});

describe("referralView", () => {
  const SITE = "https://www.vidan.mn";
  const base = { code: "F72UFR", active: true, amount: 5000, invited: 0, rewarded: 0 };

  test("өгөгдөлгүй, идэвхгүй, кодгүй бол харагдахгүй", () => {
    assert.deepEqual(referralView(null, SITE), { state: "hidden" });
    assert.deepEqual(referralView({ ...base, active: false }, SITE), { state: "hidden" });
    assert.deepEqual(referralView({ ...base, code: null }, SITE), { state: "hidden" });
  });

  test("идэвхтэй: холбоос чатын шошготой", () => {
    const v = referralView({ ...base, invited: 3, rewarded: 1 }, SITE);
    assert.deepEqual(v, {
      state: "active",
      code: "F72UFR",
      url: "https://www.vidan.mn/r/F72UFR?utm_source=chat&utm_medium=chat",
      amount: 5000,
      invited: 3,
      rewarded: 1,
    });
  });

  test("холбоос — www хаягтай, кодыг escape хийнэ", () => {
    assert.equal(
      referralUrl("AB 2", SITE),
      "https://www.vidan.mn/r/AB%202?utm_source=chat&utm_medium=chat",
    );
  });
});

describe("normalizeLoyalty / applyLoyaltyEdit", () => {
  const stored = {
    fifth_order: {
      enabled: false,
      amount: 5000,
      limit: 50,
      starts_at: "2026-12-01T00:00:00+08:00",
      ends_at: "2027-06-01T00:00:00+08:00",
      voucher_ends_at: "2027-05-31T23:59:59+08:00",
    },
  };

  test("хоосон/буруу утга — анхдагч, унтраалттай", () => {
    const n = normalizeLoyalty(null);
    assert.equal(n.fifth_order.enabled, false);
    assert.equal(n.referral.amount, 5000);
    assert.equal(normalizeLoyalty({ referral: { enabled: "true" } }).referral.enabled, false);
  });

  test("асаахад хугацаа хэвээр, зөвхөн санд байгаа хөтөлбөр засагдана", () => {
    const r = applyLoyaltyEdit(stored, {
      fifth_order: { enabled: true, amount: 5000, limit: 50 },
      referral: { enabled: true, amount: 5000, limit: 50 },
    });
    assert.ok(r.ok);
    if (!r.ok) return;
    const f = r.value.fifth_order as Record<string, unknown>;
    assert.equal(f.enabled, true);
    assert.equal(f.ends_at, "2027-06-01T00:00:00+08:00");
    // 0059 ороогүй — referral үүсгэхгүй
    assert.equal("referral" in r.value, false);
  });

  test("буруу дүн, хязгаарыг татгалзана", () => {
    assert.equal(applyLoyaltyEdit(stored, { fifth_order: { enabled: true, amount: 0, limit: 50 } }).ok, false);
    assert.equal(applyLoyaltyEdit(stored, { fifth_order: { enabled: true, amount: 5000.5, limit: 50 } }).ok, false);
    assert.equal(applyLoyaltyEdit(stored, { fifth_order: { enabled: true, amount: 5000, limit: -1 } }).ok, false);
  });
});

describe("loyaltyMenu", () => {
  const program = {
    enabled: true,
    amount: 5000,
    limit: 50,
    starts_at: "2026-12-01T00:00:00+08:00",
    ends_at: "2027-06-01T00:00:00+08:00",
    voucher_ends_at: "2027-05-31T23:59:59+08:00",
  };
  const loyalty = { fifth_order: program, referral: program };
  const now = new Date("2026-12-11T12:00:00+08:00");
  const progress = { state: "progress", done: 1, remaining: 4, amount: 5000 } as const;

  const userId = "u-1";

  test("хэрэглэгчид хоёулаа гарна", () => {
    assert.deepEqual(loyaltyMenu({ userId, isStaff: false, loyalty, fifth: progress, now }), {
      referral: true,
      fifthOrder: true,
    });
  });

  test("ажилтанд урих гарна, 5 дахь гарахгүй (0061)", () => {
    assert.deepEqual(loyaltyMenu({ userId, isStaff: true, loyalty, fifth: progress, now }), {
      referral: true,
      fifthOrder: false,
    });
  });

  test("хасагдсан хүнд (эзэн) урих гарахгүй", () => {
    const owner = { ...loyalty, referral: { ...program, excluded_user_ids: ["owner-1"] } };
    const m = (id: string, isStaff: boolean) =>
      loyaltyMenu({ userId: id, isStaff, loyalty: owner, fifth: progress, now }).referral;
    assert.equal(m("owner-1", true), false);
    assert.equal(m("staff-2", true), true);
    assert.equal(m("u-1", false), true);
  });

  test("referralExcludedIds — буруу хэлбэрийг үл тооно", () => {
    assert.deepEqual(referralExcludedIds(null), []);
    assert.deepEqual(referralExcludedIds({ referral: { excluded_user_ids: "x" } }), []);
    assert.deepEqual(referralExcludedIds({ referral: { excluded_user_ids: ["a", 1, null, "b"] } }), ["a", "b"]);
  });

  test("урих унтраалттай эсвэл тохиргоо байхгүй бол гарахгүй", () => {
    const off = { ...loyalty, referral: { ...program, enabled: false } };
    assert.equal(loyaltyMenu({ userId, isStaff: false, loyalty: off, fifth: progress, now }).referral, false);
    assert.equal(loyaltyMenu({ userId, isStaff: false, loyalty: null, fifth: progress, now }).referral, false);
  });

  test("урих хугацааны гадна гарахгүй (дуусах агшин орохгүй)", () => {
    const at = (s: string) => loyaltyMenu({ userId, isStaff: false, loyalty, fifth: progress, now: new Date(s) }).referral;
    assert.equal(at("2026-11-30T23:59:59+08:00"), false);
    assert.equal(at("2026-12-01T00:00:00+08:00"), true);
    assert.equal(at("2027-06-01T00:00:00+08:00"), false);
  });

  test("5 дахь нь картын төлөвөөр — нуугдсан бол гарахгүй, авсан бол гарна", () => {
    const m = (fifth: Parameters<typeof loyaltyMenu>[0]["fifth"]) =>
      loyaltyMenu({ userId, isStaff: false, loyalty, fifth, now }).fifthOrder;
    assert.equal(m({ state: "hidden" }), false);
    assert.equal(m({ state: "rewarded", amount: 5000 }), true);
  });
});
