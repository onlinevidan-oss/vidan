import { test } from "node:test";
import assert from "node:assert/strict";
import { loginDestination } from "./login-destination.ts";

test("next байхгүй, эсвэл нүүр → Миний бүртгэл", () => {
  assert.equal(loginDestination(undefined), "/account");
  assert.equal(loginDestination(""), "/account");
  assert.equal(loginDestination("/"), "/account");
  assert.equal(loginDestination(["/checkout"]), "/account");
});

test("дотоод зам хэвээр (checkout, урилга, карт)", () => {
  assert.equal(loginDestination("/checkout"), "/checkout");
  assert.equal(loginDestination("/r/ABC123"), "/r/ABC123");
  assert.equal(loginDestination("/account/orders/x?y=1"), "/account/orders/x?y=1");
});

test("гадаад холбоос руу хэзээ ч явуулахгүй", () => {
  for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)"]) {
    assert.equal(loginDestination(bad), "/account");
  }
});
