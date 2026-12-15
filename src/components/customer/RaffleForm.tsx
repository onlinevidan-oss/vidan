"use client";

import { useRef, useState } from "react";
import { DDTD_LENGTH } from "@/lib/raffle";

/**
 * Баримт бүртгэх форм (0064). Зургийг хөтөч дээр 1600px JPEG болгож
 * шахна — утасны 5–10MB зураг хурдан илгээгдэж, байршлын (EXIF)
 * мэдээлэл арилна.
 */

const MAX_SIDE = 1600;

async function compressImage(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("decode"));
      el.src = url;
    });
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode"))), "image/jpeg", 0.82),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

type Done = { tickets: number; receipts: number; orders: number };

const INPUT =
  "w-full rounded-[10px] border-[1.5px] border-ink-200 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-brand-500";

export function RaffleForm({ defaultPhone = "" }: { defaultPhone?: string }) {
  const [phone, setPhone] = useState(defaultPhone);
  const [ddtd, setDdtd] = useState("");
  const [image, setImage] = useState<Blob | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const ddtdDigits = ddtd.replace(/\D/g, "").length;

  async function onFile(file: File | undefined) {
    setError(null);
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Зөвхөн зураг оруулна уу.");
      return;
    }
    try {
      const blob = await compressImage(file);
      if (preview) URL.revokeObjectURL(preview);
      setImage(blob);
      setPreview(URL.createObjectURL(blob));
    } catch {
      setError("Зургийг уншиж чадсангүй. Өөр зураг сонгоно уу.");
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (phone.replace(/\D/g, "").length < 8) return setError("Утасны дугаараа оруулна уу.");
    // ДДТД заавал биш (автоматаар бүртгэгдсэн баримтад байдаггүй), оруулсан бол бүтэн
    if (ddtdDigits > 0 && ddtdDigits !== DDTD_LENGTH) {
      return setError(`ДДТД ${DDTD_LENGTH} оронтой байх ёстой (одоо ${ddtdDigits}).`);
    }
    if (!image) return setError("Баримтын зургаа оруулна уу.");

    setBusy(true);
    try {
      const fd = new FormData();
      fd.set("phone", phone);
      fd.set("ddtd", ddtd);
      fd.set("image", image, "receipt.jpg");
      const res = await fetch("/api/raffle", { method: "POST", body: fd });
      const json = (await res.json().catch(() => null)) as
        | ({ ok: true } & Done)
        | { ok: false; error: string }
        | null;
      if (!json) throw new Error("bad");
      if (!json.ok) {
        setError(json.error);
        return;
      }
      setDone({ tickets: json.tickets, receipts: json.receipts, orders: json.orders });
    } catch {
      setError("Илгээж чадсангүй. Интернэтээ шалгаад дахин оролдоно уу.");
    } finally {
      setBusy(false);
    }
  }

  function another() {
    setDone(null);
    setDdtd("");
    setImage(null);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  if (done) {
    return (
      <div className="rounded-2xl border border-lime-300 bg-lime-50 p-7 text-center">
        <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-full border-[3px] border-lime-500 bg-lime-100 text-3xl">
          🎟
        </div>
        <h3 className="font-display text-lg font-extrabold text-ink-900">Баримт бүртгэгдлээ!</h3>
        <p className="mt-2 text-sm text-ink-700">
          Таны нийт эрх: <strong className="text-2xl text-brand-700">{done.tickets}</strong>
        </p>
        <p className="mt-1 text-[12px] text-ink-500">
          Баримт {done.receipts}
          {done.orders > 0 && <> · vidan.mn-ийн захиалга {done.orders} (тус бүр 2 эрх)</>}
        </p>
        <button
          type="button"
          onClick={another}
          className="mt-5 rounded-[10px] bg-brand-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-brand-700"
        >
          + Өөр баримт бүртгэх
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-ink-200 bg-white p-6 md:p-7">
      <div>
        <label htmlFor="raffle-phone" className="mb-1.5 block text-[13px] font-bold text-ink-700">
          Утасны дугаар
        </label>
        <input
          id="raffle-phone"
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          placeholder="9911 2233"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className={INPUT}
          required
        />
        <div className="mt-1 text-[11px] text-ink-500">Азтан болвол энэ дугаараар холбогдоно.</div>
      </div>

      <div>
        <label htmlFor="raffle-ddtd" className="mb-1.5 block text-[13px] font-bold text-ink-700">
          Баримтын ДДТД <span className="font-normal text-ink-500">(байвал)</span>
        </label>
        <input
          id="raffle-ddtd"
          inputMode="numeric"
          autoComplete="off"
          placeholder={`${DDTD_LENGTH} оронтой тоо`}
          value={ddtd}
          onChange={(e) => setDdtd(e.target.value.replace(/[^\d\s-]/g, ""))}
          className={`${INPUT} font-mono tracking-wide`}
        />
        <div className="mt-1 flex justify-between gap-3 text-[11px] text-ink-500">
          <span>
            Баримт дээр «ДДТД» гэсэн {DDTD_LENGTH} оронтой тоо байвал бичнэ үү. Байхгүй бол хоосон
            орхиорой.
          </span>
          {/* Тоолуур — бичиж эхэлсэн үед л (эзний хүсэлт) */}
          {ddtdDigits > 0 && (
            <span className={`shrink-0 ${ddtdDigits === DDTD_LENGTH ? "font-bold text-success" : ""}`}>
              {ddtdDigits}/{DDTD_LENGTH}
            </span>
          )}
        </div>
      </div>

      <div>
        <div className="mb-1.5 text-[13px] font-bold text-ink-700">Баримтын зураг</div>
        {/* Зураг бол VIDAN-ы бараа авсны гол нотолгоо (эзэн 12-15) */}
        <div className="mb-2 rounded-lg bg-[#fff4d6] px-3 py-2 text-[12px] font-semibold text-[#7a5500]">
          📌 Баримт дээрх <strong>VIDAN бүтээгдэхүүний нэр</strong> тод харагдахаар зургаа бүтэн авна уу.
          VIDAN бүтээгдэхүүн харагдахгүй баримт хүчингүй болно.
        </div>
        <label
          htmlFor="raffle-image"
          className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[12px] border-[1.5px] border-dashed border-ink-300 bg-cream-100 px-4 py-5 text-center transition hover:border-brand-500"
        >
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element -- хөтөч дээрх түр (blob) зураг
            <img src={preview} alt="Баримтын зураг" className="max-h-64 rounded-lg object-contain" />
          ) : (
            <>
              <span className="text-3xl">📷</span>
              <span className="text-sm font-bold text-ink-800">Зураг авах / сонгох</span>
              <span className="text-[11px] text-ink-500">VIDAN бүтээгдэхүүн нь харагдах, бүтэн, тод</span>
            </>
          )}
        </label>
        <input
          ref={fileRef}
          id="raffle-image"
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(e) => onFile(e.target.files?.[0])}
        />
        {preview && (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="mt-1.5 text-[12px] font-bold text-brand-700 hover:underline"
          >
            Өөр зураг сонгох
          </button>
        )}
      </div>

      {error && (
        <div role="alert" className="rounded-lg bg-brand-50 px-3.5 py-2.5 text-[13px] font-semibold text-brand-700">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={busy}
        className="flex w-full items-center justify-center rounded-[12px] bg-brand-600 py-3.5 text-base font-extrabold text-white shadow-[0_6px_16px_rgba(215,35,39,0.3)] transition hover:-translate-y-0.5 hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-ink-300 disabled:shadow-none"
      >
        {busy ? "Илгээж байна…" : "🎟 Баримт бүртгүүлэх"}
      </button>
    </form>
  );
}
