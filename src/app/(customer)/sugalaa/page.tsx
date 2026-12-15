import Link from "next/link";
import type { Metadata } from "next";
import { RaffleForm } from "@/components/customer/RaffleForm";
import { getRaffleState } from "@/lib/queries/raffle";
import { ubParts } from "@/lib/datetime";
import type { RaffleRound } from "@/lib/raffle";

export const metadata: Metadata = {
  title: "Баримтаар азтан шалгаруулалт",
  description:
    "VIDAN бүтээгдэхүүн худалдан авсан баримтаа бүртгүүлээд азтан болоорой. 1 баримт — 1 эрх, vidan.mn-ийн захиалга — 2 эрх.",
  alternates: { canonical: "/sugalaa" },
};

// Бүртгэл огноогоор нээгдэж хаагдана — минут тутам шинэчилнэ (API өөрөө ч шалгана)
export const revalidate = 60;

/** "12.28" — УБ цагаар */
function md(iso: string, minusMs = 0) {
  const { month, day } = ubParts(new Date(Date.parse(iso) - minusMs));
  return `${month}.${String(day).padStart(2, "0")}`;
}

/** Бүртгэл хаагдаад тодруулах өдөр (дараа нь 1 хоног) хүртэл */
function awaitingDraw(round: RaffleRound | null, nowMs: number) {
  return !!round && nowMs < Date.parse(round.draw_at) + 86_400_000;
}

function Rules({ round }: { round: RaffleRound }) {
  return (
    <ul className="space-y-2.5 text-sm leading-relaxed text-ink-700">
      <li className="flex gap-2.5">
        <span>🛒</span>
        <span>
          VIDAN бүтээгдэхүүнийг <strong>аль ч дэлгүүрээс</strong> (ойрын дэлгүүр, сүлжээ дэлгүүр,
          vidan.mn) {md(round.starts_at)}–{md(round.ends_at, 1)}-ний хооронд худалдан авсан,{" "}
          <strong>VIDAN бүтээгдэхүүн нь бичигдсэн</strong> баримт хамаарна.
        </span>
      </li>
      <li className="flex gap-2.5">
        <span>🎟</span>
        <span>
          <strong>1 баримт — 1 эрх.</strong> Олон баримт бүртгүүлэх тусам азтан болох боломж нэмэгдэнэ.
          Нэг баримтыг нэг л удаа бүртгэнэ.
        </span>
      </li>
      <li className="flex gap-2.5">
        <span>📦</span>
        <span>
          <strong>vidan.mn-ээр захиалбал захиалга бүр автоматаар 2 эрх</strong> — тусад нь бүртгүүлэх
          шаардлагагүй.
        </span>
      </li>
      <li className="flex gap-2.5">
        <span>🎁</span>
        <span>
          {md(round.draw_at)}-нд <strong>{round.winners} азтныг</strong> шууд дамжуулалтаар тодруулж,{" "}
          <strong>{round.prize}</strong> бэлэглэнэ. Баримтыг тань шалгаад шагналыг хүргэж өгнө —{" "}
          <strong>эх баримтаа хадгалаарай.</strong>
        </span>
      </li>
    </ul>
  );
}

export default async function RafflePage() {
  const { open, upcoming, last } = await getRaffleState();
  const round = open ?? upcoming ?? last;
  const drawPending = awaitingDraw(last, new Date().getTime());

  return (
    <div className="my-6">
      <nav className="mb-2 flex items-center gap-2 text-xs text-ink-500">
        <Link href="/" className="hover:text-brand-700">
          Нүүр
        </Link>
        <span>/</span>
        <span className="text-ink-700">Азтан шалгаруулалт</span>
      </nav>

      <div className="mx-auto max-w-[620px]">
        <h1 className="font-display text-3xl md:text-[34px] font-black tracking-tight text-ink-900">
          Баримтаа бүртгүүлээд азтан болоорой
        </h1>
        {round && (
          <p className="mt-2 text-sm font-bold text-brand-700">
            {round.name} · {round.prize}
          </p>
        )}

        {round && (
          <div className="mt-5 rounded-2xl border border-ink-200 bg-cream p-5">
            <Rules round={round} />
          </div>
        )}

        <div className="mt-5">
          {open ? (
            <RaffleForm />
          ) : (
            <div className="rounded-2xl border border-ink-200 bg-white p-7 text-center">
              <div className="mb-2 text-4xl">🎟</div>
              {last && drawPending ? (
                <p className="text-sm text-ink-700">
                  <strong>{last.name}</strong>-ын баримт бүртгэл дууссан. Азтныг{" "}
                  <strong>{md(last.draw_at)}</strong>-нд шууд дамжуулалтаар тодруулна.
                </p>
              ) : upcoming ? (
                <p className="text-sm text-ink-700">
                  Дараагийн шалгаруулалт — <strong>{upcoming.name}</strong> —{" "}
                  <strong>{md(upcoming.starts_at)}</strong>-нд эхэлнэ.
                </p>
              ) : (
                <p className="text-sm text-ink-700">Одоогоор азтан шалгаруулалт явагдахгүй байна.</p>
              )}
              {upcoming && last && drawPending && (
                <p className="mt-2 text-[13px] text-ink-500">
                  Дараагийнх нь — {upcoming.name} — {md(upcoming.starts_at)}-нд эхэлнэ.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
