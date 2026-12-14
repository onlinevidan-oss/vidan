/**
 * Нэвтэрсний дараа очих хуудас.
 *  · `?next=` нь зөвхөн дотоод зам ("/"-ээр эхэлсэн, "//" биш) — open
 *    redirect-аас сэргийлнэ.
 *  · `next` байхгүй эсвэл нүүр ("/") бол "Миний бүртгэл" рүү — эзний хүсэлт
 *    (2026-12-14): нэвтэрмэгц бүртгэл нь шууд харагдаж, хүмүүс "нэвтэрсэн
 *    үү?" гэж дахин дахин нэвтрэхгүй байх.
 */
export const LOGIN_DEFAULT_DESTINATION = "/account";

export function loginDestination(raw: unknown): string {
  if (
    typeof raw !== "string" ||
    !raw.startsWith("/") ||
    raw.startsWith("//") ||
    raw.startsWith("/\\") ||
    raw === "/"
  ) {
    return LOGIN_DEFAULT_DESTINATION;
  }
  return raw;
}
