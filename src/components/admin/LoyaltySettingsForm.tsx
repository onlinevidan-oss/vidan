"use client";

/**
 * Урамшууллын хөтөлбөр — админ (0058, 0059).
 *
 * 5 дахь захиалгын бэлэг ба Найзаа урих: асаах/унтраах, бэлгийн дүн,
 * хязгаар. Хугацаа нь зөвхөн харагдана. Эрхийг DB автоматаар олгоно.
 */

import { useState, useTransition } from "react";
import { updateLoyaltySettings } from "@/app/admin/(protected)/settings/actions";
import { ubDateKey } from "@/lib/datetime";
import type { LoyaltyAdminData } from "@/lib/queries/settings";
import type { LoyaltyEdit, LoyaltyProgram, LoyaltyProgramKey } from "@/lib/loyalty";

const PROGRAMS: { key: LoyaltyProgramKey; title: string; desc: string; limitLabel: string }[] = [
  {
    key: "fifth_order",
    title: "🎁 5 дахь захиалгын бэлэг",
    desc: "Хэрэглэгчийн 5 дахь төлөгдсөн захиалгад дараагийн захиалгад ашиглах эрх автоматаар олгоно",
    limitLabel: "Хэдэн хүнд",
  },
  {
    key: "referral",
    title: "👋 Найзаа урих",
    desc: "Уригдсан найз анхны захиалгаа төлөхөд урьсан хүнд эрх автоматаар олгоно",
    limitLabel: "Хэдэн бэлэг",
  },
];

/** "2027-05-31T23:59:59+08:00" → "2027.05.31" (УБ өдөр) */
function ubDots(iso: string, minusMs = 0): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "—";
  return ubDateKey(new Date(t - minusMs)).replaceAll("-", ".");
}

export function LoyaltySettingsForm({ data }: { data: LoyaltyAdminData }) {
  const [form, setForm] = useState<Record<LoyaltyProgramKey, LoyaltyEdit>>(() => ({
    fifth_order: pickEdit(data.settings.fifth_order),
    referral: pickEdit(data.settings.referral),
  }));
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const anyReady = data.ready.fifth_order || data.ready.referral;

  function set(key: LoyaltyProgramKey, patch: Partial<LoyaltyEdit>) {
    setForm((f) => ({ ...f, [key]: { ...f[key], ...patch } }));
    setSaved(false);
    setError(null);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaved(false);
    setError(null);
    const edits: Partial<Record<LoyaltyProgramKey, LoyaltyEdit>> = {};
    for (const p of PROGRAMS) if (data.ready[p.key]) edits[p.key] = form[p.key];
    startTransition(async () => {
      const res = await updateLoyaltySettings(edits);
      if (res.ok) setSaved(true);
      else setError(res.error);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {PROGRAMS.map((p) => {
        const ready = data.ready[p.key];
        const v = form[p.key];
        const s = data.settings[p.key];
        return (
          <div
            key={p.key}
            className={`rounded-xl border-[1.5px] p-4 transition ${
              ready && v.enabled ? "border-ink-200 bg-white" : "border-ink-200 bg-ink-100"
            }`}
          >
            <label className={`flex items-start gap-3 ${ready ? "cursor-pointer" : "cursor-not-allowed"}`}>
              <input
                type="checkbox"
                checked={ready && v.enabled}
                disabled={!ready}
                onChange={(e) => set(p.key, { enabled: e.target.checked })}
                className="mt-0.5 h-4 w-4 accent-brand-600"
              />
              <span>
                <span className="block text-sm font-bold text-ink-900">{p.title}</span>
                <span className="block text-xs text-ink-500">{p.desc}</span>
              </span>
            </label>

            {ready ? (
              <>
                <div className="mt-3.5 grid grid-cols-2 gap-3">
                  <label className="block text-xs text-ink-700">
                    Бэлгийн дүн (₮)
                    <input
                      type="number"
                      inputMode="numeric"
                      min={100}
                      step={100}
                      value={v.amount}
                      onChange={(e) => set(p.key, { amount: Number(e.target.value) })}
                      className="mt-1 w-full rounded-[8px] border-[1.5px] border-ink-200 bg-white px-3 py-2 text-sm font-bold outline-none transition focus:border-brand-500"
                    />
                  </label>
                  <label className="block text-xs text-ink-700">
                    {p.limitLabel}
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      step={1}
                      value={v.limit}
                      onChange={(e) => set(p.key, { limit: Number(e.target.value) })}
                      className="mt-1 w-full rounded-[8px] border-[1.5px] border-ink-200 bg-white px-3 py-2 text-sm font-bold outline-none transition focus:border-brand-500"
                    />
                  </label>
                </div>
                <div className="mt-2.5 text-[11px] leading-relaxed text-ink-500">
                  Хугацаа: <b className="text-ink-900">{periodText(s)}</b>
                  {" · "}Эрх хүчинтэй: <b className="text-ink-900">{ubDots(s.voucher_ends_at)} хүртэл</b>
                  {" · "}Олгосон:{" "}
                  <b className="text-ink-900">
                    {data.issued[p.key]} / {s.limit}
                  </b>
                </div>
              </>
            ) : (
              <div className="mt-2.5 text-[11px] text-ink-500">
                Санд оруулсны дараа асаах боломжтой болно
              </div>
            )}
          </div>
        );
      })}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          ⚠️ {error}
        </div>
      )}
      {saved && !pending && (
        <div className="rounded-xl border border-lime-300 bg-lime-50 px-4 py-3 text-sm font-semibold text-lime-700">
          ✓ Хадгалагдлаа
        </div>
      )}

      <button
        type="submit"
        disabled={pending || !anyReady}
        className="rounded-[10px] bg-brand-600 px-6 py-2.5 text-sm font-bold text-white transition hover:bg-brand-700 disabled:bg-ink-300"
      >
        {pending ? "Хадгалж байна…" : "Хадгалах"}
      </button>
    </form>
  );
}

function pickEdit(p: LoyaltyProgram): LoyaltyEdit {
  return { enabled: p.enabled, amount: p.amount, limit: p.limit };
}

/** ends_at нь дуусах агшин (оруулахгүй) тул өмнөх өдрийг харуулна */
function periodText(p: LoyaltyProgram): string {
  return `${ubDots(p.starts_at)} – ${ubDots(p.ends_at, 1)}`;
}
