import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { ladderFor, partnerApplyError, partnerMonth, ubMonthKey } from "./partner.ts";

// УБ цагаар: "2027-03-10 12:00" → UTC 04:00
const ub = (s: string) => new Date(`${s}T12:00:00+08:00`).toISOString();

describe("ubMonthKey", () => {
  test("УБ-ын сарын хил: UTC 16:00 нь УБ дараагийн өдөр", () => {
    assert.equal(ubMonthKey("2027-01-31T16:30:00Z"), "2027-02");
    assert.equal(ubMonthKey("2027-01-31T15:59:00Z"), "2027-01");
  });
});

describe("ladderFor", () => {
  test("1,2,3 → тус тусын мөр; 4,5,7 → 4 дэх сар; 6 → 20,000 бэлэг", () => {
    assert.equal(ladderFor(1).target, 40_000);
    assert.equal(ladderFor(2).target, 60_000);
    assert.equal(ladderFor(3).target, 80_000);
    assert.equal(ladderFor(4).reward, null);
    assert.equal(ladderFor(5).reward, null);
    assert.match(ladderFor(6).reward ?? "", /20,000/);
    assert.equal(ladderFor(7).reward, null);
  });
});

describe("partnerMonth", () => {
  const since = ub("2027-01-05");

  test("анх удаа энэ сард захиалсан → 1 дэх сар, зорилт 40,000", () => {
    const r = partnerMonth({ since, now: new Date(ub("2027-01-20")), orders: [{ created_at: ub("2027-01-10"), total: 45_000 }] });
    assert.equal(r.step, 1);
    assert.equal(r.orderedThisMonth, true);
    assert.equal(r.total, 45_000);
    assert.equal(r.targetMet, true);
  });

  test("1, 2-р сард тасралтгүй, 3-р сард захиалсан → 3 дахь сар", () => {
    const r = partnerMonth({
      since,
      now: new Date(ub("2027-03-15")),
      orders: [
        { created_at: ub("2027-01-10"), total: 40_000 },
        { created_at: ub("2027-02-10"), total: 30_000 },
        { created_at: ub("2027-02-20"), total: 35_000 },
        { created_at: ub("2027-03-02"), total: 50_000 },
      ],
    });
    assert.equal(r.step, 3);
    assert.equal(r.orders, 1);
    assert.equal(r.targetMet, false); // 50,000 < 80,000
    assert.deepEqual(r.history.slice(-3).map((h) => h.total), [40_000, 65_000, 50_000]);
  });

  test("энэ сард хараахан захиалаагүй → захиалбал хэд дэх болохыг", () => {
    const r = partnerMonth({ since, now: new Date(ub("2027-02-03")), orders: [{ created_at: ub("2027-01-10"), total: 40_000 }] });
    assert.equal(r.orderedThisMonth, false);
    assert.equal(r.step, 2);
  });

  test("нэг сар тасарвал 1 дэх сараас дахин", () => {
    const r = partnerMonth({
      since,
      now: new Date(ub("2027-03-10")),
      orders: [
        { created_at: ub("2027-01-10"), total: 40_000 },
        { created_at: ub("2027-03-05"), total: 40_000 },
      ],
    });
    assert.equal(r.step, 1);
  });

  test("бүртгүүлэхээс өмнөх захиалга тоологдохгүй", () => {
    const r = partnerMonth({
      since: ub("2027-02-10"),
      now: new Date(ub("2027-02-20")),
      orders: [
        { created_at: ub("2027-01-10"), total: 99_000 },
        { created_at: ub("2027-02-15"), total: 20_000 },
      ],
    });
    assert.equal(r.step, 1);
    assert.equal(r.total, 20_000);
  });
});

describe("partnerApplyError", () => {
  test("сангийн алдааг монгол болгоно", () => {
    assert.match(partnerApplyError("ERROR: bad_tin"), /7 оронтой/);
    assert.match(partnerApplyError("weird"), /Дахин/);
  });
});
