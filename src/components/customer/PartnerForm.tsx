"use client";

/**
 * Харилцагч дэлгүүрийн бүртгэлийн маягт (0069). Нэг удаа бөглөнө;
 * дараа нь засаж болно. Утас нь нэвтэрсэн дугаар — тусад нь асуухгүй.
 */
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { applyPartner } from "@/app/(customer)/hariltsagch/actions";

const INPUT =
  "mt-1 w-full rounded-[10px] border-[1.5px] border-ink-200 bg-white px-3.5 py-2.5 text-[15px] outline-none transition focus:border-brand-500";

export function PartnerForm({
  initial,
  phone,
  submitLabel,
}: {
  initial: { shop_name: string; address: string; tin: string; contact_name: string };
  phone: string | null;
  submitLabel: string;
}) {
  const router = useRouter();
  const [form, setForm] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();

  function set<K extends keyof typeof form>(k: K, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
    setError(null);
    setSaved(false);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const r = await applyPartner(form);
      if (r.ok) {
        setSaved(true);
        router.refresh();
      } else {
        setError(r.error);
      }
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="block text-sm font-bold text-ink-900">
        Дэлгүүрийн нэр <span className="text-brand-600">*</span>
        <input
          value={form.shop_name}
          onChange={(e) => set("shop_name", e.target.value)}
          required
          minLength={2}
          maxLength={80}
          placeholder="Жишээ нь: Наран хүнсний дэлгүүр"
          className={INPUT}
        />
      </label>
      <label className="block text-sm font-bold text-ink-900">
        Хаяг, байршил <span className="text-brand-600">*</span>
        <textarea
          value={form.address}
          onChange={(e) => set("address", e.target.value)}
          required
          minLength={5}
          maxLength={300}
          rows={2}
          placeholder="Дүүрэг, хороо, гудамж, байрны дугаар, тэмдэг"
          className={`${INPUT} resize-y`}
        />
      </label>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="block text-sm font-bold text-ink-900">
          ТТД <span className="font-normal text-ink-500">(байвал)</span>
          <input
            value={form.tin}
            onChange={(e) => set("tin", e.target.value.replace(/\D/g, "").slice(0, 7))}
            inputMode="numeric"
            placeholder="7 оронтой"
            className={INPUT}
          />
        </label>
        <label className="block text-sm font-bold text-ink-900">
          Холбогдох хүн <span className="font-normal text-ink-500">(байвал)</span>
          <input
            value={form.contact_name}
            onChange={(e) => set("contact_name", e.target.value)}
            maxLength={80}
            placeholder="Нэр"
            className={INPUT}
          />
        </label>
      </div>
      {phone && (
        <p className="text-[13px] text-ink-500">
          Утас: <strong className="text-ink-900">{phone}</strong> — нэвтэрсэн дугаар тань. Ажилтан энэ
          дугаараар холбогдоно.
        </p>
      )}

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
        disabled={pending}
        className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-brand-600 px-6 font-extrabold text-white transition hover:bg-brand-700 disabled:bg-ink-300 sm:w-auto"
      >
        {pending ? "Илгээж байна…" : submitLabel}
      </button>
    </form>
  );
}
