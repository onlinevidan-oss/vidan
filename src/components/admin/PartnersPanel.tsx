"use client";

/**
 * Админы "Харилцагч" хуудасны товчнууд (0069): хүсэлт батлах, утсаар нэмэх,
 * сарын урамшуулал олгосон гэж тэмдэглэх, ажилтны тэмдэглэл.
 */
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  addPartnerByPhone,
  markPartnerReward,
  savePartnerNote,
  setPartnerStatus,
  undoPartnerReward,
} from "@/app/admin/(protected)/partners/actions";
import type { PartnerStatus } from "@/lib/partner";

function useAction() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  function run(fn: () => Promise<{ ok: true } | { ok: false; error: string }>, after?: () => void) {
    setError(null);
    start(async () => {
      const r = await fn();
      if (r.ok) {
        after?.();
        router.refresh();
      } else setError(r.error);
    });
  }
  return { pending, error, run };
}

const BTN =
  "inline-flex min-h-9 items-center justify-center rounded-lg px-3.5 text-[13px] font-bold transition disabled:opacity-50";

export function PartnerStatusButtons({
  userId,
  status,
  shopName,
}: {
  userId: string;
  status: PartnerStatus;
  shopName: string;
}) {
  const { pending, error, run } = useAction();
  return (
    <div className="flex flex-wrap items-center gap-2">
      {status !== "approved" && (
        <button
          type="button"
          disabled={pending}
          onClick={() => run(() => setPartnerStatus(userId, "approved"))}
          className={`${BTN} bg-lime-600 text-white hover:bg-lime-700`}
        >
          ✓ Батлах
        </button>
      )}
      {status === "pending" && (
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (confirm(`«${shopName}»-ийн хүсэлтийг татгалзах уу?`)) run(() => setPartnerStatus(userId, "rejected"));
          }}
          className={`${BTN} border border-ink-200 bg-white text-ink-700 hover:border-ink-400`}
        >
          Татгалзах
        </button>
      )}
      {status === "approved" && (
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (confirm(`«${shopName}»-ийг харилцагчаас хасах уу? Захиалгад нь 🏪 тэмдэг харагдахаа болино.`))
              run(() => setPartnerStatus(userId, "rejected"));
          }}
          className="text-[12px] font-semibold text-ink-400 hover:text-red-600"
        >
          Хасах
        </button>
      )}
      {error && <span className="text-xs font-semibold text-red-600">{error}</span>}
    </div>
  );
}

export function PartnerRewardButton({
  userId,
  month,
  step,
  reward,
  given,
}: {
  userId: string;
  month: string;
  step: number;
  reward: string;
  given: { at: string } | null;
}) {
  const { pending, error, run } = useAction();
  if (given) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-lime-100 px-2.5 py-0.5 text-xs font-bold text-lime-700">
          ✓ Олгосон {given.at}
        </span>
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (confirm("Олгосон тэмдэглэлийг буцаах уу?")) run(() => undoPartnerReward(userId, month));
          }}
          className="text-[11px] font-semibold text-ink-400 hover:text-red-600"
        >
          буцаах
        </button>
        {error && <span className="text-xs font-semibold text-red-600">{error}</span>}
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => run(() => markPartnerReward({ userId, month, step, reward }))}
        className={`${BTN} bg-brand-600 text-white hover:bg-brand-700`}
      >
        🎁 Олгосон гэж тэмдэглэх
      </button>
      {error && <span className="text-xs font-semibold text-red-600">{error}</span>}
    </div>
  );
}

export function PartnerNote({ userId, initial }: { userId: string; initial: string | null }) {
  const { pending, error, run } = useAction();
  const [value, setValue] = useState(initial ?? "");
  const [saved, setSaved] = useState(false);
  const dirty = value.trim() !== (initial ?? "").trim();
  return (
    <div className="flex items-start gap-2">
      <input
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setSaved(false);
        }}
        maxLength={500}
        placeholder="Тэмдэглэл: маршрут, түгээлтийн өдөр…"
        className="min-h-9 w-full rounded-lg border border-ink-200 bg-white px-2.5 text-[13px] outline-none focus:border-brand-500"
      />
      {dirty && (
        <button
          type="button"
          disabled={pending}
          onClick={() => run(() => savePartnerNote(userId, value), () => setSaved(true))}
          className={`${BTN} shrink-0 bg-ink-900 text-white hover:bg-ink-700`}
        >
          Хадгалах
        </button>
      )}
      {saved && !dirty && <span className="shrink-0 pt-2 text-xs font-bold text-lime-700">✓</span>}
      {error && <span className="shrink-0 pt-2 text-xs font-semibold text-red-600">{error}</span>}
    </div>
  );
}

const INPUT =
  "mt-1 w-full rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500";

export function AddPartnerForm() {
  const { pending, error, run } = useAction();
  const empty = { phone: "", shop_name: "", address: "", tin: "" };
  const [form, setForm] = useState(empty);
  const [done, setDone] = useState(false);
  const set = (k: keyof typeof empty, v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    setDone(false);
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run(
          () => addPartnerByPhone(form),
          () => {
            setForm(empty);
            setDone(true);
          },
        );
      }}
      className="grid grid-cols-1 gap-3 sm:grid-cols-2"
    >
      <label className="text-xs font-bold text-ink-700">
        Утас *
        <input
          value={form.phone}
          onChange={(e) => set("phone", e.target.value)}
          inputMode="tel"
          required
          placeholder="9911 2233"
          className={INPUT}
        />
      </label>
      <label className="text-xs font-bold text-ink-700">
        Дэлгүүрийн нэр *
        <input
          value={form.shop_name}
          onChange={(e) => set("shop_name", e.target.value)}
          required
          maxLength={80}
          className={INPUT}
        />
      </label>
      <label className="text-xs font-bold text-ink-700 sm:col-span-2">
        Хаяг *
        <input
          value={form.address}
          onChange={(e) => set("address", e.target.value)}
          required
          maxLength={300}
          placeholder="Дүүрэг, хороо, байршил"
          className={INPUT}
        />
      </label>
      <label className="text-xs font-bold text-ink-700">
        ТТД (байвал)
        <input
          value={form.tin}
          onChange={(e) => set("tin", e.target.value.replace(/\D/g, "").slice(0, 7))}
          inputMode="numeric"
          className={INPUT}
        />
      </label>
      <div className="flex items-end">
        <button
          type="submit"
          disabled={pending}
          className={`${BTN} min-h-10 w-full bg-brand-600 text-white hover:bg-brand-700`}
        >
          {pending ? "Нэмж байна…" : "Нэмэх"}
        </button>
      </div>
      {error && <p className="text-sm font-semibold text-red-600 sm:col-span-2">⚠️ {error}</p>}
      {done && !pending && <p className="text-sm font-bold text-lime-700 sm:col-span-2">✓ Нэмэгдлээ</p>}
    </form>
  );
}
