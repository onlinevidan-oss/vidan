"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  drawRaffleWinner,
  setRaffleReceiptStatus,
  setRaffleWinnerStatus,
} from "@/app/admin/(protected)/raffle/actions";

const BTN =
  "rounded-[8px] border-[1.5px] px-2.5 py-1 text-[11px] font-bold transition disabled:opacity-50";

function useAction() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  function run(fn: () => Promise<{ ok: boolean; error?: string }>) {
    setError(null);
    start(async () => {
      const res = await fn();
      if (!res.ok) setError(res.error ?? "Алдаа гарлаа");
      else router.refresh();
    });
  }
  return { pending, error, run };
}

export function ReceiptStatusButtons({
  id,
  status,
}: {
  id: string;
  status: "pending" | "approved" | "rejected";
}) {
  const { pending, error, run } = useAction();
  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        {status !== "approved" && (
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => setRaffleReceiptStatus(id, "approved"))}
            className={`${BTN} border-lime-500 bg-lime-50 text-lime-700 hover:bg-lime-100`}
          >
            ✓ Зөв
          </button>
        )}
        {status !== "rejected" && (
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => setRaffleReceiptStatus(id, "rejected"))}
            className={`${BTN} border-brand-300 bg-white text-brand-700 hover:bg-brand-50`}
          >
            ✕ Татгалзах
          </button>
        )}
        {status !== "pending" && (
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => setRaffleReceiptStatus(id, "pending"))}
            className={`${BTN} border-ink-200 bg-white text-ink-500 hover:border-ink-400`}
          >
            Буцаах
          </button>
        )}
      </div>
      {error && <div className="mt-1 text-[11px] font-semibold text-brand-600">{error}</div>}
    </div>
  );
}

export function WinnerButtons({
  id,
  status,
}: {
  id: string;
  status: "pending" | "confirmed" | "void";
}) {
  const { pending, error, run } = useAction();
  return (
    <div className="text-right">
      <div className="flex flex-wrap justify-end gap-1.5">
        {status !== "confirmed" && (
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => setRaffleWinnerStatus(id, "confirmed"))}
            className={`${BTN} border-lime-500 bg-lime-50 text-lime-700 hover:bg-lime-100`}
          >
            ✓ Баталгаажуулах
          </button>
        )}
        {status !== "void" && (
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              if (confirm("Энэ азтныг хүчингүй болгох уу? Дараа нь дахин тодруулна.")) {
                run(() => setRaffleWinnerStatus(id, "void"));
              }
            }}
            className={`${BTN} border-brand-300 bg-white text-brand-700 hover:bg-brand-50`}
          >
            Хүчингүй
          </button>
        )}
        {status !== "pending" && (
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => setRaffleWinnerStatus(id, "pending"))}
            className={`${BTN} border-ink-200 bg-white text-ink-500 hover:border-ink-400`}
          >
            Буцаах
          </button>
        )}
      </div>
      {error && <div className="mt-1 text-[11px] font-semibold text-brand-600">{error}</div>}
    </div>
  );
}

/** Шууд дамжуулалтад: дармагц азтны дугаар том харагдана */
export function DrawButton({ roundId, disabledReason }: { roundId: string; disabledReason?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [last, setLast] = useState<{ masked: string; tickets: number; place: number } | null>(null);

  function draw() {
    setError(null);
    start(async () => {
      const res = await drawRaffleWinner(roundId);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setLast({ masked: res.masked, tickets: res.tickets, place: res.place });
      router.refresh();
    });
  }

  return (
    <div>
      {last && (
        <div className="mb-4 rounded-2xl bg-gradient-to-br from-[#5e0b0e] via-brand-700 to-brand-600 p-6 text-center text-white">
          <div className="text-[13px] font-bold uppercase tracking-wider text-[#f6c445]">
            {last.place}-р азтан
          </div>
          <div className="font-display mt-1 text-5xl font-black tracking-wider">{last.masked}</div>
          <div className="mt-1 text-[13px] text-white/80">{last.tickets} эрхтэй</div>
        </div>
      )}
      <button
        type="button"
        onClick={draw}
        disabled={pending || !!disabledReason}
        className="w-full rounded-[12px] bg-[#f6c445] py-3.5 text-base font-extrabold text-ink-900 shadow-sm transition hover:brightness-105 disabled:cursor-not-allowed disabled:bg-ink-200 disabled:text-ink-500"
      >
        {pending ? "Тодруулж байна…" : "🎉 Азтан тодруулах"}
      </button>
      {disabledReason && <div className="mt-1.5 text-center text-[12px] text-ink-500">{disabledReason}</div>}
      {error && <div className="mt-1.5 text-center text-[12px] font-semibold text-brand-600">{error}</div>}
    </div>
  );
}
