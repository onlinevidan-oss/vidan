"use client";

/** Хэвлэх товч — хэвлэмэл хуудсуудын дээд мөрөнд (цаасан дээр гарахгүй) */
export function PrintButton({ label = "🖨 Хэвлэх" }: { label?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex min-h-10 items-center rounded-xl bg-brand-600 px-5 font-bold text-white transition hover:bg-brand-700"
    >
      {label}
    </button>
  );
}
