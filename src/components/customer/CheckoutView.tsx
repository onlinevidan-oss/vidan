"use client";

import { useState, useTransition, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCart } from "@/stores/cart";
import { formatMnt, formatMntCents } from "@/lib/utils";
import { canMeasurePurchase } from "@/lib/analytics";
import { useCartPriceSync } from "./useCartPriceSync";
import { FreeShippingBar } from "./FreeShippingBar";
import { checkPromoCode, placeOrder } from "@/app/(customer)/checkout/actions";
import {
  freeShippingProgress,
  calculateOrderTotals,
  cardDiscount,
  vatBreakdown,
  COMMERCE_DEFAULTS,
  fruitShortfall,
  shippingUnits,
  type CommerceSettings,
} from "@/lib/pricing";
import { ADDRESS_LABELS, UB_DISTRICTS, khoroosOf } from "@/lib/ub-address";
import type { Database } from "@/lib/supabase/database.types";
import { ecommerceItems, trackEvent } from "@/lib/analytics";
import { validateInvoiceEmail, validateOrgName, validateOrgTin } from "@/lib/invoice";

type Address = Database["public"]["Tables"]["addresses"]["Row"];

/** Монголын гар утасны дугаар — 8 орон, 6–9-өөр эхэлнэ */
function isValidMnPhone(raw: string): boolean {
  return /^[6-9]\d{7}$/.test(raw.replace(/\D/g, ""));
}

/**
 * Профайлд утас янз бүрийн хэлбэрээр хадгалагдсан байдаг
 * ("97694070800", "+976 9407 0800", "94070800"). Талбарт 8 оронтой
 * дотоодын дугаар болгож оруулна — олдохгүй бол хоосон.
 */
function toLocalPhone(raw: string | null | undefined): string {
  let d = (raw ?? "").replace(/\D/g, "");
  if (d.length === 11 && d.startsWith("976")) d = d.slice(3);
  return isValidMnPhone(d) ? d : "";
}

// Төлбөрийн арга энэ хуудсанд харагдахгүй — захиалга баталгаажмагц
// QPay төлбөрийн хуудас руу шилжинэ.

export function CheckoutView({
  user,
  profile,
  addresses,
  settings = COMMERCE_DEFAULTS,
  ebarimtEnabled = false,
  isStaff = false,
  card = null,
  fruitIds = [],
  boxIds = [],
  myVouchers = [],
}: {
  user: { id: string; email: string | null };
  profile: { full_name: string | null; phone: string | null } | null;
  addresses: Address[];
  settings?: CommerceSettings;
  ebarimtEnabled?: boolean;
  /** Ажилтан доод дүнгийн хязгаарлалтад үл хамаарна */
  isStaff?: boolean;
  /** QR-аар идэвхжүүлсэн хөнгөлөлтийн карт — place_order өөрөө хасна */
  card?: { name: string; percent: number } | null;
  /** Жимсний барааны id — жимсний доод дүнд (0053) */
  fruitIds?: string[];
  /** Бүтэн хайрцгийн id — хүргэлтийн тооцоонд (0054) */
  boxIds?: string[];
  /** Хэрэглэгчид холбогдсон үлдэгдэлтэй эрхийн бичиг — нэг товчоор ашиглах (0058) */
  myVouchers?: { code: string; balance: number; kind: string }[];
}) {
  const router = useRouter();
  const items = useCart((s) => s.items);
  const subtotal = useCart((s) => s.totalAmount());
  const clearCart = useCart((s) => s.clear);
  // Үнэ сангаас шинэчлэгдэхээс өмнө захиалга илгээхгүй — дүн зөрөхөөс сэргийлнэ
  const priceSync = useCartPriceSync();

  const [addressId, setAddressId] = useState<string | "new">(
    addresses[0]?.id ?? "new",
  );
  const [newAddr, setNewAddr] = useState({
    label: "Гэр",
    district: "",
    khoroo: "",
    detail: "",
  });
  const [customLabel, setCustomLabel] = useState(false);
  // Хүргэлтийн холбоо барих утас — профайлд байвал урьдчилж бөглөнө.
  // Имэйл/Google-ээр нэвтэрсэн хэрэглэгчид энэ талбар хоосон ирнэ.
  const [phone, setPhone] = useState(() => toLocalPhone(profile?.phone));
  const [phone2, setPhone2] = useState("");
  // Промо код — сервер шалгаж хөнгөлөлтийг буцаана
  const [promoInput, setPromoInput] = useState("");
  // kind = voucher — эрхийн бичиг: хөнгөлөлт биш, үлдэгдлээс нийт дүнг хаана
  const [promo, setPromo] = useState<
    | { kind: "promo"; code: string; discount: number }
    | { kind: "voucher"; code: string; balance: number }
    | null
  >(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [promoChecking, setPromoChecking] = useState(false);
  const [notes, setNotes] = useState("");
  // Баримт — хувь хүн (B2C) / байгууллага (B2B)
  const [ebarimtType, setEbarimtType] = useState<"B2C_RECEIPT" | "B2B_RECEIPT">(
    "B2C_RECEIPT",
  );
  const [consumerNo, setConsumerNo] = useState("");
  const [customerTin, setCustomerTin] = useState("");
  // Байгууллага: QPay-ээр одоо төлөх эсвэл нэхэмжлэлээр (24 цаг) — 0052
  const [payByInvoice, setPayByInvoice] = useState(false);
  // Ажилтан: өөрсдийн хүргэлтээр хүргэх захиалга — хүргэлтгүй (0055)
  const [noShipping, setNoShipping] = useState(false);
  const [orgName, setOrgName] = useState("");
  const [invoiceEmail, setInvoiceEmail] = useState(user.email ?? "");
  const [error, setError] = useState<string | null>(null);

  // Доод талын жинхэнэ товч нүдэнд харагдаж байна уу — наалдсан мөр
  // зөвхөн харагдахгүй үед л гарна.
  //
  // ⚠️ useEffect([]) БОЛОХГҮЙ: сагс нь localStorage-оос сэргэдэг тул
  // эхний рендэрт `items` хоосон байж, компонент "Сагс хоосон" салаа
  // руу ордог — тэр үед товч оршдоггүй. Хамаарал хоосон effect дахин
  // ажиллахгүй тул observer хэзээ ч холбогдохгүй өнгөрнө.
  // ref callback нь элемент гармагц ажиллана (React 19-д цэвэрлэх
  // функц буцааж болно).
  const [ctaVisible, setCtaVisible] = useState(false);

  const ctaRef = useCallback((el: HTMLButtonElement | null) => {
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => setCtaVisible(entry.isIntersecting),
      { rootMargin: "-40px 0px -40px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const [redirecting, setRedirecting] = useState(false);
  const [pending, startTransition] = useTransition();

  // Захиалга баталгаажсаны дараа төлбөрийн хуудас руу шилжих хооронд
  // "Сагс хоосон" гэж анивчихын оронд ачааллын дэлгэц харуулна.
  if (redirecting) {
    return (
      <div className="my-16 grid grid-cols-1 place-items-center">
        <div className="rounded-2xl border-[1.5px] border-ink-200 bg-white p-12 text-center">
          <div className="mx-auto mb-5 h-10 w-10 animate-spin rounded-full border-[3px] border-ink-200 border-t-brand-600" />
          <h2 className="font-display mb-1 text-lg font-extrabold text-ink-900">
            Захиалга баталгаажлаа
          </h2>
          <p className="text-sm text-ink-500">
            Төлбөрийн хуудас руу шилжиж байна…
          </p>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="my-12 grid grid-cols-1 place-items-center">
        <div className="rounded-2xl border-[1.5px] border-dashed border-ink-200 bg-white p-10 text-center">
          <div className="mb-3 text-5xl">🛒</div>
          <h2 className="font-display mb-2 text-xl font-extrabold">Сагс хоосон байна</h2>
          <Link
            href="/products"
            className="mt-4 inline-block rounded-[10px] bg-brand-600 px-5 py-2.5 text-sm font-bold text-white"
          >
            Бараа үзэх
          </Link>
        </div>
      </div>
    );
  }

  const promoDiscount = promo?.kind === "promo" ? promo.discount : 0;
  // Картын хөнгөлөлт — place_order (card_discount_for)-тай ижил тооцоо.
  // Эрхийн бичигтэй захиалгад карт хэрэгжихгүй (0051).
  const cardOff =
    card && promo?.kind !== "voucher" ? cardDiscount(subtotal, card.percent, promoDiscount) : 0;
  const discount = promoDiscount + cardOff;
  // Бүтэн хайрцаг: эхнийх нь нэг ширхэг, бусад нь хайрцаг тутамд нэмэгдэнэ (0054)
  const ship = shippingUnits(items, new Set(boxIds));
  const calc = calculateOrderTotals(subtotal, settings, ship.count, discount, ship.extraBoxes);
  // "Хүргэлтгүй" зөвхөн ажилтанд — place_order ч мөн шалгана (0055)
  const noShip = isStaff && noShipping;
  const shipping = noShip ? 0 : calc.shipping;
  const tax = noShip ? 0 : calc.tax;
  const orderTotal = noShip ? calc.total - calc.shipping - calc.tax : calc.total;
  // Эрхийн бичиг (place_order-той ижил): үлдэгдлээс нийт дүн хүртэл
  const voucherAmount =
    promo?.kind === "voucher" ? Math.min(promo.balance, orderTotal) : 0;
  // Хэрэглэгчийн QPay-ээр төлөх дүн
  const total = orderTotal - voucherAmount;
  // Нэхэмжлэл: зөвхөн байгууллагын баримттай, төлөх дүнтэй үед (0₮ бол эрхийн бичгээр төлөгдөнө)
  const invoiceMode =
    ebarimtEnabled && ebarimtType === "B2B_RECEIPT" && payByInvoice && total > 0;
  // Хүргэлтийг НӨАТ-тай нь (7,000 + 700 = 7,700) барааны доор нэг мөрөөр
  const shippingGross = shipping + tax;
  const { net, vat } = vatBreakdown(total);
  // Ажилтан туршилтын захиалга хийхэд доод дүн саад болохгүй
  const belowGeneralMin = !isStaff && subtotal < settings.min_order_amount;
  // Жимсний дүн дангаараа доод хэмжээнд хүрэх ёстой (place_order-той ижил, 0053)
  const fruit = fruitShortfall(items, new Set(fruitIds), settings.fruit_min_order_amount, isStaff);
  const belowMinOrder = belowGeneralMin || fruit.shortfall > 0;

  async function applyPromo(code: string = promoInput) {
    setPromoError(null);
    setPromoChecking(true);
    const res = await checkPromoCode(
      items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
      code,
    );
    setPromoChecking(false);
    if (res.ok) {
      setPromo(
        res.kind === "voucher"
          ? { kind: "voucher", code: res.code, balance: res.balance }
          : { kind: "promo", code: res.code, discount: res.discount },
      );
      setPromoInput(res.code);
    } else {
      setPromo(null);
      setPromoError(res.error);
    }
  }

  function removePromo() {
    setPromo(null);
    setPromoInput("");
    setPromoError(null);
  }

  function handleSubmit() {
    setError(null);
    if (belowMinOrder) {
      setError(
        belowGeneralMin
          ? `Захиалгын барааны доод дүн ${formatMnt(settings.min_order_amount)} (хүргэлт ороогүй) — сагсандаа бараа нэмнэ үү`
          : `Жимсний захиалгын доод дүн ${formatMnt(settings.fruit_min_order_amount)} — ахиад ${formatMnt(fruit.shortfall)}-ийн жимс нэмнэ үү`,
      );
      return;
    }
    if (!isValidMnPhone(phone)) {
      setError("Холбоо барих утасны дугаараа оруулна уу (8 орон)");
      return;
    }
    if (phone2.trim() && !isValidMnPhone(phone2)) {
      setError("Нэмэлт утасны дугаар буруу байна (8 орон)");
      return;
    }
    if (addressId === "new") {
      if (!newAddr.district) {
        setError("Дүүргээ сонгоно уу");
        return;
      }
      if (!newAddr.khoroo) {
        setError("Хороогоо сонгоно уу");
        return;
      }
      if (!newAddr.detail.trim()) {
        setError("Дэлгэрэнгүй хаягаа бичнэ үү (гудамж, байр, орц, тоот)");
        return;
      }
    }
    if (ebarimtType === "B2B_RECEIPT" && customerTin.trim().length < 7) {
      setError("Байгууллагын баримтад ТТД/регистрийн дугаар (7 орон) шаардлагатай");
      return;
    }
    if (invoiceMode) {
      const bad =
        validateOrgTin(customerTin) ??
        validateOrgName(orgName) ??
        validateInvoiceEmail(invoiceEmail);
      if (bad) {
        setError(bad);
        return;
      }
    }
    const analyticsItems = ecommerceItems(items);
    trackEvent("add_shipping_info", {
      currency: "MNT",
      value: total,
      shipping_tier: "Улаанбаатар хүргэлт",
      items: analyticsItems,
    });
    trackEvent("add_payment_info", {
      currency: "MNT",
      value: total,
      payment_type: invoiceMode ? "Нэхэмжлэл" : "QPay",
      items: analyticsItems,
    });
    startTransition(async () => {
      const result = await placeOrder({
        items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
        addressId: addressId === "new" ? undefined : addressId,
        newAddress:
          addressId === "new"
            ? { ...newAddr, district: `${newAddr.district} дүүрэг` }
            : undefined,
        paymentMethod: invoiceMode ? "invoice" : "qpay",
        invoiceOrgName: invoiceMode ? orgName : undefined,
        invoiceEmail: invoiceMode ? invoiceEmail : undefined,
        contactPhone: phone,
        contactPhone2: phone2,
        promoCode: promo?.code,
        driverNotes: notes,
        noShipping: noShip,
        ebarimtType,
        ebarimtConsumerNo: consumerNo,
        ebarimtCustomerTin: customerTin,
        // Сервер талаас GA4-д худалдан авалт илгээж болох эсэх
        analyticsConsent: canMeasurePurchase(),
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      // Эхлээд ачааллын дэлгэц рүү шилжүүлж, дараа нь сагс хоослоно —
      // ингэснээр "Сагс хоосон" төлөв огт харагдахгүй.
      setRedirecting(true);
      clearCart();
      router.push(
        invoiceMode ? `/invoice/${result.orderId}` : `/checkout/payment/${result.orderId}`,
      );
    });
  }

  return (
    <div className="my-6">
      <nav className="mb-2 flex items-center gap-2 text-xs text-ink-500">
        <Link href="/" className="hover:text-brand-700">Нүүр</Link>
        <span>/</span>
        <Link href="/cart" className="hover:text-brand-700">Сагс</Link>
        <span>/</span>
        <span className="text-ink-700">Захиалга өгөх</span>
      </nav>
      <h1 className="mb-6 font-display text-3xl md:text-[34px] font-black tracking-tight text-ink-900">
        Захиалга өгөх
      </h1>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_380px]">
        {/* Left */}
        <div className="space-y-5">
          {/* Customer info */}
          <Section title="1. Хэрэглэгч">
            <Info label="Нэр" value={profile?.full_name || "—"} />

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <PhoneField
                label="Холбоо барих утас"
                required
                value={phone}
                onChange={setPhone}
              />
              <PhoneField
                label="Нэмэлт утас"
                value={phone2}
                onChange={setPhone2}
                hint="Заавал биш"
              />
            </div>
            <p className="mt-2 text-xs text-ink-500">
              Хүргэлтийн жолооч энэ дугаараар холбогдоно.
            </p>
          </Section>

          {/* Address */}
          <Section title="2. Хүргэх хаяг">
            <div className="space-y-2">
              {addresses.map((a) => (
                <label
                  key={a.id}
                  className={
                    addressId === a.id
                      ? "flex cursor-pointer items-start gap-3 rounded-xl border-[1.5px] border-brand-600 bg-brand-50 p-3.5"
                      : "flex cursor-pointer items-start gap-3 rounded-xl border-[1.5px] border-ink-200 bg-white p-3.5 hover:border-brand-200"
                  }
                >
                  <input
                    type="radio"
                    name="addr"
                    checked={addressId === a.id}
                    onChange={() => setAddressId(a.id)}
                    className="mt-1 accent-brand-600"
                  />
                  <div className="flex-1">
                    <div className="font-bold text-ink-900">
                      {a.label}{" "}
                      {a.is_default && (
                        <span className="ml-1 rounded bg-lime-500 px-1.5 py-0.5 text-[10px] font-extrabold text-ink-900">
                          ҮНДСЭН
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-xs text-ink-700">
                      {[a.district, a.khoroo, a.detail].filter(Boolean).join(", ")}
                    </div>
                  </div>
                </label>
              ))}
              <label
                className={
                  addressId === "new"
                    ? "flex cursor-pointer items-start gap-3 rounded-xl border-[1.5px] border-brand-600 bg-brand-50 p-3.5"
                    : "flex cursor-pointer items-start gap-3 rounded-xl border-[1.5px] border-dashed border-ink-200 bg-white p-3.5 hover:border-brand-200"
                }
              >
                <input
                  type="radio"
                  name="addr"
                  checked={addressId === "new"}
                  onChange={() => setAddressId("new")}
                  className="mt-1 accent-brand-600"
                />
                <div className="flex-1">
                  <div className="font-bold text-ink-900">＋ Шинэ хаяг нэмэх</div>
                </div>
              </label>

              {addressId === "new" && (
                <div className="space-y-3 rounded-xl border border-ink-200 bg-cream p-4">
                  {/* Тэмдэглэгээ — Гэр / Ажил / Өөр */}
                  <div>
                    <div className="mb-1.5 text-[13px] font-bold text-ink-700">
                      Тэмдэглэгээ
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {ADDRESS_LABELS.map((l) => (
                        <button
                          key={l}
                          type="button"
                          onClick={() => {
                            setCustomLabel(false);
                            setNewAddr({ ...newAddr, label: l });
                          }}
                          className={
                            !customLabel && newAddr.label === l
                              ? "rounded-full border-[1.5px] border-brand-600 bg-brand-50 px-4 py-1.5 text-[13px] font-bold text-brand-700"
                              : "rounded-full border-[1.5px] border-ink-200 bg-white px-4 py-1.5 text-[13px] font-semibold text-ink-700 transition hover:border-brand-200"
                          }
                        >
                          {l}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          setCustomLabel(true);
                          setNewAddr({ ...newAddr, label: "" });
                        }}
                        className={
                          customLabel
                            ? "rounded-full border-[1.5px] border-brand-600 bg-brand-50 px-4 py-1.5 text-[13px] font-bold text-brand-700"
                            : "rounded-full border-[1.5px] border-ink-200 bg-white px-4 py-1.5 text-[13px] font-semibold text-ink-700 transition hover:border-brand-200"
                        }
                      >
                        Бусад
                      </button>
                    </div>
                    {customLabel && (
                      <input
                        type="text"
                        value={newAddr.label}
                        onChange={(e) =>
                          setNewAddr({ ...newAddr, label: e.target.value })
                        }
                        placeholder=""
                        autoFocus
                        className="mt-2 w-full rounded-[10px] border-[1.5px] border-ink-200 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-brand-500"
                      />
                    )}
                  </div>

                  {/* Дүүрэг + Хороо — сонголт */}
                  <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                    <div>
                      <div className="mb-1.5 text-[13px] font-bold text-ink-700">
                        Дүүрэг
                      </div>
                      <select
                        value={newAddr.district}
                        onChange={(e) =>
                          setNewAddr({
                            ...newAddr,
                            district: e.target.value,
                            khoroo: "",
                          })
                        }
                        className="w-full cursor-pointer rounded-[10px] border-[1.5px] border-ink-200 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-brand-500"
                      >
                        <option value="" disabled>
                          Дүүрэг сонгох
                        </option>
                        {UB_DISTRICTS.map((d) => (
                          <option key={d.name} value={d.name}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <div className="mb-1.5 text-[13px] font-bold text-ink-700">
                        Хороо
                      </div>
                      <select
                        value={newAddr.khoroo}
                        onChange={(e) =>
                          setNewAddr({ ...newAddr, khoroo: e.target.value })
                        }
                        disabled={!newAddr.district}
                        className="w-full cursor-pointer rounded-[10px] border-[1.5px] border-ink-200 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-brand-500 disabled:cursor-not-allowed disabled:bg-ink-100 disabled:text-ink-500"
                      >
                        <option value="" disabled>
                          {newAddr.district ? "Хороо сонгох" : "Эхлээд дүүрэг сонгоно"}
                        </option>
                        {khoroosOf(newAddr.district).map((k) => (
                          <option key={k} value={k}>
                            {k}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <Field label="Дэлгэрэнгүй (заавал)" value={newAddr.detail}
                    onChange={(v) => setNewAddr({ ...newAddr, detail: v })}
                    placeholder="Гудамж, байр, орц, тоот" required />
                </div>
              )}
            </div>
          </Section>

          {/* Notes — хаягийн шууд доор */}
          {/* ============ ПРОМО КОД ============ */}
          <Section
            title="3. Промо код"
            collapsible
            badge={promo ? `🎟 ${promo.code}` : null}
          >
            {promo ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-[1.5px] border-lime-300 bg-lime-50 px-4 py-3.5">
                <div>
                  <div className="font-display text-base font-extrabold text-lime-700">
                    🎟 {promo.code}
                  </div>
                  <div className="mt-0.5 text-sm font-semibold text-ink-900">
                    {promo.kind === "voucher"
                      ? `Эрхийн бичиг: үлдэгдэл ${formatMnt(promo.balance)}, энэ захиалгад ${formatMnt(voucherAmount)}`
                      : `${formatMnt(promo.discount)} хөнгөлөлт хэрэгжлээ`}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={removePromo}
                  className="rounded-lg border-[1.5px] border-ink-200 bg-white px-4 py-2 text-sm font-bold text-ink-700 transition hover:border-brand-500 hover:text-brand-700"
                >
                  Хасах
                </button>
              </div>
            ) : (
              <div>
                <p className="mb-2.5 text-sm text-ink-700">
                  Промо код эсвэл эрхийн бичгийн код байвал энд оруулаад{" "}
                  <strong className="text-ink-900">Ашиглах</strong> дарна уу.
                </p>
                <div className="flex gap-2">
                  <input
                    value={promoInput}
                    onChange={(e) => {
                      setPromoInput(e.target.value.toUpperCase());
                      setPromoError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void applyPromo();
                      }
                    }}
                    placeholder="ЖИШЭЭ: NEW10"
                    autoComplete="off"
                    aria-label="Промо код"
                    className="min-w-0 flex-1 rounded-xl border-[1.5px] border-ink-200 bg-cream px-4 py-3 text-base font-bold uppercase tracking-wider outline-none transition focus:border-brand-500 focus:bg-white focus:shadow-[0_0_0_3px_var(--color-brand-100)]"
                  />
                  <button
                    type="button"
                    onClick={() => void applyPromo()}
                    disabled={promoChecking || !promoInput.trim()}
                    className="shrink-0 rounded-xl bg-ink-900 px-6 py-3 text-sm font-bold text-white transition hover:bg-brand-600 disabled:bg-ink-300"
                  >
                    {promoChecking ? "Шалгаж байна…" : "Ашиглах"}
                  </button>
                </div>
                {promoError && (
                  <p className="mt-2 text-sm font-semibold text-brand-700">
                    ⚠️ {promoError}
                  </p>
                )}
                {myVouchers.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {myVouchers.map((v) => (
                      <div
                        key={v.code}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-[1.5px] border-dashed border-lime-300 bg-lime-50 px-3.5 py-2.5"
                      >
                        <div className="text-sm text-ink-900">
                          🎁 <strong>{formatMnt(v.balance)}</strong>-ийн{" "}
                          {v.kind === "fifth_order"
                            ? "бэлэг (5 дахь захиалга)"
                            : v.kind === "referral"
                              ? "бэлэг (найз урьсан)"
                              : "эрх"}
                          <span className="ml-1.5 font-mono text-xs text-ink-500">{v.code}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setPromoInput(v.code);
                            void applyPromo(v.code);
                          }}
                          disabled={promoChecking}
                          className="shrink-0 rounded-lg bg-lime-700 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-ink-900 disabled:bg-ink-300"
                        >
                          Ашиглах
                        </button>
                      </div>
                    ))}
                    {card && (
                      <p className="text-[11px] text-ink-500">
                        Эрх ашиглавал {card.percent}%-ийн картын хөнгөлөлт энэ захиалгад хэрэгжихгүй.
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </Section>

          <Section
            title="4. Жолоочид заавар"
            collapsible
            badge={notes.trim() ? "бичсэн" : null}
          >
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Жнь: Орцны код 1234, 2-р давхар"
              className="min-h-[80px] w-full resize-y rounded-xl border-[1.5px] border-ink-200 bg-white p-3 text-sm outline-none transition focus:border-brand-500 focus:shadow-[0_0_0_3px_var(--color-brand-100)]"
            />
          </Section>

          {/* Баримт — хувь хүн / байгууллага (e-barimt холбогдсон үед л) */}
          {ebarimtEnabled && (
          <Section
            title="5. Төлбөрийн баримт"
            collapsible
            badge={ebarimtType === "B2B_RECEIPT" ? "Байгууллага" : "Хувь хүн"}
          >
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setEbarimtType("B2C_RECEIPT")}
                className={
                  ebarimtType === "B2C_RECEIPT"
                    ? "rounded-xl border-[1.5px] border-brand-600 bg-brand-50 p-3.5 text-left"
                    : "rounded-xl border-[1.5px] border-ink-200 bg-white p-3.5 text-left transition hover:border-brand-200"
                }
              >
                <div className="font-bold text-ink-900">Хувь хүн</div>
                <div className="mt-0.5 text-xs text-ink-500">
                  Сугалаатай баримт
                </div>
              </button>
              <button
                type="button"
                onClick={() => setEbarimtType("B2B_RECEIPT")}
                className={
                  ebarimtType === "B2B_RECEIPT"
                    ? "rounded-xl border-[1.5px] border-brand-600 bg-brand-50 p-3.5 text-left"
                    : "rounded-xl border-[1.5px] border-ink-200 bg-white p-3.5 text-left transition hover:border-brand-200"
                }
              >
                <div className="font-bold text-ink-900">Байгууллага</div>
                <div className="mt-0.5 text-xs text-ink-500">
                  НӨАТ суутгуулах
                </div>
              </button>
            </div>

            {ebarimtType === "B2C_RECEIPT" ? (
              <div className="mt-3">
                <Field
                  label="Иргэний ebarimt дугаар (заавал биш)"
                  value={consumerNo}
                  onChange={(v) => setConsumerNo(v.replace(/\D/g, ""))}
                  placeholder="Жнь: 10038071"
                />
                <p className="mt-1.5 text-[11px] text-ink-500">
                  Оруулбал сугалаа таны e-barimt бүртгэлд шууд орно.
                </p>
              </div>
            ) : (
              <div className="mt-3">
                <Field
                  label="Байгууллагын ТТД / регистр"
                  value={customerTin}
                  onChange={(v) => setCustomerTin(v.replace(/\D/g, ""))}
                  placeholder="Жнь: 3790084"
                  required
                />
                <p className="mt-1.5 text-[11px] text-ink-500">
                  Байгууллагын НӨАТ суутгах баримт үүснэ.
                </p>

                <div className="mt-4 text-xs font-bold text-ink-700">Төлөх арга</div>
                <div className="mt-1.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setPayByInvoice(false)}
                    className={
                      !payByInvoice
                        ? "rounded-xl border-[1.5px] border-brand-600 bg-brand-50 p-3.5 text-left"
                        : "rounded-xl border-[1.5px] border-ink-200 bg-white p-3.5 text-left transition hover:border-brand-200"
                    }
                  >
                    <div className="font-bold text-ink-900">QPay-ээр одоо төлөх</div>
                    <div className="mt-0.5 text-xs text-ink-500">Банкны апп, QR</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayByInvoice(true)}
                    className={
                      payByInvoice
                        ? "rounded-xl border-[1.5px] border-brand-600 bg-brand-50 p-3.5 text-left"
                        : "rounded-xl border-[1.5px] border-ink-200 bg-white p-3.5 text-left transition hover:border-brand-200"
                    }
                  >
                    <div className="font-bold text-ink-900">Нэхэмжлэлээр төлөх</div>
                    <div className="mt-0.5 text-xs text-ink-500">Данс эсвэл QR, 24 цагийн дотор</div>
                  </button>
                </div>

                {payByInvoice && (
                  <div className="mt-3">
                    <Field
                      label="Байгууллагын нэр"
                      value={orgName}
                      onChange={(v) => setOrgName(v.slice(0, 200))}
                      placeholder="Жнь: Сэнтрал фүүдс ХХК"
                      required
                    />
                    <div className="mt-3">
                      <Field
                        label="Нэхэмжлэл хүлээн авах имэйл"
                        value={invoiceEmail}
                        onChange={(v) => setInvoiceEmail(v.slice(0, 254).trim())}
                        placeholder="Жнь: nyagtlan@company.mn"
                        type="email"
                        required
                      />
                      <p className="mt-1 text-[11px] text-ink-500">
                        Захиалга хийгдмэгц нэхэмжлэх энэ хаяг руу автоматаар очно.
                      </p>
                    </div>
                    <p className="mt-2 rounded-lg bg-[#fff3d6] p-2.5 text-[11px] font-semibold text-[#9a6200]">
                      Захиалга шивсний дараа та 24 цагийн дотор төлбөрөө баталгаажуулна уу.
                      Баталгаажуулаагүй тохиолдолд захиалга цуцлагдахыг анхаарна уу.
                    </p>
                  </div>
                )}
              </div>
            )}
          </Section>
          )}
        </div>

        {/* Summary */}
        <aside>
          <div className="sticky top-24 rounded-2xl border border-ink-200 bg-white p-5">
            <h3 className="font-display mb-4 text-base font-extrabold text-ink-900">
              Захиалгын хураангуй
            </h3>
            <div className="mb-4 max-h-[200px] space-y-2 overflow-y-auto">
              {items.map((i) => (
                <div key={i.productId} className="flex justify-between gap-2 text-xs">
                  <span className="truncate text-ink-700">
                    {i.name} × {i.quantity}
                  </span>
                  <span className="shrink-0 font-bold text-ink-900">
                    {formatMnt(i.price * i.quantity)}
                  </span>
                </div>
              ))}
              <div className="flex justify-between gap-2 text-xs">
                <span className="truncate text-ink-700">Хүргэлт</span>
                <span className="shrink-0 font-bold text-ink-900">
                  {noShip ? "Хүргэлтгүй" : shippingGross === 0 ? "Үнэгүй" : formatMnt(shippingGross)}
                </span>
              </div>
            </div>
            {/* Хөнгөлөлтийн (промо, карт) дараах барааны дүнгээр — calc-тай ижил */}
            {!noShip && <FreeShippingBar progress={freeShippingProgress(subtotal - calc.discount, settings)} />}
            {isStaff && (
              <label className="mb-3 flex cursor-pointer items-start gap-2.5 rounded-xl border border-dashed border-ink-300 bg-cream-100 p-3 text-xs text-ink-700">
                <input
                  type="checkbox"
                  checked={noShipping}
                  onChange={(e) => setNoShipping(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-brand-600"
                />
                <span>
                  <b className="text-ink-900">Хүргэлтгүй</b> — өөрсдийн хүргэлтээр хүргэнэ.
                  <span className="block text-[11px] text-ink-500">Зөвхөн ажилтанд харагдана.</span>
                </span>
              </label>
            )}
            <div className="my-3 h-px bg-ink-100" />
            {promoDiscount > 0 && (
              <Row
                label={`Хөнгөлөлт (${promo?.code})`}
                value={`−${formatMnt(promoDiscount)}`}
                accent="success"
              />
            )}
            {cardOff > 0 && (
              <Row
                label={`Картын хөнгөлөлт (${card?.percent}%)`}
                value={`−${formatMnt(cardOff)}`}
                accent="success"
              />
            )}
            {voucherAmount > 0 && (
              <Row
                label={`Эрхийн бичиг (${promo?.code})`}
                value={`−${formatMnt(voucherAmount)}`}
                accent="success"
              />
            )}
            <Row label="НӨАТ-гүй дүн" value={formatMntCents(net)} />
            <Row label="НӨАТ" value={formatMntCents(vat)} />
            <div className="my-3 h-px bg-ink-100" />
            <div className="mb-5 flex items-baseline justify-between">
              <div className="text-sm font-bold text-ink-900">Нийт</div>
              <div className="font-display text-2xl font-black text-brand-700">
                {formatMnt(total)}
              </div>
            </div>

            {priceSync.changed > 0 && (
              <div className="mb-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-ink-700">
                Зарим барааны үнэ өөрчлөгдсөн тул одоогийн үнээр шинэчиллээ.
              </div>
            )}

            {error && (
              <div className="mb-3 rounded-lg border border-brand-200 bg-brand-50 p-3 text-xs font-semibold text-brand-700">
                ⚠️ {error}
              </div>
            )}

            {!belowGeneralMin && fruit.shortfall > 0 && (
              <div className="mb-3 rounded-xl bg-[#fff3d6] p-3 text-center text-[13px] text-[#7a4d00]">
                🍎 Жимсний захиалгын доод дүн{" "}
                <strong>{formatMnt(settings.fruit_min_order_amount)}</strong>. Ахиад{" "}
                <strong>{formatMnt(fruit.shortfall)}</strong>-ийн жимс нэмнэ үү.
                <Link href="/brands/vidan-fruit" className="mt-1 block font-bold underline">
                  Жимс үзэх →
                </Link>
              </div>
            )}
            <button
              ref={ctaRef}
              onClick={handleSubmit}
              disabled={pending || belowMinOrder || !priceSync.ready}
              className="flex w-full items-center justify-center gap-2 rounded-[12px] bg-brand-600 py-4 text-base font-extrabold text-white shadow-[0_6px_16px_rgba(215,35,39,0.3)] transition hover:-translate-y-0.5 hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-ink-300 disabled:shadow-none"
            >
              {pending ? "Захиалга үүсгэж байна…" : `✓ Захиалга баталгаажуулах (${formatMnt(total)})`}
            </button>
            <p className="mt-2.5 text-center text-[11px] text-ink-500">
              {total === 0
                ? "Эрхийн бичгээр бүрэн төлөгдөнө — QPay төлбөр шаардлагагүй"
                : invoiceMode
                  ? "Баталгаажуулсны дараа нэхэмжлэл гарна — 24 цагийн дотор төлнө"
                  : "Баталгаажуулсны дараа QPay төлбөрийн хуудас руу шилжинэ"}
            </p>
            <Link
              href="/cart"
              className="mt-2 block text-center text-xs font-bold text-ink-500 hover:text-brand-700 hover:underline"
            >
              ← Сагс руу буцах
            </Link>
          </div>
        </aside>
      </div>

      {/* ===== Гар утасны наалдсан мөр =====
          Хуудас 3.5 дэлгэц өндөр, жинхэнэ товч 2 дэлгэцийн доор байсан.
          Трафикийн 90% нь гар утас тул нийт дүн, товч хоёр байнга
          нүдний өмнө байх ёстой. Доод талын товч харагдах үед энэ
          нуугдана — хоёр товч зэрэг харагдвал андуурна. */}
      <div
        className={`fixed inset-x-0 bottom-0 z-40 border-t border-ink-200 bg-white/95 p-3 backdrop-blur transition-transform lg:hidden ${
          ctaVisible ? "translate-y-full" : "translate-y-0"
        }`}
      >
        <div className="flex items-center gap-3">
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-ink-500">
              Нийт
            </div>
            <div className="font-display truncate text-lg font-black text-brand-700">
              {formatMnt(total)}
            </div>
          </div>
          <button
            onClick={handleSubmit}
            disabled={pending || belowMinOrder || !priceSync.ready}
            className="flex-1 rounded-[12px] bg-brand-600 py-3.5 text-[15px] font-extrabold text-white transition active:scale-[0.98] disabled:bg-ink-300"
          >
            {pending
              ? "Үүсгэж байна…"
              : belowMinOrder
                ? "Дүн хүрэхгүй байна"
                : "Захиалга баталгаажуулах"}
          </button>
        </div>
      </div>
      {/* Наалдсан мөр агуулгыг халхлахгүй байх зай */}
      <div className="h-20 lg:hidden" aria-hidden />
    </div>
  );
}

/**
 * `collapsible` — заавал биш хэсгүүдэд. Гар утсанд хуудас 3.5 дэлгэц
 * өндөр байсан ба "Захиалга баталгаажуулах" товч 2 дэлгэцийн доор
 * байв. Промо код, жолоочийн заавар зэрэг заавал биш хэсгүүд
 * худалдан авагчийн замыг хаах ёсгүй — ялангуяа промо код нь
 * "код хайж олъё" гээд гарч явахад хүргэдэг.
 *
 * `badge` — хаалттай байхад ямар утга сонгогдсоныг харуулна
 * (жнь. хэрэглэсэн промо код), тэгвэл нээлгүйгээр шалгаж болно.
 */
function Section({
  title,
  children,
  collapsible,
  badge,
}: {
  title: string;
  children: React.ReactNode;
  collapsible?: boolean;
  badge?: string | null;
}) {
  if (collapsible) {
    return (
      <details className="group rounded-2xl border border-ink-200 bg-white [&[open]]:pb-5">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-5">
          <span className="font-display text-sm font-extrabold uppercase tracking-wider text-ink-700">
            {title}
          </span>
          <span className="flex items-center gap-2">
            {badge && (
              <span className="rounded-full bg-lime-100 px-2.5 py-1 text-[11px] font-bold text-lime-700">
                {badge}
              </span>
            )}
            <span className="text-ink-400 transition group-open:rotate-180">▾</span>
          </span>
        </summary>
        <div className="px-5">{children}</div>
      </details>
    );
  }

  return (
    <div className="rounded-2xl border border-ink-200 bg-white p-5">
      <h3 className="font-display mb-3.5 text-sm font-extrabold uppercase tracking-wider text-ink-700">
        {title}
      </h3>
      {children}
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[11px] font-bold uppercase tracking-wider text-ink-500">
        {label}
      </div>
      <div className="text-sm font-semibold text-ink-900">{value}</div>
    </div>
  );
}

function Field({
  label, value, onChange, placeholder, required, type = "text",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  required?: boolean;
  type?: "text" | "email";
}) {
  return (
    <label className="block">
      <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-ink-500">
        {label} {required && <span className="text-brand-600">*</span>}
      </div>
      <input
        type={type}
        inputMode={type === "email" ? "email" : undefined}
        autoComplete={type === "email" ? "email" : undefined}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border-[1.5px] border-ink-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-brand-500"
      />
    </label>
  );
}

function PhoneField({
  label, value, onChange, required, hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
  hint?: string;
}) {
  return (
    <label className="block">
      <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-ink-500">
        {label} {required && <span className="text-brand-600">*</span>}
        {hint && <span className="ml-1 font-medium normal-case">({hint})</span>}
      </div>
      <div className="flex items-center rounded-lg border-[1.5px] border-ink-200 bg-white transition focus-within:border-brand-500">
        <span className="pl-3 pr-1 text-sm font-semibold text-ink-500">+976</span>
        <input
          type="tel"
          inputMode="numeric"
          maxLength={8}
          value={value}
          placeholder="9999 9999"
          onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 8))}
          className="w-full rounded-r-lg bg-transparent px-2 py-2 text-sm outline-none"
        />
      </div>
    </label>
  );
}

function Row({
  label, value, accent, muted,
}: {
  label: string;
  value: string;
  accent?: "success";
  /** Нийт дүнд БАГТСАН мөр — нэмэгддэггүй гэдгийг сулруулж харуулна */
  muted?: boolean;
}) {
  return (
    <div className="mb-2 flex justify-between text-sm">
      <span className={muted ? "text-ink-400" : "text-ink-500"}>{label}</span>
      <span
        className={
          accent === "success"
            ? "font-semibold text-[#2da764]"
            : muted
              ? "text-ink-500"
              : "font-semibold text-ink-900"
        }
      >
        {value}
      </span>
    </div>
  );
}
