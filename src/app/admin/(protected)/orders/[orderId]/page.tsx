import Link from "next/link";
import { notFound } from "next/navigation";
import { TopBar } from "@/components/admin/TopBar";
import { createClient } from "@/lib/supabase/server";
import { getPartnerNames } from "@/lib/queries/partners";
import { formatMnt, formatMntCents, formatPhone } from "@/lib/utils";
import { vatBreakdown } from "@/lib/pricing";
import { formatUbDateTime } from "@/lib/datetime";
import { EBARIMT_CHECK_LABEL, ebarimtCheck } from "@/lib/ebarimt/check";
import { OrderActions } from "@/components/admin/OrderActions";
import {
  PAYMENT_METHOD_LABEL,
  invoiceNumber,
  invoiceState,
  invoiceTimeLeft,
} from "@/lib/invoice";
import { CourierEnterButton } from "@/components/admin/CourierEnterButton";
import { STAFF_ROLE_LABEL, type StaffRole } from "@/lib/staff-rules";
import {
  STATUS_FLOW,
  NEXT_STATUS_LABEL as NEXT_LABEL,
  canShowCourierEnter,
  type OrderStatus,
} from "@/lib/order-status";

export const dynamic = "force-dynamic";

export default async function AdminOrderDetail({
  params,
}: PageProps<"/admin/orders/[orderId]">) {
  const { orderId } = await params;
  const supabase = await createClient();

  const { data: order } = await supabase
    .from("orders")
    .select(
      `
      *,
      items:order_items(*),
      address:addresses(*),
      user:profiles(full_name, phone, email, segment, total_orders, total_spent),
      events:order_events(*)
    `,
    )
    .eq("id", orderId)
    .maybeSingle();

  if (!order) notFound();

  // Хүргэлтийг НӨАТ-тай нь нэг мөрөөр, нийт дүнг НӨАТ-гүй / НӨАТ болгон
  // задална — хэрэглэгчийн хуудас, и-баримттай ижил тоо (vatBreakdown)
  const shippingGross = Number(order.shipping) + Number(order.tax);
  const vatSplit = vatBreakdown(Number(order.total));

  const userObj = order.user as {
    full_name: string | null;
    phone: string | null;
    email: string | null;
    segment: string | null;
    total_orders: number | null;
    total_spent: number | null;
  } | null;

  // Үйл явдал бүрийг хэн хийснийг нэр, эрхтэй нь харуулна
  const [{ data: staffList }, partnerNames] = await Promise.all([
    supabase.from("staff").select("id, full_name, role"),
    getPartnerNames(),
  ]);
  const partnerName = order.user_id ? (partnerNames.get(order.user_id) ?? null) : null;
  const staffById = new Map((staffList ?? []).map((s) => [s.id, s]));

  const events = (order.events as { id: string; event_type: string; description: string | null; created_at: string; created_by: string | null }[]).sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );

  const currentIdx = STATUS_FLOW.indexOf(order.status as (typeof STATUS_FLOW)[number]);
  const nextStatus = currentIdx >= 0 && currentIdx < STATUS_FLOW.length - 1 ? STATUS_FLOW[currentIdx + 1] : null;

  return (
    <>
      <TopBar title="Захиалга" crumb={order.order_number} />
      <div className="flex-1 p-4 sm:p-7">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink-900">
              Захиалга <span className="text-brand-700">{order.order_number}</span>
            </h1>
            <div className="mt-0.5 text-[13px] text-ink-500">
              {formatUbDateTime(order.created_at)} ·{" "}
              {PAYMENT_METHOD_LABEL[order.payment_method ?? ""] ?? (order.payment_method ?? "—").toUpperCase()} ·{" "}
              <span className="font-bold">
                {order.payment_status === "paid" ? "✓ Төлөгдсөн" : "⏳ Төлөгдөөгүй"}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {canShowCourierEnter(order) && (
              <CourierEnterButton
                orderId={order.id}
                orderNumber={order.order_number}
                enteredAt={order.courier_entered_at}
                enteredBy={order.courier_entered_by_name}
              />
            )}
            {/* Хөтөлбөр 4.3 — савлахдаа захиалгад хавчуулах хуудас */}
            <Link
              href={`/admin/orders/hevleh?ids=${order.id}`}
              className="rounded-[10px] border-[1.5px] border-ink-200 bg-white px-4 py-2 text-sm font-bold text-ink-700 transition hover:border-brand-500 hover:text-brand-700"
            >
              🖨 Хавчуулах хуудас
            </Link>
            <Link
              href="/admin/orders"
              className="rounded-[10px] border-[1.5px] border-ink-200 bg-white px-4 py-2 text-sm font-bold text-ink-700 transition hover:border-brand-500 hover:text-brand-700"
            >
              ← Буцах
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.5fr_1fr]">
          {/* Left */}
          <div className="space-y-5">
            {/* Items */}
            <div className="rounded-2xl border border-ink-200 bg-white">
              <div className="border-b border-ink-200 px-5 py-4">
                <h3 className="font-display text-sm font-extrabold uppercase tracking-wider text-ink-700">
                  Бараа ({order.items.length})
                </h3>
              </div>
              <div className="divide-y divide-ink-100">
                {order.items.map((i) => (
                  <div key={i.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                    <div className="min-w-0">
                      <div className="font-semibold text-ink-900">{i.product_name}</div>
                      <div className="text-xs text-ink-500">
                        SKU: {i.product_sku} · {formatMnt(Number(i.unit_price))} × {i.quantity}
                      </div>
                    </div>
                    <div className="font-display shrink-0 font-extrabold text-ink-900">
                      {formatMnt(Number(i.subtotal))}
                    </div>
                  </div>
                ))}
                {/* Хүргэлт НӨАТ-тай нь нэг мөрөөр — хэрэглэгчийн хуудастай ижил */}
                <div className="flex items-center justify-between gap-3 px-5 py-3.5">
                  <div className="min-w-0">
                    <div className="font-semibold text-ink-900">Хүргэлт</div>
                    {shippingGross > 0 && (
                      <div className="text-xs text-ink-500">
                        {formatMnt(Number(order.shipping))} + НӨАТ {formatMnt(Number(order.tax))}
                      </div>
                    )}
                  </div>
                  <div className="font-display shrink-0 font-extrabold text-ink-900">
                    {shippingGross === 0 ? "Үнэгүй" : formatMnt(shippingGross)}
                  </div>
                </div>
              </div>
              <div className="border-t border-ink-200 px-5 py-4 text-sm">
                {Number(order.discount) > 0 && (
                  <Row label="Хямдрал" value={`−${formatMnt(Number(order.discount))}`} />
                )}
                {Number(order.voucher_amount) > 0 && (
                  <Row label="Эрхийн бичиг" value={`−${formatMnt(Number(order.voucher_amount))}`} />
                )}
                <Row label="НӨАТ-гүй дүн" value={formatMntCents(vatSplit.net)} />
                <Row label="НӨАТ" value={formatMntCents(vatSplit.vat)} />
                <div className="my-2 h-px bg-ink-100" />
                <div className="flex justify-between">
                  <span className="font-bold">Нийт</span>
                  <span className="font-display text-lg font-black text-brand-700">
                    {formatMnt(Number(order.total))}
                  </span>
                </div>
              </div>
            </div>

            {/* Timeline */}
            <div className="rounded-2xl border border-ink-200 bg-white">
              <div className="border-b border-ink-200 px-5 py-4">
                <h3 className="font-display text-sm font-extrabold uppercase tracking-wider text-ink-700">
                  Үйл явдлын түүх
                </h3>
              </div>
              <div className="divide-y divide-ink-100">
                {events.map((e) => (
                  <div key={e.id} className="flex gap-3 px-5 py-3">
                    <div className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-lime-100 text-xs text-lime-700">
                      ●
                    </div>
                    <div className="flex-1">
                      <div className="text-sm font-semibold text-ink-900">
                        {e.description ?? e.event_type}
                      </div>
                      <div className="text-xs text-ink-500">
                        {formatUbDateTime(e.created_at)}
                        {e.created_by && (
                          <span className="ml-2 font-semibold text-ink-700">
                            · {staffById.get(e.created_by)?.full_name ?? "Ажилтан"}
                            {staffById.get(e.created_by) && (
                              <span className="ml-1 font-normal text-ink-500">
                                ({STAFF_ROLE_LABEL[staffById.get(e.created_by)!.role as StaffRole] ?? staffById.get(e.created_by)!.role})
                              </span>
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right */}
          <aside className="space-y-5">
            {order.payment_method === "invoice" && (
              <InvoiceBox
                orderId={order.id}
                orderNumber={order.order_number}
                orgName={order.invoice_org_name}
                tin={order.ebarimt_customer_tin}
                email={order.invoice_email}
                emailSent={events.some((e) => e.event_type === "email_invoice")}
                dueAt={order.invoice_due_at}
                state={invoiceState(order)}
              />
            )}
            <OrderActions
              orderId={order.id}
              currentStatus={order.status}
              paymentStatus={order.payment_status}
              paymentMethod={order.payment_method}
              nextLabel={nextStatus ? NEXT_LABEL[order.status as OrderStatus] ?? null : null}
              nextStatus={nextStatus ?? null}
            />

            {userObj && (
              <div className="rounded-2xl border border-ink-200 bg-white p-5">
                <h3 className="font-display mb-3 text-sm font-extrabold uppercase tracking-wider text-ink-700">
                  Хэрэглэгч
                </h3>
                {partnerName && (
                  <Link
                    href="/admin/partners"
                    className="mb-2 inline-flex items-center gap-1 rounded-full bg-[#e8f1fc] px-2.5 py-0.5 text-xs font-bold text-[#1f5fae] hover:underline"
                  >
                    🏪 Харилцагч дэлгүүр · {partnerName}
                  </Link>
                )}
                <div className="font-bold text-ink-900">{userObj.full_name || "—"}</div>
                {/* Хүргэлтийн утас — захиалга дээр хадгалсан нь тэргүүн эрэмбэтэй.
                    Имэйлээр нэвтэрсэн хэрэглэгчид профайлд утас байхгүй. */}
                {order.contact_phone ? (
                  <div className="mt-1.5 rounded-lg bg-lime-50 px-2.5 py-1.5">
                    <a
                      href={`tel:+976${order.contact_phone}`}
                      className="text-sm font-extrabold text-ink-900 hover:text-brand-700"
                    >
                      📞 {formatPhone(order.contact_phone)}
                    </a>
                    {order.contact_phone2 && (
                      <a
                        href={`tel:+976${order.contact_phone2}`}
                        className="ml-2 text-xs font-bold text-ink-500 hover:text-brand-700"
                      >
                        / {formatPhone(order.contact_phone2)}
                      </a>
                    )}
                  </div>
                ) : userObj.phone ? (
                  <div className="mt-0.5 text-xs text-ink-500">
                    📞 {formatPhone(userObj.phone)}
                  </div>
                ) : (
                  <div className="mt-1.5 rounded-lg bg-brand-50 px-2.5 py-1.5 text-xs font-bold text-brand-700">
                    ⚠️ Утасны дугааргүй захиалга
                  </div>
                )}
                {userObj.email && !userObj.email.endsWith("@vidan.local") && (
                  <div className="text-xs text-ink-500">
                    <a
                      href={`mailto:${userObj.email}`}
                      className="hover:text-brand-700"
                    >
                      ✉ {userObj.email}
                    </a>
                  </div>
                )}
                <div className="mt-3 space-y-1 text-xs text-ink-500">
                  <div>
                    {userObj.total_orders ?? 0} захиалга ·{" "}
                    {formatMnt(Number(userObj.total_spent ?? 0))}
                  </div>
                  <div>
                    Segment:{" "}
                    <span className="font-bold uppercase text-ink-900">
                      {userObj.segment ?? "new"}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Төлбөрийн баримт — хэрэглэгч checkout дээр сонгосон төрөл.
                Сугалааны дугаарыг утсаар илгээхэд энэ карт хэрэгтэй. */}
            <div className="rounded-2xl border border-ink-200 bg-white p-5">
              <h3 className="font-display mb-3 text-sm font-extrabold uppercase tracking-wider text-ink-700">
                Төлбөрийн баримт
              </h3>

              <div
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold ${
                  order.ebarimt_type === "B2B_RECEIPT"
                    ? "bg-[#ede1f5] text-[#7c3aed]"
                    : "bg-lime-100 text-lime-700"
                }`}
              >
                {order.ebarimt_type === "B2B_RECEIPT"
                  ? "🏢 Байгууллага"
                  : "👤 Хувь хүн"}
              </div>

              <div className="mt-3 space-y-1.5 text-xs">
                {order.ebarimt_type === "B2B_RECEIPT" ? (
                  <div>
                    <span className="text-ink-500">ТТД / Регистр: </span>
                    <span className="font-bold text-ink-900">
                      {order.ebarimt_customer_tin || "—"}
                    </span>
                  </div>
                ) : (
                  <div>
                    <span className="text-ink-500">Иргэний e-barimt дугаар: </span>
                    <span className="font-bold text-ink-900">
                      {order.ebarimt_consumer_no || "оруулаагүй"}
                    </span>
                  </div>
                )}

                {/* Сугалааны дугаар — баримт үүссэн бол */}
                {order.ebarimt_lottery ? (
                  <div className="mt-2 rounded-lg bg-lime-50 px-3 py-2">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-lime-700">
                      Сугалааны дугаар
                    </div>
                    <div className="font-display text-base font-black tracking-wider text-ink-900">
                      {order.ebarimt_lottery}
                    </div>
                  </div>
                ) : (
                  <div className="mt-2 text-ink-500">
                    Сугалааны дугаар: баримт хараахан үүсээгүй
                  </div>
                )}

                {/* Баримтын бодит дүн — QPay-д бүртгэгдсэнээр (/admin/ebarimt) */}
                {order.ebarimt_id && (
                  <div className="mt-2 rounded-lg border border-ink-100 px-3 py-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-ink-500">Баримтын дүн</span>
                      <strong className="font-display text-ink-900">
                        {order.ebarimt_amount === null
                          ? "—"
                          : formatMnt(Number(order.ebarimt_amount))}
                      </strong>
                    </div>
                    {order.ebarimt_vat !== null && (
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="text-ink-500">Үүнд НӨАТ</span>
                        <span className="text-ink-700">
                          ₮
                          {Number(order.ebarimt_vat).toLocaleString("mn-MN", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                      </div>
                    )}
                    <div className="mt-1 text-[11px] font-bold">
                      {(() => {
                        const c = ebarimtCheck({
                          total: Number(order.total),
                          ebarimt_id: order.ebarimt_id,
                          ebarimt_amount:
                            order.ebarimt_amount === null ? null : Number(order.ebarimt_amount),
                        });
                        return (
                          <span className={c === "ok" ? "text-lime-700" : c === "mismatch" ? "text-brand-700" : "text-ink-500"}>
                            {c === "unchecked"
                              ? "Дүнг QPay-ээс шалгаагүй — И-баримт цэснээс шалгана"
                              : `${EBARIMT_CHECK_LABEL[c]} — төлсөн ${formatMnt(Number(order.total))}`}
                          </span>
                        );
                      })()}
                    </div>
                  </div>
                )}

                {/* Илгээх дугаар — сугалааг SMS-ээр явуулахад */}
                {(order.contact_phone || userObj?.phone) && (
                  <div className="mt-2 border-t border-ink-100 pt-2">
                    <span className="text-ink-500">Илгээх дугаар: </span>
                    <a
                      href={`tel:+976${order.contact_phone || userObj?.phone}`}
                      className="font-bold text-ink-900 hover:text-brand-700"
                    >
                      {formatPhone(order.contact_phone || userObj!.phone!)}
                    </a>
                  </div>
                )}
              </div>
            </div>

            {order.address && (
              <div className="rounded-2xl border border-ink-200 bg-white p-5">
                <h3 className="font-display mb-3 text-sm font-extrabold uppercase tracking-wider text-ink-700">
                  Хүргэх хаяг
                </h3>
                <div className="text-sm text-ink-900">
                  <div className="font-bold">{order.address.label}</div>
                  <div className="mt-1 text-ink-700">
                    {[order.address.district, order.address.khoroo, order.address.detail]
                      .filter(Boolean)
                      .join(", ")}
                  </div>
                </div>
                {order.driver_notes && (
                  <div className="mt-3 rounded-lg bg-lime-50 p-2.5 text-xs text-ink-700">
                    💬 <strong>Жолоочид:</strong> {order.driver_notes}
                  </div>
                )}
              </div>
            )}
          </aside>
        </div>
      </div>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="mb-1 flex justify-between">
      <span className="text-ink-500">{label}</span>
      <span className="font-semibold text-ink-900">{value}</span>
    </div>
  );
}

/** Байгууллагын нэхэмжлэлийн (0052) төлөв — баталгаажаагүй бол улаанаар */
function InvoiceBox({
  orderId,
  orderNumber,
  orgName,
  tin,
  email,
  emailSent,
  dueAt,
  state,
}: {
  orderId: string;
  orderNumber: string;
  orgName: string | null;
  tin: string | null;
  email: string | null;
  emailSent: boolean;
  dueAt: string | null;
  state: "unconfirmed" | "paid" | "cancelled";
}) {
  const no = invoiceNumber(orderNumber);
  const left = state === "unconfirmed" ? invoiceTimeLeft(dueAt) : null;
  const box =
    state === "unconfirmed"
      ? "border-brand-300 bg-brand-50"
      : state === "paid"
        ? "border-lime-300 bg-lime-50"
        : "border-ink-200 bg-cream";
  return (
    <div className={`rounded-2xl border-[1.5px] p-5 ${box}`}>
      <div
        className={`font-display text-[15px] font-extrabold ${state === "unconfirmed" ? "text-brand-700" : "text-ink-900"}`}
      >
        🧾 Нэхэмжлэл №{no}{" "}
        {state === "unconfirmed"
          ? "баталгаажаагүй"
          : state === "paid"
            ? "— төлөгдсөн"
            : "— цуцлагдсан"}
      </div>
      <div className="mt-2 space-y-1 text-[13px] text-ink-700">
        <div>
          Байгууллага: <strong>{orgName || "—"}</strong>
        </div>
        <div>
          РД: <strong>{tin || "—"}</strong>
        </div>
        <div>
          Имэйл: <strong>{email || "—"}</strong>
          {email && (
            <span className={`ml-1 text-[11px] font-bold ${emailSent ? "text-lime-700" : "text-ink-500"}`}>
              {emailSent ? "✓ нэхэмжлэх илгээсэн" : "(илгээгдээгүй)"}
            </span>
          )}
        </div>
        {dueAt && (
          <div>
            Төлөх хугацаа: <strong>{formatUbDateTime(dueAt)}</strong>
            {left && <span className="ml-1 font-bold text-brand-700">({left} үлдсэн)</span>}
          </div>
        )}
        <div className="text-[11px] text-ink-500">И-баримтыг нягтлан гараар гаргана.</div>
      </div>
      <Link
        href={`/invoice/${orderId}`}
        target="_blank"
        className="mt-3 inline-block rounded-[10px] border-[1.5px] border-ink-200 bg-white px-3.5 py-2 text-xs font-bold text-ink-700 transition hover:border-brand-500 hover:text-brand-700"
      >
        Нэхэмжлэл харах / хэвлэх ↗
      </Link>
    </div>
  );
}
