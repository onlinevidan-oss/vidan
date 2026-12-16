import QRCode from "qrcode";

/**
 * QR-ыг SVG болгож СИНХРОН зурна — серверийн хэвлэх хуудсанд (харилцагчийн
 * танилцуулга, захиалгад хийх хуудас) шууд оруулахад зориулав.
 *
 * Индексжүүлэлт LinkBuilder-тэй ижил: `data[y * size + x]` (qr-render.test.ts
 * санхны `get(row, col)`-тэй тулгаж баталсан). Мөр/баганыг сольвол QR харахад
 * ижил боловч уншигдахгүй — хэвлэгдсэний дараа л илэрдэг тул тестээр хамгаалав.
 */
export function qrSvg(text: string, opts: { pad?: number; color?: string } = {}): string {
  const pad = opts.pad ?? 2;
  const q = QRCode.create(text, { errorCorrectionLevel: "M" });
  const size = q.modules.size;
  const bits = q.modules.data;
  let path = "";
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (bits[y * size + x]) path += `M${x} ${y}h1v1h-1z`;
    }
  }
  const full = size + pad * 2;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-pad} ${-pad} ${full} ${full}" shape-rendering="crispEdges">` +
    `<rect x="${-pad}" y="${-pad}" width="${full}" height="${full}" fill="#fff"/>` +
    `<path d="${path}" fill="${opts.color ?? "#000"}"/></svg>`
  );
}

/** `<img src>`-д шууд тавих data URL (хэвлэхэд тод — вектор; ebarimt/qr.ts нь PNG) */
export function qrSvgDataUrl(text: string, opts?: { pad?: number; color?: string }): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(qrSvg(text, opts))}`;
}
