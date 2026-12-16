import { test, describe } from "node:test";
import assert from "node:assert/strict";
import QRCode from "qrcode";
import { qrSvg, qrSvgDataUrl } from "./qr-svg.ts";

/**
 * Хэвлэх хуудсанд зурсан QR санхны матрицтай эс бүрээрээ таарах ёстой —
 * мөр/багана солигдвол QR харахад ижил боловч уншигдахгүй.
 */
describe("qrSvg", () => {
  const link = "https://www.vidan.mn/hariltsagch?utm_source=qr&utm_medium=offline";

  test("зурсан нүд бүр санхны get(row, col)-тэй таарна", () => {
    const q = QRCode.create(link, { errorCorrectionLevel: "M" });
    const n = q.modules.size;
    const svg = qrSvg(link);
    const drawn = new Set<string>();
    for (const m of svg.matchAll(/M(\d+) (\d+)h1/g)) drawn.add(`${m[1]},${m[2]}`);
    let dark = 0;
    for (let row = 0; row < n; row++) {
      for (let col = 0; col < n; col++) {
        const isDark = Boolean(q.modules.get(row, col));
        if (isDark) dark++;
        // x = багана, y = мөр
        assert.equal(drawn.has(`${col},${row}`), isDark, `(мөр ${row}, багана ${col})`);
      }
    }
    assert.equal(drawn.size, dark);
  });

  test("цагаан хүрээтэй, viewBox нь хүрээг багтаана", () => {
    const svg = qrSvg(link, { pad: 4 });
    const n = QRCode.create(link, { errorCorrectionLevel: "M" }).modules.size;
    assert.match(svg, new RegExp(`viewBox="-4 -4 ${n + 8} ${n + 8}"`));
    assert.match(svg, /fill="#fff"/);
  });

  test("data URL нь кодлогдсон SVG", () => {
    const url = qrSvgDataUrl(link);
    assert.ok(url.startsWith("data:image/svg+xml;utf8,"));
    assert.equal(decodeURIComponent(url.slice(url.indexOf(",") + 1)), qrSvg(link));
  });
});
