import { formatUbDate } from "@/lib/datetime";
import { formatMnt } from "@/lib/utils";
import { FIFTH_ORDER_TARGET, LOYALTY_ANCHORS, type FifthOrderView } from "@/lib/loyalty";

export type MyVoucher = { code: string; balance: number; endsAt: string | null; kind: string };

const KIND_LABEL: Record<string, string> = {
  fifth_order: "5 дахь захиалгын бэлэг",
  referral: "Найз урьсны бэлэг",
};

/**
 * "Миний мэдээлэл" — 5 дахь захиалгын бэлгийн явц ба ашиглаагүй эрхүүд (0058).
 * Харуулах зүйлгүй бол юу ч зурахгүй.
 */
export function LoyaltyCard({ view, vouchers }: { view: FifthOrderView; vouchers: MyVoucher[] }) {
  if (view.state === "hidden" && vouchers.length === 0) return null;

  return (
    <div
      id={LOYALTY_ANCHORS.fifthOrder}
      className="scroll-mt-60 rounded-2xl border border-lime-300 bg-lime-50 p-5"
    >
      {view.state === "progress" && (
        <>
          <div className="font-display text-sm font-extrabold text-lime-700">
            🎁 5 дахь захиалгын бэлэг
          </div>
          <p className="mt-1.5 text-[13px] leading-relaxed text-ink-700">
            {view.remaining === 1 ? (
              <>
                Дараагийн захиалгаа хийхэд{" "}
                <strong className="text-ink-900">{formatMnt(view.amount)}-ийн бэлэг</strong> авна.
              </>
            ) : (
              <>
                Дахиад <strong className="text-ink-900">{view.remaining} захиалга</strong> хийхэд{" "}
                <strong className="text-ink-900">{formatMnt(view.amount)}-ийн бэлэг</strong> авна.
              </>
            )}
          </p>
          <div
            className="mt-3 flex gap-1.5"
            role="img"
            aria-label={`${FIFTH_ORDER_TARGET}-аас ${view.done} захиалга`}
          >
            {Array.from({ length: FIFTH_ORDER_TARGET }, (_, i) => (
              <span
                key={i}
                className={`grid h-7 flex-1 place-items-center rounded-lg text-[11px] font-bold ${
                  i < view.done ? "bg-lime-600 text-white" : "bg-white text-ink-500"
                }`}
              >
                {i === FIFTH_ORDER_TARGET - 1 ? "🎁" : i + 1}
              </span>
            ))}
          </div>
        </>
      )}

      {view.state === "rewarded" && (
        <div className="font-display text-sm font-extrabold text-lime-700">
          🎉 5 дахь захиалгын бэлгээ авсан
        </div>
      )}

      {vouchers.length > 0 && (
        <div className={view.state === "hidden" ? "" : "mt-4"}>
          <div className="text-[11px] font-bold uppercase tracking-wider text-ink-500">
            Миний эрх
          </div>
          <ul className="mt-2 space-y-2">
            {vouchers.map((v) => (
              <li key={v.code} className="rounded-xl bg-white px-3 py-2.5 text-[13px] text-ink-700">
                <div className="flex items-baseline justify-between gap-2">
                  <strong className="font-display text-base text-ink-900">{formatMnt(v.balance)}</strong>
                  <span className="font-mono text-xs text-ink-500">{v.code}</span>
                </div>
                {(KIND_LABEL[v.kind] || v.endsAt) && (
                  <div className="mt-0.5 text-[11px] text-ink-500">
                    {[
                      KIND_LABEL[v.kind],
                      v.endsAt &&
                        `${formatUbDate(v.endsAt, { year: "numeric", month: "2-digit", day: "2-digit" })} хүртэл`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-ink-500">
            Захиалга өгөх хуудасны «Промо код» хэсэгт «Ашиглах» дарахад хасагдана.
          </p>
        </div>
      )}
    </div>
  );
}
