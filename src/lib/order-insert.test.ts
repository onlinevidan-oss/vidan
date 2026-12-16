import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { fifthOrderBlock, parseInsertIds } from "./order-insert.ts";

const base = { active: true, amount: 5000, position: 1, rewardedHere: false, rewardedBefore: false };

describe("fifthOrderBlock", () => {
  test("1–4 дэх захиалгад явц харуулна, дагавар зөв", () => {
    const want = ["1 дэх", "2 дахь", "3 дахь", "4 дэх"];
    for (let p = 1; p <= 4; p++) {
      const b = fifthOrderBlock({ ...base, position: p });
      assert.equal(b?.kind, "progress");
      assert.ok(b && b.title.includes(want[p - 1]), b?.title);
      assert.ok(b && b.text.includes(`Дахиад ${5 - p} захиалга`));
      if (b?.kind === "progress") assert.equal(b.filled, p);
    }
  });

  test("энэ захиалгаар бэлэг олгогдсон бол баяр хүргэнэ (хөтөлбөр хаагдсан ч)", () => {
    const b = fifthOrderBlock({ ...base, active: false, position: 5, rewardedHere: true });
    assert.equal(b?.kind, "reward");
    assert.match(b!.text, /₮5,000/);
  });

  test("хөтөлбөр хаалттай, өмнө авсан, 5-аас дээш — юу ч харуулахгүй", () => {
    assert.equal(fifthOrderBlock({ ...base, active: false }), null);
    assert.equal(fifthOrderBlock({ ...base, rewardedBefore: true, position: 7 }), null);
    assert.equal(fifthOrderBlock({ ...base, position: 5 }), null);
    assert.equal(fifthOrderBlock({ ...base, position: 9 }), null);
    assert.equal(fifthOrderBlock({ ...base, position: 0 }), null);
  });
});

describe("parseInsertIds", () => {
  const a = "0b6c7a52-3f7e-4b0e-9d5a-1c2b3d4e5f60";
  const b = "fb90fd8a-2897-4d08-839e-21efa30cd2fd";
  test("таслалаар салгана, давхардлыг хасна, буруу утгыг алгасна", () => {
    assert.deepEqual(parseInsertIds(`${a}, ${b},${a},x' or 1=1`), [a, b]);
  });
  test("хоосон, массив, хязгаар", () => {
    assert.deepEqual(parseInsertIds(undefined), []);
    assert.deepEqual(parseInsertIds([a, b]), [a, b]);
    assert.equal(parseInsertIds(`${a},${b}`, 1).length, 1);
  });
});
