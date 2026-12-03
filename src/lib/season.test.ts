import { test } from "node:test";
import assert from "node:assert/strict";
import { activeSeason } from "./season.ts";

/** УБ цагаар "YYYY-MM-DD HH:mm" → Date (UTC+8) */
const ub = (s: string) => new Date(s.replace(" ", "T") + ":00+08:00");

test("11-30 — чимэглэлгүй", () => {
  assert.equal(activeSeason(ub("2026-11-30 23:59")), null);
});

test("12-01 УБ 00:10 (UTC-аар 11-30) — асна", () => {
  assert.deepEqual(activeSeason(ub("2026-12-01 00:10")), { id: "new-year", year: 2027, daysLeft: 31 });
});

test("12-03 — 29 хоног үлдсэн", () => {
  assert.equal(activeSeason(ub("2026-12-03 12:00"))?.daysLeft, 29);
});

test("12-31 — өнөө шөнө (1)", () => {
  assert.equal(activeSeason(ub("2026-12-31 23:30"))?.daysLeft, 1);
});

test("01-01 УБ 00:05 (UTC-аар 12-31) — шинэ он болсон", () => {
  assert.deepEqual(activeSeason(ub("2027-01-01 00:05")), { id: "new-year", year: 2027, daysLeft: 0 });
});

test("01-05 хүртэл, 01-06-нд унтарна", () => {
  assert.equal(activeSeason(ub("2027-01-05 23:59"))?.daysLeft, -4);
  assert.equal(activeSeason(ub("2027-01-06 00:00")), null);
});
