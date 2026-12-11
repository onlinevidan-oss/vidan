"use client";

import { useState } from "react";
import { formatMnt } from "@/lib/utils";
import { activeSeason } from "@/lib/season";
import { LOYALTY_ANCHORS, type ReferralView } from "@/lib/loyalty";

/**
 * "Миний мэдээлэл" — Найзаа урих (0059). Холбоосоо хуулж эсвэл
 * утасныхаа хуваалцах цонхоор илгээнэ. Идэвхгүй бол юу ч зурахгүй.
 */
export function ReferralCard({ view }: { view: ReferralView }) {
  const [copied, setCopied] = useState(false);
  if (view.state !== "active") return null;

  // Урьсан хүн найз нь анх захиалахад бэлэг авдаг тул эхлээд захиалгад
  // уриална. Найз өөрөө шууд бэлэг авахгүй, харин бүртгүүлээд өөрөө урих
  // эрхтэй болдог — "та ч бас … урьж" нь үнэн. Шинэ жилийн үеэр
  // (lib/season.ts, 12-01…01-05) баярын уриа, бусад үед энгийн.
  const opener = activeSeason()
    ? "VIDAN — Шинэ жилийн бэлэг, баярын ширээнд 🎄"
    : "VIDAN — Эх орны хөрснөөс таны гарт.";
  const shareText = `${opener} Шилтэй бүтээгдэхүүнээс захиалаад, найзаа уриад ${formatMnt(view.amount)}-ийн урамшууллын эзэн болоорой 👉 ${view.url}`;

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  async function share(url: string) {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: "VIDAN", text: shareText, url });
        return;
      } catch {
        // Хэрэглэгч цуцалсан — хуулах руу шилжихгүй
        return;
      }
    }
    await copy(url);
  }

  return (
    <div
      id={LOYALTY_ANCHORS.referral}
      className="scroll-mt-60 rounded-2xl border border-brand-200 bg-brand-50 p-5"
    >
      <div className="font-display text-sm font-extrabold text-brand-700">👋 Найзаа урих</div>
      <p className="mt-1.5 text-[13px] leading-relaxed text-ink-700">
        Найз тань таны холбоосоор орж анхны захиалгаа хийхэд танд{" "}
        <strong className="text-ink-900">{formatMnt(view.amount)}-ийн эрх</strong> олгоно.
      </p>

      <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2.5">
        <span className="truncate text-[12px] text-ink-500">vidan.mn/r/</span>
        <strong className="font-mono text-base tracking-wider text-ink-900">{view.code}</strong>
      </div>

      <div className="mt-2 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => void copy(view.url)}
          className="rounded-[10px] border border-brand-200 bg-white py-2.5 text-[13px] font-bold text-brand-700 transition hover:bg-brand-100"
        >
          {copied ? "Хуулагдлаа ✓" : "Холбоос хуулах"}
        </button>
        <button
          type="button"
          onClick={() => void share(view.url)}
          className="rounded-[10px] bg-brand-600 py-2.5 text-[13px] font-bold text-white transition hover:bg-brand-700"
        >
          Илгээх
        </button>
      </div>

      {(view.invited > 0 || view.rewarded > 0) && (
        <p className="mt-3 text-[12px] text-ink-500">
          Урьсан: <strong className="text-ink-900">{view.invited}</strong>
          {" · "}Бэлэг авсан: <strong className="text-ink-900">{view.rewarded}</strong>
        </p>
      )}
    </div>
  );
}
