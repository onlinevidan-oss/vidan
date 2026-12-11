"use client";

import { useState } from "react";
import { updateCommerceSettings } from "@/app/admin/(protected)/settings/actions";
import { formatMnt } from "@/lib/utils";
import type { CommerceSettings } from "@/lib/pricing";

export function CommerceSettingsForm({
  initial,
}: {
  initial: CommerceSettings;
}) {
  const [form, setForm] = useState<CommerceSettings>(initial);
  const [status, setStatus] = useState<"idle" | "saving" | "ok" | "error">(
    "idle",
  );
  const [errorMsg, setErrorMsg] = useState("");

  function setNum(key: keyof CommerceSettings, val: string) {
    const n = Number(val.replace(/\D/g, ""));
    setForm((f) => ({ ...f, [key]: Number.isFinite(n) ? n : 0 }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("saving");
    setErrorMsg("");
    const res = await updateCommerceSettings(form);
    if (res.ok) {
      setStatus("ok");
      setTimeout(() => setStatus("idle"), 2500);
    } else {
      setErrorMsg(res.error);
      setStatus("error");
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <Field
        label="Захиалгын барааны доод дүн (₮)"
        hint="Зөвхөн барааны дүнтэй жишнэ — хүргэлт, НӨАТ ороогүй"
        value={form.min_order_amount}
        onChange={(v) => setNum("min_order_amount", v)}
      />
      {/* Хүргэлт — ширхгээр */}
      <div className="rounded-xl border-[1.5px] border-ink-200 p-4">
        <div className="mb-3 text-sm font-bold text-ink-900">
          Хүргэлтийн төлбөр (ширхгээр)
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field
            label="Босго (ширхэг)"
            hint="Хэдэн ширхэг хүртэл суурь төлбөр"
            value={form.shipping_qty_threshold}
            onChange={(v) => setNum("shipping_qty_threshold", v)}
          />
          <Field
            label={`≤ ${form.shipping_qty_threshold} ширхэг (₮)`}
            hint="Босго ба түүнээс доош"
            value={form.shipping_base}
            onChange={(v) => setNum("shipping_base", v)}
          />
          <Field
            label={`${form.shipping_qty_threshold + 1}–${form.shipping_tier2_max} ширхэг (₮)`}
            hint="2-р шат"
            value={form.shipping_over}
            onChange={(v) => setNum("shipping_over", v)}
          />
        </div>

        <div className="mt-3 border-t border-ink-200 pt-3">
          <div className="mb-2 text-xs font-bold uppercase tracking-wide text-ink-500">
            Дээд шат — {form.shipping_tier2_max} ширхэгээс дээш
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field
              label="2-р шатны дээд (ширхэг)"
              hint="Үүнээс дээш бол шатлана"
              value={form.shipping_tier2_max}
              onChange={(v) => setNum("shipping_tier2_max", v)}
            />
            <Field
              label="Алхам (ширхэг)"
              hint="Хэдэн ширхэг тутамд"
              value={form.shipping_step_qty}
              onChange={(v) => setNum("shipping_step_qty", v)}
            />
            <Field
              label="Алхам тутамд нэмэх (₮)"
              hint="Тэр бүрд нэмэгдэх"
              value={form.shipping_step_price}
              onChange={(v) => setNum("shipping_step_price", v)}
            />
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-ink-500">
            Жишээ: {form.shipping_tier2_max + 1}–
            {form.shipping_tier2_max + form.shipping_step_qty} ширхэг →{" "}
            {formatMnt(form.shipping_over + form.shipping_step_price)} ·{" "}
            {form.shipping_tier2_max + form.shipping_step_qty + 1}–
            {form.shipping_tier2_max + form.shipping_step_qty * 2} ширхэг →{" "}
            {formatMnt(form.shipping_over + form.shipping_step_price * 2)}
          </p>
        </div>
      </div>

      {/* Үнэгүй хүргэлт */}
      <div className="rounded-xl border-[1.5px] border-ink-200 p-4">
        <label className="flex cursor-pointer items-center justify-between gap-4">
          <div>
            <div className="text-sm font-bold text-ink-900">
              Үнэгүй хүргэлт
            </div>
            <div className="mt-0.5 text-xs text-ink-500">
              {form.free_shipping_enabled
                ? `${formatMnt(form.free_shipping_min)}-с дээш захиалгад хүргэлт үнэгүй`
                : "Одоогоор идэвхгүй — бүх захиалгад хүргэлтийн төлбөр авна"}
            </div>
          </div>
          <input
            type="checkbox"
            checked={form.free_shipping_enabled}
            onChange={(e) =>
              setForm((f) => ({
                ...f,
                free_shipping_enabled: e.target.checked,
              }))
            }
            className="h-5 w-5 accent-brand-600"
          />
        </label>

        {form.free_shipping_enabled && (
          <div className="mt-4">
            <Field
              label="Үнэгүй хүргэлтийн босго (₮)"
              hint="Энэ дүнгээс дээш захиалгад хүргэлт үнэгүй болно"
              value={form.free_shipping_min}
              onChange={(v) => setNum("free_shipping_min", v)}
            />
          </div>
        )}
      </div>

      {/* Урьдчилан харах */}
      <div className="rounded-xl bg-ink-100 p-4 text-[13px] leading-relaxed text-ink-700">
        <strong className="text-ink-900">Одоогийн дүрэм:</strong>{" "}
        {formatMnt(form.min_order_amount)}-с доош захиалга авахгүй · Хүргэлт:{" "}
        1–{form.shipping_qty_threshold}ш {formatMnt(form.shipping_base)} ·{" "}
        {form.shipping_qty_threshold + 1}–{form.shipping_tier2_max}ш{" "}
        {formatMnt(form.shipping_over)} · дараа нь {form.shipping_step_qty}ш тутамд +
        {formatMnt(form.shipping_step_price)}
        {form.free_shipping_enabled
          ? ` · ${formatMnt(form.free_shipping_min)}-с дээш захиалгад үнэгүй`
          : ""}
      </div>

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={status === "saving"}
          className="rounded-[10px] bg-brand-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-brand-700 disabled:bg-ink-300"
        >
          {status === "saving" ? "Хадгалж байна…" : "Хадгалах"}
        </button>
        {status === "ok" && (
          <span className="text-sm font-semibold text-[#2da764]">
            ✓ Хадгалагдлаа
          </span>
        )}
        {status === "error" && (
          <span className="text-sm font-semibold text-brand-600">
            {errorMsg}
          </span>
        )}
      </div>
    </form>
  );
}

function Field({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint: string;
  value: number;
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-[13px] font-bold text-ink-700">
        {label}
      </label>
      <input
        type="text"
        inputMode="numeric"
        value={value.toLocaleString("en-US")}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-[10px] border-[1.5px] border-ink-200 bg-white px-4 py-2.5 text-sm font-semibold outline-none transition focus:border-brand-500"
      />
      <div className="mt-1 text-xs text-ink-500">{hint}</div>
    </div>
  );
}
