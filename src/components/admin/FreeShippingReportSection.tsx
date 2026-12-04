import { formatUbDate } from "@/lib/datetime";
import { formatMnt } from "@/lib/utils";
import type { FreeShippingReport } from "@/lib/queries/reports";

const TH =
  "px-3 py-2 text-left text-[11px] font-bold uppercase tracking-wider text-ink-500 whitespace-nowrap";
const TD = "px-3 py-2 text-[13px] text-ink-700";
const TD_NUM = `${TD} text-right tabular-nums whitespace-nowrap`;

const qty = (n: number) => n.toLocaleString("en-US");

/**
 * Үнэгүй хүргэлт (0058) — хэдэн захиалга, хэдэн ширхэг бараа хүргэлтийн
 * төлбөргүй гарсан, хүргэлтийн төлбөрөөс хэдийг хөнгөлсөн.
 * Идэвхгүй, хугацаанд захиалга ч байхгүй бол харагдахгүй.
 */
export function FreeShippingReportSection({ data }: { data: FreeShippingReport }) {
  if (!data.enabled && data.orders === 0) return null;

  return (
    <div className="print-card print-block rounded-2xl border border-ink-200 bg-white">
      <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-ink-200 px-5 py-4">
        <div>
          <h3 className="font-display text-[15px] font-extrabold">Үнэгүй хүргэлт</h3>
          <p className="mt-0.5 text-[12px] text-ink-500">
            {formatMnt(data.threshold)}-с дээш захиалгад хүргэлтийн төлбөр авахгүй
            {!data.enabled && " · одоо унтраалттай"}
          </p>
        </div>
        <div className="grid grid-cols-3 gap-4 text-right text-[12px] text-ink-500">
          <div>
            <div>Захиалга</div>
            <div className="font-display text-[15px] font-extrabold text-ink-900">{data.orders}</div>
          </div>
          <div>
            <div>Бараа</div>
            <div className="font-display text-[15px] font-extrabold text-ink-900">
              {qty(data.pieces)} ш
            </div>
          </div>
          <div>
            <div>Хөнгөлсөн хүргэлт</div>
            <div className="font-display text-[15px] font-extrabold text-brand-600">
              {formatMnt(data.waived)}
            </div>
          </div>
        </div>
      </div>

      {data.orders === 0 ? (
        <div className="px-5 py-6 text-center text-[13px] text-ink-500">
          Энэ хугацаанд үнэгүй хүргэлттэй захиалга алга
        </div>
      ) : (
        <>
          <div className="overflow-x-auto px-2 pt-2">
            <table className="w-full min-w-[520px]">
              <thead className="bg-ink-100/60">
                <tr>
                  <th className={`${TH} w-10`}>№</th>
                  <th className={TH}>Үнэгүй хүргэгдсэн бараа</th>
                  <th className={TH}>SKU</th>
                  <th className={`${TH} text-right`}>Ширхэг</th>
                </tr>
              </thead>
              <tbody>
                {data.products.map((p, i) => (
                  <tr key={`${p.sku}-${i}`} className="border-t border-ink-100">
                    <td className={`${TD} tabular-nums text-ink-500`}>{i + 1}</td>
                    <td className={`${TD} font-semibold text-ink-900`}>{p.name}</td>
                    <td className={`${TD} whitespace-nowrap text-[12px] text-ink-500`}>{p.sku}</td>
                    <td className={TD_NUM}>{qty(p.quantity)}</td>
                  </tr>
                ))}
                <tr className="border-t-2 border-ink-200 bg-ink-100/50">
                  <td className={TD} />
                  <td className={`${TD} font-display font-extrabold text-ink-900`}>НИЙТ</td>
                  <td className={TD} />
                  <td className={`${TD_NUM} font-display font-black text-ink-900`}>{qty(data.pieces)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="overflow-x-auto px-2 pb-3 pt-4">
            <table className="w-full min-w-[520px]">
              <thead className="bg-ink-100/60">
                <tr>
                  <th className={TH}>Захиалга</th>
                  <th className={TH}>Огноо</th>
                  <th className={`${TH} text-right`}>Ширхэг</th>
                  <th className={`${TH} text-right`}>Барааны дүн</th>
                  <th className={`${TH} text-right`}>Хөнгөлсөн хүргэлт</th>
                </tr>
              </thead>
              <tbody>
                {data.orderRows.map((o, i) => (
                  <tr key={`${o.orderNumber}-${i}`} className="border-t border-ink-100">
                    <td className={`${TD} font-semibold text-ink-900`}>{o.orderNumber}</td>
                    <td className={`${TD} whitespace-nowrap`}>
                      {formatUbDate(o.createdAt, { month: "2-digit", day: "2-digit" })}
                    </td>
                    <td className={TD_NUM}>{qty(o.pieces)}</td>
                    <td className={TD_NUM}>{formatMnt(o.goods)}</td>
                    <td className={`${TD_NUM} text-brand-600`}>{formatMnt(o.waived)}</td>
                  </tr>
                ))}
                <tr className="border-t-2 border-ink-200 bg-ink-100/50">
                  <td className={`${TD} font-display font-extrabold text-ink-900`}>НИЙТ</td>
                  <td className={TD} />
                  <td className={`${TD_NUM} font-display font-black text-ink-900`}>{qty(data.pieces)}</td>
                  <td className={`${TD_NUM} font-display font-black text-ink-900`}>
                    {formatMnt(data.goods)}
                  </td>
                  <td className={`${TD_NUM} font-display font-black text-brand-600`}>
                    {formatMnt(data.waived)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="border-t border-ink-100 px-5 py-3 text-[11px] text-ink-500">
            Хөнгөлсөн хүргэлт = үнэгүй хүргэлтгүй байсан бол авах байсан хүргэлтийн төлбөр
            (НӨАТ-тай): хүргэлт {formatMnt(data.waivedShipping)} + НӨАТ {formatMnt(data.waivedVat)}.
          </p>
        </>
      )}
    </div>
  );
}
