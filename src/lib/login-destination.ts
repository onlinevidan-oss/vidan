/**
 * Нэвтэрсний дараа очих хуудас.
 *  · `?next=` нь зөвхөн дотоод зам ("/"-ээр эхэлсэн, "//" биш) — open
 *    redirect-аас сэргийлнэ.
 *  · `next` байхгүй бол нүүр хуудас — эзний хүсэлт (2026-12-14): "Миний
 *    бүртгэл" рүү биш, шууд нүүр. Нэвтэрсэн нь толгойд (нэр, цэс) харагдана —
 *    LoginForm хуудсыг бүтнээр ачаалдаг.
 */
export const LOGIN_DEFAULT_DESTINATION = "/";

export function loginDestination(raw: unknown): string {
  if (
    typeof raw !== "string" ||
    !raw.startsWith("/") ||
    raw.startsWith("//") ||
    raw.startsWith("/\\")
  ) {
    return LOGIN_DEFAULT_DESTINATION;
  }
  return raw;
}
