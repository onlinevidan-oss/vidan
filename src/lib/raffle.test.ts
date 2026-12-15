import { test, describe } from "node:test";
import assert from "node:assert/strict";
import {
  maskPhone,
  normalizeDdtd,
  normalizeRafflePhone,
  pickWinner,
  raffleState,
  ticketsOf,
  type RaffleRound,
} from "./raffle.ts";

const ROUNDS: RaffleRound[] = [
  {
    id: "shine-jil-2027",
    name: "Шинэ жил",
    starts_at: "2026-12-05T16:00:00Z", // УБ 12-06 00:00
    ends_at: "2026-12-28T16:00:00Z", // УБ 12-29 00:00
    draw_at: "2026-12-29T16:00:00Z",
    winners: 10,
    prize: "Шинэ жилийн багц",
  },
  {
    id: "tsagaan-sar-2027",
    name: "Цагаан сар",
    starts_at: "2026-12-31T16:00:00Z",
    ends_at: "2027-01-25T16:00:00Z",
    draw_at: "2027-01-27T16:00:00Z",
    winners: 10,
    prize: "Цагаан сарын багц",
  },
];

describe("normalizeDdtd", () => {
  test("33 оронтой — зай, зураасыг хасна", () => {
    const d = "1".repeat(33);
    assert.equal(normalizeDdtd(d), d);
    assert.equal(normalizeDdtd("111 111 111-111 111 111 111 111 111 111 111"), d);
  });
  test("урт буруу бол null", () => {
    assert.equal(normalizeDdtd("1".repeat(32)), null);
    assert.equal(normalizeDdtd("1".repeat(34)), null);
    assert.equal(normalizeDdtd(""), null);
    assert.equal(normalizeDdtd(null), null);
  });
});

describe("normalizeRafflePhone", () => {
  test("8 оронтой, +976-тай", () => {
    assert.equal(normalizeRafflePhone("9911 2233"), "99112233");
    assert.equal(normalizeRafflePhone("+976 8811-2233"), "88112233");
    assert.equal(normalizeRafflePhone("97699112233"), "99112233");
  });
  test("буруу дугаар", () => {
    assert.equal(normalizeRafflePhone("12345678"), null);
    assert.equal(normalizeRafflePhone("9911223"), null);
    assert.equal(normalizeRafflePhone("991122334"), null);
    assert.equal(normalizeRafflePhone(undefined), null);
  });
});

test("maskPhone", () => {
  assert.equal(maskPhone("99112234"), "9911••34");
});

describe("raffleState (УБ цаг)", () => {
  test("12-15 — Шинэ жил нээлттэй, Цагаан сар удахгүй", () => {
    const s = raffleState(ROUNDS, new Date("2026-12-15T04:00:00Z"));
    assert.equal(s.open?.id, "shine-jil-2027");
    assert.equal(s.upcoming?.id, "tsagaan-sar-2027");
  });
  test("12-28 23:59 УБ нээлттэй, 12-29 00:00 УБ хаагдсан", () => {
    assert.equal(raffleState(ROUNDS, new Date("2026-12-28T15:59:00Z")).open?.id, "shine-jil-2027");
    const after = raffleState(ROUNDS, new Date("2026-12-28T16:00:00Z"));
    assert.equal(after.open, null);
    assert.equal(after.last?.id, "shine-jil-2027");
    assert.equal(after.upcoming?.id, "tsagaan-sar-2027");
  });
  test("01-01 УБ — Цагаан сар нээгдэнэ", () => {
    assert.equal(raffleState(ROUNDS, new Date("2026-12-31T16:00:00Z")).open?.id, "tsagaan-sar-2027");
  });
  test("бүгд дууссан", () => {
    const s = raffleState(ROUNDS, new Date("2027-03-01T00:00:00Z"));
    assert.equal(s.open, null);
    assert.equal(s.upcoming, null);
    assert.equal(s.last?.id, "tsagaan-sar-2027");
  });
});

describe("эрх ба азтан", () => {
  test("баримт 1, захиалга 2 эрх", () => {
    assert.equal(ticketsOf({ receipts: 3, orders: 2 }), 7);
  });

  const rows = [
    { phone: "99000001", receipts: 1, orders: 0 }, // 1
    { phone: "99000002", receipts: 0, orders: 1 }, // 2
    { phone: "99000003", receipts: 2, orders: 0 }, // 2
  ];

  test("жингээр — тасалбар бүр нэг хүнд хамаарна", () => {
    const pick = (k: number) => pickWinner(rows, new Set(), () => k)?.phone;
    assert.equal(pick(0), "99000001");
    assert.equal(pick(1), "99000002");
    assert.equal(pick(2), "99000002");
    assert.equal(pick(3), "99000003");
    assert.equal(pick(4), "99000003");
  });

  test("randomInt-д нийт эрхийн тоо очно", () => {
    let seen = -1;
    pickWinner(rows, new Set(), (n) => ((seen = n), 0));
    assert.equal(seen, 5);
  });

  test("хожсон дугаар дахин сонгогдохгүй", () => {
    let seen = -1;
    const w = pickWinner(rows, new Set(["99000002"]), (n) => ((seen = n), 1));
    assert.equal(seen, 3);
    assert.equal(w?.phone, "99000003");
  });

  test("эрхгүй бол null", () => {
    assert.equal(pickWinner([], new Set(), () => 0), null);
    assert.equal(pickWinner(rows, new Set(rows.map((r) => r.phone)), () => 0), null);
  });
});
