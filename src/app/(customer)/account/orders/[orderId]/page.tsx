import Link from "next/link";
import { ebarimtDisplayFromOrder } from "@/lib/ebarimt/display";
import { qrDataUrl } from "@/lib/ebarimt/qr";
import { ReceiptView } from "@/components/ebarimt/ReceiptView";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { formatMnt, formatMntCents } from "@/lib/utils";
import { vatBreakdown } from "@/lib/pricing";
import { PAYMENT_METHOD_LABEL } from "@/lib/invoice";
import { type OrderStatus } from "@/lib/order-status";
import { OrderStatusTracker } from "@/components/customer/OrderStatusTracker";
import { formatUbDateTime } from "@/lib/datetime";
import { ReorderButton } from "@/components/customer/ReorderButton";
import { planReorder, type ReorderPlan } from "@/lib/reorder";

export const metadata = { title: "Захиалгын дэлгэрэнгүй", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const PAYMENT_STATUS_LABEL: Record<string, string> = {
  pending: "Хүлээгдэж буй",
  paid: "Төлөгдсөн",
  failed: "Амжилтгүй",
  refunded: "Буцаагдсан",
};

export default async function CustomerOrderDetail({
  params,
}: PageProps<"/account/orders/[orderId]">) {
  const { orderId } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/account/orders/" + orderId);

  const { data: order } = await supabase
    .from("orders")
    .select("*, items:order_items(*), address:addresses(*)")
    .eq("id", orderId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!order) notFound();

  // Төлбөрийн баримт — e-barimt үүссэн бол QR болон сугалааг харуулна.
  // Захиалагч хэдийд ч захиалгынхаа хуудсанд буцаж ороод баримтаа харна.
  const ebarimtItems = (order.items as {
    quantity: number;
    product_name: string;
    unit_price: number;
  }[]).map((i) => ({
    product_name: i.product_name,
    quantity: i.quantity,
    unit_price: Number(i.unit_price),
  }));
  const ebarimt = ebarimtDisplayFromOrder(order, ebarimtItems);
  const ebarimtQrImage = ebarimt ? await qrDataUrl(ebarimt.qrData) : null;

  // Хүргэлтийг НӨАТ-тай нь нэг мөрөөр (жнь. 7,000 + 700 = 7,700) барааны
  // доор харуулна; дүнгийн хэсэг нийт дүнг НӨАТ-гүй / НӨАТ болгон задална.
  const shippingGross = Number(order.shipping) + Number(order.tax);
  const { net, vat } = vatBreakdown(Number(order.total));

  // "Дахин захиалах" — хүргэгдсэн эсвэл цуцлагдсан захиалгад. Одоогийн
  // үнэ, үлдэгдлээр; уншиж чадахгүй бол товч харагдахгүй (хуудас эвдрэхгүй).
  let reorderPlan: ReorderPlan | null = null;
  if (order.status === "delivered" || order.status === "cancelled") {
    const ids = [
      ...new Set(
        (order.items as { product_id: string | null }[])
          .map((i) => i.product_id)
          .filter((id): id is string => !!id),
      ),
    ];
    const { data: products } = ids.length
      ? await supabase
          .from("products")
          .select("id, sku, slug, name_mn, price, stock, is_active, images:product_images(url, sort_order)")
          .in("id", ids)
      : { data: [] };
    reorderPlan = planReorder(
      order.items as { product_id: string | null; product_name: string; quantity: number }[],
      (products ?? []).map((p) => ({
        id: p.id,
        sku: p.sku,
        slug: p.slug,
        name: p.name_mn,
        price: Number(p.price),
        stock: Number(p.stock),
        isActive: p.is_active,
        imageUrl:
          [...(p.images ?? [])].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))[0]?.url ??
          null,
      })),
    );
  }

  return (
    <div className="my-6">
      <nav className="mb-2 flex items-center gap-2 text-xs text-ink-500">
        <Link href="/account/orders" className="hover:text-brand-700">Миний захиалга</Link>
        <span>/</span>
        <span className="text-ink-700">{order.order_number}</span>
      </nav>
      <h1 className="mb-1 font-display text-3xl font-black tracking-tight text-ink-900">
        Захиалга <span className="text-brand-700">{order.order_number}</span>
      </h1>
      <div className="mb-6 text-sm text-ink-500">
        {formatUbDateTime(order.created_at)}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-5">
          {/* Захиалгын явц — REAL-TIME */}
          <OrderStatusTracker
            orderId={order.id}
            initialStatus={order.status as OrderStatus}
            initialPaymentStatus={order.payment_status}
            initialCancelledReason={order.cancelled_reason}
          />

          {/* Төлбөрийн баримт — e-barimt үүссэн үед */}
          {ebarimt && ebarimtQrImage && (
            <div className="rounded-2xl border border-ink-200 bg-white p-5">
              <h3 className="font-display mb-3 text-sm font-extrabold uppercase tracking-wider text-ink-700">
                Төлбөрийн баримт
              </h3>
              <ReceiptView response={ebarimt} qrImage={ebarimtQrImage} />
            </div>
          )}

          {/* Items */}
          <div className="rounded-2xl border border-ink-200 bg-white p-5">
            <h3 className="font-display mb-4 text-sm font-extrabold uppercase tracking-wider text-ink-700">
              Бараа ({order.items.length})
            </h3>
            <div className="space-y-3">
              {order.items.map((i) => (
                <div key={i.id} className="flex justify-between gap-3 border-b border-ink-100 pb-3 last:border-0 last:pb-0">
                  <div>
                    <div className="font-semibold text-ink-900">{i.product_name}</div>
                    <div className="mt-0.5 text-xs text-ink-500">
                      {formatMnt(Number(i.unit_price))} × {i.quantity}
                    </div>
                  </div>
                  <div className="font-display font-extrabold text-ink-900">
                    {formatMnt(Number(i.subtotal))}
                  </div>
                </div>
              ))}
              <div className="flex justify-between gap-3">
                <div>
                  <div className="font-semibold text-ink-900">Хүргэлт</div>
                  {shippingGross > 0 && (
                    <div className="mt-0.5 text-xs text-ink-500">НӨАТ-тай</div>
                  )}
                </div>
                <div className="font-display font-extrabold text-ink-900">
                  {shippingGross === 0 ? "Үнэгүй" : formatMnt(shippingGross)}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right */}
        <aside className="space-y-5">
          {reorderPlan && <ReorderButton plan={reorderPlan} />}

          {/* Summary */}
          <div className="rounded-2xl border border-ink-200 bg-white p-5">
            <h3 className="font-display mb-4 text-sm font-extrabold uppercase tracking-wider text-ink-700">
              Дүн
            </h3>
            {Number(order.discount) > 0 && (
              <Row label="Хямдрал" value={`−${formatMnt(Number(order.discount))}`} />
            )}
            {Number(order.voucher_amount) > 0 && (
              <Row label="Эрхийн бичиг" value={`−${formatMnt(Number(order.voucher_amount))}`} />
            )}
            <Row label="НӨАТ-гүй дүн" value={formatMntCents(net)} />
            <Row label="НӨАТ" value={formatMntCents(vat)} />
            <div className="my-2 h-px bg-ink-100" />
            <div className="flex justify-between">
              <span className="font-bold">Нийт</span>
              <span className="font-display text-lg font-black text-brand-700">
                {formatMnt(Number(order.total))}
              </span>
            </div>
          </div>

          {/* Shipping */}
          {order.address && (
            <div className="rounded-2xl border border-ink-200 bg-white p-5">
              <h3 className="font-display mb-3 text-sm font-extrabold uppercase tracking-wider text-ink-700">
                Хүргэх хаяг
              </h3>
              <div className="text-sm text-ink-700">
                <div className="font-bold text-ink-900">{order.address.label}</div>
                <div className="mt-1">
                  {[order.address.district, order.address.khoroo, order.address.detail]
                    .filter(Boolean)
                    .join(", ")}
                </div>
              </div>
            </div>
          )}

          {/* Payment */}
          <div className="rounded-2xl border border-ink-200 bg-white p-5">
            <h3 className="font-display mb-3 text-sm font-extrabold uppercase tracking-wider text-ink-700">
              Төлбөр
            </h3>
            <Row
              label="Арга"
              value={PAYMENT_METHOD_LABEL[order.payment_method ?? ""] ?? order.payment_method?.toUpperCase() ?? "—"}
            />
            <Row label="Төлөв" value={PAYMENT_STATUS_LABEL[order.payment_status] ?? order.payment_status} />
            {order.payment_method === "qpay" &&
              order.payment_status === "pending" &&
              order.status !== "cancelled" && (
                <Link
                  href={`/checkout/payment/${order.id}`}
                  className="mt-3 flex items-center justify-center rounded-[10px] bg-brand-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-brand-700"
                >
                  📱 QPay-ээр төлөх
                </Link>
              )}
            {order.payment_method === "invoice" && (
              <Link
                href={`/invoice/${order.id}`}
                className={
                  order.payment_status === "pending" && order.status !== "cancelled"
                    ? "mt-3 flex items-center justify-center rounded-[10px] bg-brand-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-brand-700"
                    : "mt-3 flex items-center justify-center rounded-[10px] border-[1.5px] border-ink-200 bg-white px-5 py-2.5 text-sm font-bold text-ink-700 transition hover:border-brand-500"
                }
              >
                🧾 Нэхэмжлэл харах
              </Link>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="mb-2 flex justify-between text-sm">
      <span className="text-ink-500">{label}</span>
      <span className="font-semibold text-ink-900">{value}</span>
    </div>
  );
}
