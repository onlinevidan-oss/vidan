import { formatMnt } from "@/lib/utils";
import type { FreeShippingProgress } from "@/lib/pricing";

/**
 * Үнэгүй хүргэлт хүртэлх явц — сагс ба захиалгын хураангуйд.
 * Зөвхөн харуулна; тооцоо нь calculateOrderTotals / DB-ийн calc_order_totals.
 */
export function FreeShippingBar({ progress }: { progress: FreeShippingProgress }) {
  if (!progress.enabled) return null;

  if (progress.reached) {
    return (
      <div className="my-3 rounded-xl bg-success-bg px-3 py-2.5 text-center text-[13px] font-bold text-success">
        🎉 Хүргэлт үнэгүй боллоо
      </div>
    );
  }

  return (
    <div className="my-3 rounded-xl bg-cream-100 px-3 py-2.5">
      <div className="text-[13px] text-ink-700">
        Ахиад <strong className="text-ink-900">{formatMnt(progress.remaining)}</strong>-ийн бараа
        нэмбэл <strong className="text-success">хүргэлт үнэгүй</strong>
      </div>
      <div
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink-200"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress.percent}
        aria-label={`${formatMnt(progress.threshold)}-с дээш захиалгад хүргэлт үнэгүй`}
      >
        <div className="h-full rounded-full bg-success" style={{ width: `${progress.percent}%` }} />
      </div>
      <div className="mt-1 text-[11px] text-ink-500">
        {formatMnt(progress.threshold)}-с дээш захиалгад хүргэлт үнэгүй
      </div>
    </div>
  );
}
