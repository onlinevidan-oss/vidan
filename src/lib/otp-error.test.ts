import { test } from "node:test";
import assert from "node:assert/strict";
import { otpSendErrorView } from "./otp-error.ts";

test("N секундийн дараа → код аль хэдийн явсан, хүлээх хугацаа", () => {
  assert.deepEqual(
    otpSendErrorView({
      message: "For security purposes, you can only request this after 42 seconds.",
      status: 429,
      code: "over_sms_send_rate_limit",
    }),
    { kind: "already_sent", waitSeconds: 42 },
  );
  assert.deepEqual(otpSendErrorView({ message: "only request this after 1 second" }), {
    kind: "already_sent",
    waitSeconds: 1,
  });
});

test("хязгаар хэтэрсэн → монгол мессеж", () => {
  const v = otpSendErrorView({ message: "SMS rate limit exceeded", status: 429 });
  assert.equal(v.kind, "error");
  assert.match(v.kind === "error" ? v.message : "", /Хэт олон/);
});

test("бусад алдаа (hook, сүлжээ) → англи текст гарахгүй", () => {
  for (const e of [
    { message: "Error running hook URI: https://www.vidan.mn/api/auth/sms-hook", status: 500 },
    { message: "Failed to fetch" },
    {},
  ]) {
    const v = otpSendErrorView(e);
    assert.equal(v.kind, "error");
    assert.ok(v.kind === "error" && !/[A-Za-z]/.test(v.message), "зөвхөн монгол");
  }
});
