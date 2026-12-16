/**
 * "Дахин захиалах" сануулга SMS (хөтөлбөрийн 4.2-5) — хэнд явуулахыг
 * сонгох цэвэр логик. Илгээх нь /api/cron/reorder-reminder-д.
 *
 * ДҮРЭМ:
 *  · Хэрэглэгчийн СҮҮЛИЙН захиалга төлөгдсөнөөс хойш `days` (25) хоног
 *    өнгөрсөн бол нэг удаа сануулна. Дараа нь дахин захиалбал тэр шинэ
 *    захиалгаас дахиад 25 хоногийн дараа.
 *  · Шинэ захиалга (цуцлагдаагүй, ямар ч төлбөрийн төлөвтэй) байвал
 *    сануулахгүй — тэр аль хэдийн буцаж ирсэн.
 *  · `days + window` хоногоос хуучин захиалгад явуулахгүй: асаасан өдөр
 *    олон сарын өмнөх захиалагч бүр рүү SMS цацахаас сэргийлнэ, харин
 *    cron нэг өдөр алгасвал дараагийн өдөр нь нөхөж явуулна.
 *  · Ажилтны захиалга хамаарахгүй. Нэг захиалгад нэг л удаа — order_events
 *    дээрх unique index (0065) DB түвшинд хамгаална.
 */

export const REORDER_WINDOW_DAYS = 7;
export const REORDER_DAYS_MIN = 7;
export const REORDER_DAYS_MAX = 90;
/** Нэг ажиллахад дээд тал нь — оператор бүр өдөрт 500 SMS зөвшөөрдөг */
export const REORDER_MAX_PER_RUN = 200;

const DAY_MS = 24 * 60 * 60 * 1000;

export type ReorderOrder = {
  id: string;
  user_id: string | null;
  created_at: string;
  payment_status: string;
  status: string;
  phone: string | null;
};

/** Сануулах захиалгыг хайх хугацааны хүрээ [from, to] (ISO) */
export function reorderWindow(now: Date, days: number) {
  return {
    from: new Date(now.getTime() - (days + REORDER_WINDOW_DAYS) * DAY_MS).toISOString(),
    to: new Date(now.getTime() - days * DAY_MS).toISOString(),
  };
}

/**
 * @param orders — хүрээн доторх болон түүнээс ХОЙШ үүссэн, тухайн
 *   хэрэглэгчдийн бүх захиалга (цуцлагдсаныг оруулж болно — энд шүүнэ)
 */
export function pickReorderReminders(opts: {
  orders: ReorderOrder[];
  now: Date;
  days: number;
  staffIds: ReadonlySet<string>;
  /** Сануулга аль хэдийн явсан захиалгын id */
  alreadySent: ReadonlySet<string>;
  limit?: number;
}): ReorderOrder[] {
  const { from, to } = reorderWindow(opts.now, opts.days);
  const fromMs = Date.parse(from);
  const toMs = Date.parse(to);

  // Хэрэглэгч бүрийн хамгийн сүүлийн ЦУЦЛАГДААГҮЙ захиалга
  const latest = new Map<string, ReorderOrder>();
  for (const o of opts.orders) {
    if (o.status === "cancelled") continue;
    const key = o.user_id ?? (o.phone ? `phone:${o.phone}` : null);
    if (!key) continue;
    const prev = latest.get(key);
    if (!prev || Date.parse(o.created_at) > Date.parse(prev.created_at)) latest.set(key, o);
  }

  const out: ReorderOrder[] = [];
  for (const o of latest.values()) {
    const t = Date.parse(o.created_at);
    if (o.payment_status !== "paid") continue; // сүүлийнх нь төлөгдөөгүй бол хүлээнэ
    if (t < fromMs || t > toMs) continue;
    if (o.user_id && opts.staffIds.has(o.user_id)) continue;
    if (!o.phone) continue;
    if (opts.alreadySent.has(o.id)) continue;
    out.push(o);
  }
  // Хуучнаас нь эхэлж — хязгаарт тулбал хамгийн удсан хүмүүс түрүүлж авна
  out.sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  return out.slice(0, opts.limit ?? REORDER_MAX_PER_RUN);
}

/** {days} орлуулна; {order}, {total}-ыг renderSmsTemplate хийнэ */
export function reorderText(template: string, days: number): string {
  return template.replaceAll("{days}", String(days));
}
