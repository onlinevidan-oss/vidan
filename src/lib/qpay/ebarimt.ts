/**
 * QPay-ээр дамжуулан и-баримт үүсгэх урсгал.
 *
 * Хоёр хэсэгтэй:
 *  1. Нэхэмжлэх үүсгэхэд бараа бүрийн мөрийг (ангиллын код, баркод, НӨАТ)
 *     QPay-д дамжуулна — `buildOrderEbarimtLines`.
 *  2. Төлбөр төлөгдсөний дараа /ebarimt_v3/create дуудаж сугалааны дугаар,
 *     QR-ыг авч захиалгад хадгална — `createOrderEbarimtViaQpay`.
 *
 * PosAPI-ийн урсгалаас (src/lib/ebarimt/orders.ts) ялгаатай: манай сервер
 * төрийн системтэй шууд харьцахгүй, QPay нь НӨАТ төлөгчийн хувиар баримтыг
 * үүсгэж өгнө.
 */
import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { createEbarimtReceipt } from "./client";
import { buildEbarimtLines, splitVoucher, type QpayInvoiceLine } from "./ebarimt-lines";
import { normalizePhone, sendSms } from "@/lib/sms/client";
import { shippingVat } from "@/lib/pricing";
import { parseReceiptAmounts } from "@/lib/ebarimt/check";
import { expandBundleItems } from "@/lib/bundle";
import { loadBundleParts } from "@/lib/queries/bundles";

/** Ангиллын код олдохгүй үед ашиглах нөөц код */
const DEFAULT_CLASSIFICATION =
  process.env.EBARIMT_DEFAULT_CLASSIFICATION_CODE?.trim() || "2149290";

/** Хүргэлтийн үйлчилгээний ангиллын код */
const SHIPPING_CLASSIFICATION =
  process.env.EBARIMT_SHIPPING_CLASSIFICATION_CODE?.trim() || "6813000";

export function getDistrictCode(): string {
  return process.env.EBARIMT_DISTRICT_CODE?.trim() || "2620";
}

export type OrderEbarimtLines = {
  lines: QpayInvoiceLine[];
  /** Мөрүүдээс гарах нийт дүн */
  total: number;
  /** Захиалгын төлөх дүнтэй таарч байгаа эсэх */
  matchesOrderTotal: boolean;
};

/**
 * Захиалгын мөрүүдээс QPay-ийн и-баримт мөрүүдийг угсарна.
 *
 * ⚠️ `matchesOrderTotal` false бол и-баримттай нэхэмжлэх ҮҮСГЭЖ БОЛОХГҮЙ —
 *    QPay нийт дүнг мөрүүдээс тооцдог тул хэрэглэгч буруу дүн төлнө.
 */
export async function buildOrderEbarimtLines(
  orderId: string,
): Promise<OrderEbarimtLines | null> {
  const admin = createAdminClient();

  const { data: order } = await admin
    .from("orders")
    .select("id, total, shipping, discount, voucher_amount")
    .eq("id", orderId)
    .maybeSingle();
  if (!order) return null;

  const { data: rawItems } = await admin
    .from("order_items")
    .select("product_name, quantity, unit_price, product_id")
    .eq("order_id", orderId);
  if (!rawItems?.length) return null;

  // Багцыг (0063) бүрэлдэхүүн бараа бүрийн мөр болгоно — эзэн: "багц
  // гээд өөр и-баримт гаргахгүй". Мөрүүдийн нийлбэр багцын дүнтэй тэнцүү.
  const items = expandBundleItems(
    rawItems,
    await loadBundleParts(
      admin,
      rawItems.map((i) => i.product_id).filter(Boolean) as string[],
    ),
  );

  // Бараануудын ангиллын код, баркодыг нэг дуудлагаар авна
  const ids = [...new Set(items.map((i) => i.product_id).filter(Boolean))] as string[];
  const meta = new Map<string, { code: string | null; barcode: string | null }>();
  if (ids.length) {
    const { data: prods } = await admin
      .from("products")
      .select("id, classification_code, barcode")
      .in("id", ids);
    for (const p of prods ?? []) {
      meta.set(p.id, { code: p.classification_code, barcode: p.barcode });
    }
  }

  // Барааны үнэд НӨАТ шингэсэн (pricing.ts, 2026-09-14) тул и-баримтад
  // unit_price шууд явна — хөрвүүлэх шаардлагагүй. Хөнгөлөлтийг л хасна.
  const subtotal = items.reduce(
    (s, it) => s + Number(it.unit_price) * it.quantity,
    0,
  );
  const goodsAfterDiscount =
    subtotal - Math.max(0, Math.min(Number(order.discount) || 0, subtotal));

  // Хүргэлтэд НӨАТ НЭМЭГДДЭГ тул баримтын мөр нь НӨАТ-той дүнгээр очно
  const shippingNet = Number(order.shipping) || 0;
  const shippingFull = shippingNet + shippingVat(shippingNet);

  // Эрхийн бичгээр төлсөн хэсэг (0050) — баримт зөвхөн мөнгөөр төлсөн
  // дүнгээр гарна. Эхлээд хүргэлтээс, дараа нь бараанаас хасна: бараа
  // 0₮-ийн мөртэй баримт гарахаас сэргийлнэ.
  const { shippingGross, goodsGrossTotal } = splitVoucher(
    goodsAfterDiscount,
    shippingFull,
    Number(order.voucher_amount) || 0,
  );

  const built = buildEbarimtLines({
    items: items.map((it) => {
      const m = it.product_id ? meta.get(it.product_id) : undefined;
      return {
        name: it.product_name,
        quantity: it.quantity,
        unitPrice: Number(it.unit_price),
        barcode: m?.barcode ?? null,
        classificationCode: m?.code ?? null,
      };
    }),
    // Хүргэлтийн мөр нь НӨАТ нэмсэн дүнгээрээ явна (7,000 → 7,700)
    shipping: shippingGross,
    goodsGrossTotal,
    defaultClassificationCode: DEFAULT_CLASSIFICATION,
    shippingClassificationCode: SHIPPING_CLASSIFICATION,
  });

  // 1₮-өөс бага зөрүүг зөвшөөрнө (4 орны нарийвчлалын дугуйруулалт)
  const matchesOrderTotal =
    Math.abs(built.total - Number(order.total)) < 1;

  if (!matchesOrderTotal) {
    console.error(
      `[ebarimt] мөрийн нийлбэр захиалгын дүнтэй таарахгүй order=${orderId}: ` +
        `мөр=${built.total} захиалга=${order.total}`,
    );
  }

  return { lines: built.lines, total: built.total, matchesOrderTotal };
}

/**
 * Төлбөр баталгаажсаны дараа и-баримт бүртгүүлж, сугалааны дугаарыг
 * захиалгад хадгалаад хэрэглэгчид SMS-ээр илгээнэ.
 *
 * Best-effort — алдаа шидэхгүй, гол урсгалыг тасалдуулахгүй.
 * Idempotent — ebarimt_id аль хэдийн байвал алгасна.
 */
export async function createOrderEbarimtViaQpay(
  orderId: string,
  qpayPaymentId: string | null,
): Promise<void> {
  try {
    if (!qpayPaymentId) return;
    const admin = createAdminClient();

    const { data: order } = await admin
      .from("orders")
      .select(
        "id, order_number, payment_status, ebarimt_id, ebarimt_type, ebarimt_customer_tin, contact_phone",
      )
      .eq("id", orderId)
      .maybeSingle();

    if (!order) return;
    if (order.payment_status !== "paid") return;
    if (order.ebarimt_id) return;

    // ДАВХАР ҮҮСГЭХЭЭС СЭРГИЙЛЭХ: дээрх `ebarimt_id` шалгалт нь хоёр
    // процесс ЗЭРЭГ уншихад ажиллахгүй. 2026-10-05-нд #10314 дээр яг
    // ийм зүйл болж, и-баримт хоёр удаа үүсгэгдэж, сугалааны SMS
    // захиалагч руу хоёр удаа явсан (QPay-ийн callback болон браузерын
    // polling 239мс зөрүүтэй зэрэг ажилласан).
    //
    // Ажил эхлэхийн ӨМНӨ тэмдэглэгээ бичнэ — 0040-ийн unique index
    // хоёр дахь бичилтийг таслана.
    const { error: claimErr } = await admin.from("order_events").insert({
      order_id: orderId,
      event_type: "ebarimt_claim",
      description: "И-баримт үүсгэж эхэллээ",
    });
    if (claimErr) {
      if (claimErr.code === "23505") {
        console.info(`[ebarimt skipped: already running] order=${orderId}`);
      } else {
        console.error("[ebarimt claim insert failed]", claimErr);
      }
      return;
    }

    const isCompany = order.ebarimt_type === "B2B_RECEIPT";
    const res = await createEbarimtReceipt(qpayPaymentId, {
      receiverType: isCompany ? "COMPANY" : "CITIZEN",
      // Иргэн бол и-баримт апп-д бүртгэлтэй утас, ААН бол регистр
      receiver: isCompany
        ? order.ebarimt_customer_tin
        : normalizePhone(order.contact_phone),
    });

    await admin
      .from("orders")
      .update({
        ebarimt_id: res.id,
        ebarimt_date: res.ebarimt_status_date ?? new Date().toISOString(),
        ebarimt_lottery: res.ebarimt_lottery ?? null,
        ebarimt_qr: res.ebarimt_qr_data ?? null,
      })
      .eq("id", orderId);

    // Баримтын бодит дүнг хадгална — /admin/ebarimt-д төлсөн дүнтэй тулгана.
    // ТУСДАА update: энэ нь бүтэлгүйтсэн ч дээрх ebarimt_id хадгалагдсан
    // хэвээр тул баримт давхар үүсэхгүй.
    const amounts = parseReceiptAmounts(res as unknown as Record<string, unknown>);
    const { error: amountsErr } = await admin
      .from("orders")
      .update({
        ebarimt_amount: amounts.amount,
        ebarimt_vat: amounts.vat,
        ebarimt_city_tax: amounts.cityTax,
        ebarimt_status: amounts.status,
        ebarimt_checked_at: new Date().toISOString(),
      })
      .eq("id", orderId);
    if (amountsErr) console.error("[ebarimt amounts save failed]", amountsErr);

    await admin.from("order_events").insert({
      order_id: orderId,
      event_type: "ebarimt_created",
      description:
        `E-barimt үүслээ (QPay): ${res.id}` +
        (res.ebarimt_lottery ? ` · сугалаа ${res.ebarimt_lottery}` : ""),
    });

    await sendLotterySms(
      orderId,
      order.contact_phone,
      order.order_number,
      res.ebarimt_lottery,
    );
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error(`[ebarimt qpay failed] order=${orderId}`, e);
    try {
      const admin = createAdminClient();
      // Тэмдэглэгээг чөлөөлнө — эс тэгвэл QPay түр унасан тохиолдолд
      // захиалга үүрд баримтгүй үлдэж, дахин оролдох боломжгүй болно.
      await admin
        .from("order_events")
        .delete()
        .eq("order_id", orderId)
        .eq("event_type", "ebarimt_claim");
      // Алдааг захиалгын түүхэнд үлдээнэ — console лог руу хандах боломжгүй тул
      // энэгүйгээр яагаад баримт гараагүйг хожим олох аргагүй болдог.
      await admin.from("order_events").insert({
        order_id: orderId,
        event_type: "ebarimt_failed",
        description: `E-barimt үүсгэж чадсангүй: ${message.slice(0, 400)}`,
      });
    } catch {
      // бүртгэл ч бичигдэхгүй бол хийх зүйлгүй
    }
  }
}

/**
 * Сугалааны дугаарыг хэрэглэгчид SMS-ээр илгээнэ (best effort).
 *
 * Илгээсэн эсэхийг `order_events`-д бүртгэнэ — эс тэгвэл "сугалааны
 * мессеж хүн рүү очсон уу?" гэсэн асуултад хариулах аргагүй болдог.
 * Бүртгэл нь давхар илгээхээс хамгаалах түгжээ ч болно (0040).
 */
async function sendLotterySms(
  orderId: string,
  phone: string | null,
  orderNumber: string,
  lottery: string | null | undefined,
): Promise<void> {
  try {
    if (!lottery) return;
    if (!process.env.SMS_API_KEY || !process.env.SMS_FROM_NUMBER) return;
    const to = normalizePhone(phone);
    if (!to) return;

    const admin = createAdminClient();
    // Илгээхийн ӨМНӨ тэмдэглэнэ — давхар мессежээс сэргийлнэ.
    // Алдаа гарвал устгахгүй: давхар мессеж илгээснээс нэг мессеж
    // алдсан нь дээр.
    const { error: claimErr } = await admin.from("order_events").insert({
      order_id: orderId,
      event_type: "sms_lottery",
      description: `SMS (сугалаа ${lottery}) → ${to}`,
    });
    if (claimErr) {
      if (claimErr.code !== "23505") {
        console.error("[lottery sms claim failed]", claimErr);
      }
      return;
    }

    const result = await sendSms({
      to,
      text: `VIDAN ${orderNumber} захиалгын и-баримт бэлэн. Сугалааны дугаар: ${lottery}`,
    });

    await admin
      .from("order_events")
      .update({
        description: `SMS (сугалаа ${lottery}) → ${to} [${result.message_id}]`,
      })
      .eq("order_id", orderId)
      .eq("event_type", "sms_lottery");
  } catch (e) {
    console.error("[ebarimt lottery sms failed]", e);
  }
}
