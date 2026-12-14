/**
 * Нэвтрэх код (OTP) илгээх үеийн Supabase алдааг хэрэглэгчид ойлгомжтой
 * монгол үг болгоно. Өмнө нь "For security purposes, you can only request
 * this after 42 seconds." гэх мэт англи текст шууд гардаг байв.
 *
 * "N секундийн дараа" гэсэн алдаа = энэ дугаар руу код саяхан илгээгдсэн
 * (Supabase нэг дугаарт 60 секундэд нэг л код явуулна). Ийм үед хэрэглэгчийг
 * код оруулах алхам руу шилжүүлэх нь зөв — код нь замдаа явж байна.
 */
export type OtpSendError = { message?: string; code?: string; status?: number };

export type OtpSendErrorView =
  | { kind: "already_sent"; waitSeconds: number }
  | { kind: "error"; message: string };

export function otpSendErrorView(err: OtpSendError): OtpSendErrorView {
  const message = err.message ?? "";
  const wait = message.match(/after (\d+) seconds?/i);
  if (wait) {
    return { kind: "already_sent", waitSeconds: Math.max(1, Number(wait[1])) };
  }
  if (err.status === 429 || /rate limit/i.test(message)) {
    return {
      kind: "error",
      message: "Хэт олон удаа код хүслээ. Хэдэн минут хүлээгээд дахин оролдоно уу.",
    };
  }
  return {
    kind: "error",
    message: "Код илгээж чадсангүй. Түр хүлээгээд дахин оролдоно уу.",
  };
}
